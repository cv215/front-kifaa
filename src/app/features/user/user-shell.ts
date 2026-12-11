import { Component, HostListener, computed, effect, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { ActivatedRouteSnapshot, NavigationEnd, Router, RouterLink, RouterOutlet } from '@angular/router';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { filter, interval, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import { SessionService } from '../../core/session.service';
import { I18nService, Lang } from '../../core/i18n.service';
import { UserDataService, actionKey } from '../../core/user-data.service';
import { UserSummary } from '../../core/models';
import { IconComponent } from '../../shared/icon';
import { BackButtonComponent } from '../../shared/back-button';
import { TranslatePipe } from '../../shared/pipes';
import { ThemeToggle } from '../../shared/theme-toggle';
import { AvatarComponent } from '../../shared/avatar';
import { PushBannerComponent } from '../../shared/push-ui';
import { PushService } from '../../core/push.service';
import { ChatService } from '../../core/chat.service';
import { OperationWatcher } from '../../core/operation-watcher.service';
import { OpToasterComponent } from '../../shared/op-toaster';

interface NavItem { key: string; icon: string; link: string; group: 'activity' | 'money' | 'account'; query?: Record<string, string>; badge?: () => number; tone?: 'alert'; match: (url: string) => boolean; }

/**
 * Espace utilisateur (client, fournisseur, entreprise) : menu latéral regroupé par usage, barre supérieure
 * (fil d'Ariane, action rapide, notifications, profil), titre de page. Couleur d'accent propre à chaque espace.
 */
@Component({
  selector: 'kf-user-shell',
  imports: [RouterOutlet, RouterLink, IconComponent, TranslatePipe, ThemeToggle, AvatarComponent, BackButtonComponent, PushBannerComponent, OpToasterComponent],
  host: { '[attr.data-space]': 'space()' },
  templateUrl: './user-shell.html',
  styleUrl: './user-shell.css'
})
export class UserShell {
  private router = inject(Router);
  private http = inject(HttpClient);
  readonly session = inject(SessionService);
  readonly i18n = inject(I18nService);
  readonly data = inject(UserDataService);
  private readonly ops = inject(OperationWatcher);
  readonly chat = inject(ChatService);

  readonly user = this.session.user;
  readonly year = new Date().getFullYear();
  readonly sidebarOpen = signal(false);
  readonly menu = signal<'notif' | 'user' | null>(null);
  readonly busy = signal(false);

  private readonly nav = toSignal(this.router.events.pipe(
    filter((e): e is NavigationEnd => e instanceof NavigationEnd),
    map(() => this.snapshot())
  ), { initialValue: this.snapshot() });

  readonly url = computed(() => this.nav().url);
  readonly titleKey = computed(() => this.nav().title);
  /** Page parente (fil d'Ariane et Retour sans historique). Le tableau de bord n'a pas de bouton Retour. */
  readonly parent = computed(() => this.nav().parent);
  readonly parentTitle = computed(() => this.nav().parentTitle);
  readonly isHome = computed(() => this.nav().path === '');
  readonly subtitleKey = computed(() => this.nav().subtitle);

  readonly initials = computed(() => initials(this.user()));
  readonly shortName = computed(() => {
    const u = this.user();
    if (!u) { return ''; }
    return [u.firstName, u.lastName ? u.lastName.charAt(0) + '.' : ''].filter(Boolean).join(' ');
  });
  readonly fullName = computed(() => [this.user()?.firstName, this.user()?.lastName].filter(Boolean).join(' '));
  readonly profileKey = computed(() => {
    const u = this.user();
    if (!u) { return ''; }
    if (u.accountType === 'BUSINESS') { return 'shell.profile.business'; }
    return u.activeMode === 'SUPPLIER' ? 'shell.profile.supplier' : 'shell.profile.individual';
  });
  readonly notifications = computed(() => this.data.actionsNeeded().slice(0, 6));
  /** Transactions avec des messages non lus (les plus récentes d'abord). */
  readonly unreadThreads = computed(() => {
    const u = this.data.unread();
    return this.data.txs().filter(t => u[t.id]).map(t => ({ tx: t, n: u[t.id] })).slice(0, 5);
  });
  readonly bellCount = computed(() => this.data.actionsNeeded().length + this.data.unreadTotal());

  readonly spaceKey = computed(() => {
    const u = this.user();
    if (u?.accountType === 'BUSINESS') { return 'shell.spaceLabel.BUSINESS'; }
    return u?.activeMode === 'SUPPLIER' ? 'shell.spaceLabel.SUPPLIER' : 'shell.spaceLabel.CLIENT';
  });

  /** Espace affiché : couleur d'accent et libellés (client, fournisseur particulier, entreprise). */
  readonly space = computed<'client' | 'supplier' | 'business'>(() => {
    const u = this.user();
    return u?.accountType === 'BUSINESS' ? 'business' : u?.activeMode === 'SUPPLIER' ? 'supplier' : 'client';
  });
  /** Client : la photo de profil suffit. Fournisseur : dossier d'identité validé. */
  readonly kycOk = computed(() => {
    const u = this.user();
    return this.space() === 'client' ? !!u?.photoVersion : u?.kycStatus === 'VERIFIED';
  });
  readonly kycTitle = computed(() => this.space() === 'client'
    ? (this.user()?.photoVersion ? 'photo.okTitle' : 'photo.attention')
    : 'kyc.status.' + (this.user()?.kycStatus ?? 'NONE'));
  readonly copied = signal(false);
  readonly groups = ['activity', 'money', 'account'] as const;

  readonly items: NavItem[] = [
    { key: 'nav.dashboard', group: 'activity', icon: 'grid', link: '/app', match: u => u === '/app' },
    { key: 'nav.transactions', group: 'activity', icon: 'receipt', link: '/app/transactions', badge: () => this.data.activeCount(),
      match: u => u.startsWith('/app/transactions') && !u.includes('filter=delivery') && !u.includes('filter=disputes') },
    { key: 'chat.nav', group: 'activity', icon: 'message', link: '/app/messages', badge: () => this.chat.unread().mine,
      match: u => u.startsWith('/app/messages') },
    { key: 'nav.wallet', group: 'money', icon: 'wallet', link: '/app/wallet',
      match: u => ['/app/wallet', '/app/transfer', '/app/payouts', '/app/deposit'].some(p => u.startsWith(p)) },
    { key: 'shell.nav.deliveries', group: 'activity', icon: 'truck', link: '/app/transactions', query: { filter: 'delivery' },
      badge: () => this.data.deliveryCount(), match: u => u.includes('filter=delivery') },
    { key: 'shell.nav.disputes', group: 'activity', icon: 'shield', link: '/app/transactions', query: { filter: 'disputes' },
      badge: () => this.data.disputeCount(), tone: 'alert', match: u => u.includes('filter=disputes') },
    { key: 'nav.referral', group: 'money', icon: 'gift', link: '/app/referral', match: u => u.startsWith('/app/referral') },
    { key: 'shell.nav.settings', group: 'account', icon: 'settings', link: '/app/security', match: u => u.startsWith('/app/security') },
    { key: 'shell.nav.verify', group: 'account', icon: 'idCard', link: '/app/verification', match: u => u.startsWith('/app/verification') },
    { key: 'shell.nav.help', group: 'account', icon: 'headphones', link: '/contact', match: () => false }
  ];

  constructor() {
    // Notifications push : état de cet appareil (réabonnement silencieux du même utilisateur après reconnexion).
    const push = inject(PushService);
    let pushFor: string | null = null;
    effect(() => { const code = this.user()?.userCode; if (code && code !== pushFor) { pushFor = code; push.refresh(code); } });
    // Les compteurs suivent les actions faites dans les pages (paiement, expédition…) : rechargés à chaque navigation.
    effect(() => { this.url(); this.sidebarOpen.set(false); this.menu.set(null); });
    this.router.events.pipe(filter(e => e instanceof NavigationEnd), takeUntilDestroyed()).subscribe(() => this.data.refreshIfStale());
    this.data.refresh();
    // Nouveaux messages : vérifiés chaque minute tant que l'onglet est visible.
    interval(60000).pipe(takeUntilDestroyed()).subscribe(() => { if (!document.hidden) { this.data.refreshUnread(); } });
    // Messagerie : compteur de non-lus (menu) toutes les 15 s.
    this.chat.refreshUnread();
    interval(15000).pipe(takeUntilDestroyed()).subscribe(() => { if (!document.hidden) { this.chat.refreshUnread(); } });
  }

  toggle(m: 'notif' | 'user', ev: Event): void {
    ev.stopPropagation();
    this.menu.set(this.menu() === m ? null : m);
  }

  @HostListener('document:click')
  closeMenus(): void {
    this.menu.set(null);
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    this.menu.set(null);
    this.sidebarOpen.set(false);
  }

  setLang(l: Lang): void {
    this.i18n.use(l);
    this.menu.set(null);
    // La langue choisie sert aussi aux notifications : on l'enregistre dans le profil (sans bloquer l'interface).
    const u = this.user();
    if (u && u.city && u.preferredLanguage !== l) {
      this.http.put<UserSummary>(`${environment.apiBase}/users/me/profile`, { city: u.city, language: l })
        .subscribe({ next: x => this.session.setUser(x), error: () => {} });
    }
  }

  switchMode(mode: 'CLIENT' | 'SUPPLIER'): void {
    if (this.user()?.activeMode === mode) { return; }
    this.busy.set(true);
    this.http.put<UserSummary>(`${environment.apiBase}/users/me/mode`, { mode }).subscribe({
      next: u => { this.session.setUser(u); this.busy.set(false); this.menu.set(null); },
      error: () => this.busy.set(false)
    });
  }

  itemsOf(g: string): NavItem[] {
    return this.items.filter(i => i.group === g);
  }

  copyId(ev: Event): void {
    ev.stopPropagation();
    const code = this.user()?.userCode;
    if (!code) { return; }
    navigator.clipboard?.writeText(code).then(() => { this.copied.set(true); setTimeout(() => this.copied.set(false), 1800); });
  }

  logout(): void {
    this.data.clear();
    this.ops.clear();
    this.session.logout();
  }

  todoKey = actionKey;

  private snapshot(): { url: string; path: string | undefined; title: string; subtitle: string | null; parent: string | null; parentTitle: string | null } {
    let s: ActivatedRouteSnapshot | null = this.router.routerState.snapshot.root;
    let leaf = s;
    while (s) { leaf = s; s = s.firstChild; }
    return {
      url: this.router.url,
      path: leaf?.routeConfig?.path,
      title: leaf?.data?.['title'] ?? 'shell.nav.overview',
      subtitle: leaf?.data?.['subtitle'] ?? (leaf?.routeConfig?.path === '' ? 'shell.sub.dashboard' : null),
      parent: leaf?.data?.['parent'] ?? null,
      parentTitle: leaf?.data?.['parentTitle'] ?? null
    };
  }
}

function initials(u: UserSummary | null): string {
  if (!u) { return ''; }
  const s = `${u.firstName?.charAt(0) ?? ''}${u.lastName?.charAt(0) ?? ''}`.toUpperCase();
  return s || u.userCode.slice(0, 2);
}
