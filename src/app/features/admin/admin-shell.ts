import { Logo } from '../../shared/logo';
import { Component, DestroyRef, HostListener, computed, effect, inject, signal } from '@angular/core';
import { ActivatedRouteSnapshot, NavigationEnd, Router, RouterLink, RouterOutlet } from '@angular/router';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { filter, interval, map } from 'rxjs';
import { SessionService } from '../../core/session.service';
import { I18nService, Lang } from '../../core/i18n.service';
import { AdminDataService } from '../../core/admin-data.service';
import { ChatService } from '../../core/chat.service';
import { HealthService } from '../../core/health.service';
import { IconComponent } from '../../shared/icon';
import { BackButtonComponent } from '../../shared/back-button';
import { TranslatePipe } from '../../shared/pipes';
import { ThemeToggle } from '../../shared/theme-toggle';

interface NavItem { key: string; icon: string; link: string; exact?: boolean; allowed: () => boolean; badge?: () => number; tone?: 'red' | 'amber' | 'blue'; }
interface NavGroup { key: string; items: NavItem[]; }

/**
 * Console d'administration : menu latéral sombre regroupé par domaine, barre supérieure
 * (fil d'Ariane, état du grand livre, file « À traiter », profil). Chaque lien n'apparaît
 * qu'avec la permission correspondante ; l'API reste seule juge des droits.
 */
@Component({
  selector: 'kf-admin-shell',
  imports: [RouterOutlet, RouterLink, IconComponent, TranslatePipe, ThemeToggle, BackButtonComponent, Logo],
  templateUrl: './admin-shell.html',
  styleUrl: './admin-shell.css'
})
export class AdminShell {
  private readonly router = inject(Router);
  readonly session = inject(SessionService);
  readonly i18n = inject(I18nService);
  readonly data = inject(AdminDataService);
  readonly chat = inject(ChatService);
  readonly health = inject(HealthService);

  readonly user = this.session.user;
  readonly sidebarOpen = signal(false);
  readonly menu = signal<'notif' | 'user' | null>(null);

  private readonly nav = toSignal(this.router.events.pipe(
    filter((e): e is NavigationEnd => e instanceof NavigationEnd), map(() => this.snapshot())
  ), { initialValue: this.snapshot() });
  readonly url = computed(() => this.nav().url.split('?')[0]);
  readonly titleKey = computed(() => this.nav().title);
  readonly subtitleKey = computed(() => this.nav().subtitle);
  readonly hideHead = computed(() => this.nav().hideHead);

  readonly fullName = computed(() => {
    const u = this.user();
    return [u?.firstName, u?.lastName].filter(Boolean).join(' ') || u?.email || '';
  });
  readonly initials = computed(() => {
    const u = this.user();
    const s = `${u?.firstName?.charAt(0) ?? ''}${u?.lastName?.charAt(0) ?? ''}`.toUpperCase();
    return s || (u?.email ?? 'A').charAt(0).toUpperCase();
  });
  /** Rôle le plus élevé, affiché sous le nom. */
  readonly mainRole = computed(() => {
    const roles = this.user()?.roles ?? [];
    const order = ['SUPER_ADMIN', 'ADMIN', 'FINANCE_AGENT', 'DISPUTE_AGENT', 'VERIFICATION_AGENT', 'AUDITOR', 'SUPPORT', 'CHAT_AGENT',
      'ACTIVITY_VIEWER', 'MARKETING'];
    return order.find(r => roles.includes(r)) ?? roles[0] ?? '';
  });
  readonly balanced = computed(() => this.data.dashboard()?.ledgerGlobalImbalance === 0);
  readonly environment = computed(() => this.data.dashboard()?.environment ?? (this.session.isSandbox() ? 'SANDBOX' : null));

  private readonly can = (p: string) => this.session.hasPermission(p);
  private readonly isSuperAdmin = () => this.session.user()?.roles.includes('SUPER_ADMIN') ?? false;
  private readonly d = () => this.data.dashboard();

  readonly groups: NavGroup[] = [
    { key: 'overview', items: [
      { key: 'dashboard', icon: 'grid', link: '/admin', exact: true, allowed: () => this.can('DASHBOARD_ADMIN') || this.session.isStaff() },
      { key: 'analytics', icon: 'barChart', link: '/admin/analytics', allowed: () => this.can('DASHBOARD_ADMIN') },
      { key: 'health', icon: 'activity', link: '/admin/health', allowed: () => this.health.allowed(), badge: () => this.health.openCount(), tone: 'red' }
    ] },
    { key: 'operations', items: [
      { key: 'transactions', icon: 'receipt', link: '/admin/transactions', allowed: () => this.can('TX_READ_ALL') },
      { key: 'disputes', icon: 'scale', link: '/admin/disputes', allowed: () => this.can('DISPUTE_MANAGE'), badge: () => this.d()?.openDisputes ?? 0, tone: 'red' },
      { key: 'reconciliation', icon: 'wallet', link: '/admin/reconciliation', allowed: () => this.can('FINANCE_READ'), badge: () => this.d()?.paymentsToReconcile ?? 0, tone: 'amber' },
      { key: 'adjust', icon: 'wallet', link: '/admin/adjust', allowed: () => this.isSuperAdmin() }
    ] },
    { key: 'compliance', items: [
      { key: 'users', icon: 'user', link: '/admin/users', allowed: () => this.can('USER_READ') },
      { key: 'verifications', icon: 'idCard', link: '/admin/verifications', allowed: () => this.can('KYC_REVIEW'), badge: () => this.d()?.pendingVerifications ?? 0, tone: 'amber' }
    ] },
    { key: 'relations', items: [
      { key: 'messages', icon: 'message', link: '/admin/messages', allowed: () => this.session.isStaff(),
        badge: () => this.chat.unread().mine + this.chat.unread().support + (this.chat.unread().guests ?? 0), tone: 'blue' },
      { key: 'activity', icon: 'users', link: '/admin/activity', allowed: () => this.can('USER_ACTIVITY_READ') },
      { key: 'leads', icon: 'target', link: '/admin/leads', allowed: () => this.can('LEADS_MANAGE') }
    ] },
    { key: 'configuration', items: [
      { key: 'finance', icon: 'wallet', link: '/admin/finance', allowed: () => this.isSuperAdmin() || this.can('CONFIG_APPROVE') || this.can('AUDIT_READ') },
      { key: 'rules', icon: 'settings', link: '/admin/rules', allowed: () => this.can('CONFIG_REQUEST') || this.can('CONFIG_APPROVE') || this.can('AUDIT_READ') },
      { key: 'changes', icon: 'check', link: '/admin/changes', allowed: () => this.can('CONFIG_REQUEST') || this.can('CONFIG_APPROVE'), badge: () => this.d()?.pendingConfigChanges ?? 0, tone: 'blue' }
    ] },
    { key: 'control', items: [
      { key: 'audit', icon: 'eye', link: '/admin/audit', allowed: () => this.can('AUDIT_READ') }
    ] }
  ];
  readonly visibleGroups = computed(() => {
    this.user();
    return this.groups.map(g => ({ ...g, items: g.items.filter(i => i.allowed()) })).filter(g => g.items.length > 0);
  });

  constructor() {
    effect(() => { this.url(); this.sidebarOpen.set(false); this.menu.set(null); });
    this.router.events.pipe(filter(e => e instanceof NavigationEnd), takeUntilDestroyed()).subscribe(() => this.data.refresh());
    this.data.refresh();
    this.chat.refreshUnread();
    this.health.start();
    inject(DestroyRef).onDestroy(() => this.health.stop());
    interval(15000).pipe(takeUntilDestroyed()).subscribe(() => { if (!document.hidden) { this.chat.refreshUnread(); } });
  }

  isActive(i: NavItem): boolean {
    return i.exact ? this.url() === i.link : this.url().startsWith(i.link);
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
  }

  logout(): void {
    this.data.clear();
    this.session.logout();
  }

  private snapshot(): { url: string; title: string; subtitle: string | null; hideHead: boolean } {
    let s: ActivatedRouteSnapshot | null = this.router.routerState.snapshot.root;
    let leaf = s;
    while (s) { leaf = s; s = s.firstChild; }
    return { url: this.router.url, title: leaf?.data?.['title'] ?? 'admin.nav.dashboard', subtitle: leaf?.data?.['subtitle'] ?? null,
      hideHead: !!leaf?.data?.['hideHead'] };
  }
}
