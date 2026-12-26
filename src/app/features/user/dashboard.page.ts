import { Component, computed, effect, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { RouterLink } from '@angular/router';
import { environment } from '../../../environments/environment';
import { SessionService } from '../../core/session.service';
import { I18nService } from '../../core/i18n.service';
import { TERMINAL_STATUSES, UserDataService, actionKey, statusTone } from '../../core/user-data.service';
import { HistoryLine, Page } from '../../core/models';
import { TranslatePipe } from '../../shared/pipes';
import { IconComponent } from '../../shared/icon';
import { ActivityChart, ActivityPeriod, MonthPoint, PERIODS } from './activity-chart';
import { AvatarComponent } from '../../shared/avatar';
import { BusinessDashboard } from './business-dashboard';

/**
 * Vue d'ensemble : accueil + solde et actions rapides, points d'attention, indicateurs adaptés à l'espace
 * (client : achats ; fournisseur / entreprise : ventes), activité financière, dernières transactions.
 */
@Component({
  selector: 'kf-dashboard',
  imports: [RouterLink, TranslatePipe, ActivityChart, IconComponent, AvatarComponent, BusinessDashboard],
  templateUrl: './dashboard.page.html',
  styleUrl: './dashboard.page.css'
})
export class DashboardPage {
  private http = inject(HttpClient);
  private session = inject(SessionService);
  readonly i18n = inject(I18nService);
  readonly data = inject(UserDataService);

  readonly user = this.session.user;
  readonly balances = this.data.balances;
  readonly period = signal<ActivityPeriod>('6m');
  readonly periods = PERIODS;
  readonly history = signal<HistoryLine[]>([]);
  readonly historyLoading = signal(true);

  readonly recent = computed(() => this.data.txs().slice(0, 5));
  readonly purchasesInProgress = computed(() =>
    this.data.txs().filter(t => t.myRole === 'CLIENT' && !TERMINAL_STATUSES.includes(t.status) && t.status !== 'DISPUTED').length);
  readonly receiptsToConfirm = computed(() => this.data.txs().filter(t => t.myRole === 'CLIENT' && t.status === 'SHIPPED').length);
  readonly completed = computed(() => this.data.txs().filter(t => t.status === 'COMPLETED').length);
  /** Vue « ventes » pour le mode fournisseur et les comptes entreprise. */
  readonly isBusiness = computed(() => this.user()?.accountType === 'BUSINESS');
  readonly sellerView = computed(() => this.user()?.accountType === 'BUSINESS' || this.user()?.activeMode === 'SUPPLIER');
  readonly salesInProgress = computed(() =>
    this.data.txs().filter(t => t.myRole === 'SUPPLIER' && !TERMINAL_STATUSES.includes(t.status) && t.status !== 'DISPUTED').length);
  readonly toShip = computed(() => this.data.txs().filter(t => t.myRole === 'SUPPLIER' && t.status === 'FUNDED').length);
  readonly firstName = computed(() => this.user()?.firstName ?? '');
  readonly greetingKey = computed(() => {
    const h = new Date().getHours();
    return h < 12 ? 'shell.greet.morning' : h < 18 ? 'shell.greet.afternoon' : 'shell.greet.evening';
  });
  readonly today = computed(() => new Intl.DateTimeFormat(this.i18n.lang() === 'fr' ? 'fr-FR' : 'en-GB',
    { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date()));
  /** Totaux de la période affichée dans le graphique. */
  readonly periodTotals = computed(() => this.series().reduce((a, p) => ({ inflow: a.inflow + p.inflow, outflow: a.outflow + p.outflow }), { inflow: 0, outflow: 0 }));

  /** « À votre attention » : sécurité du compte, identité, puis les transactions qui attendent une action (3 au plus). */
  readonly attention = computed<Attention[]>(() => {
    const u = this.user();
    const out: Attention[] = [];
    if (u && (!u.emailVerified || !u.pinSet)) {
      out.push({ key: 'shell.att.security', subKey: 'shell.att.securitySub', link: '/app/security', icon: 'lock', tone: 'amber' });
    }
    // Aucun dossier de documents n'est exigé : seule la photo de profil l'est, pour tous les profils.
    if (u && !u.photoVersion) {
      out.push({ key: 'photo.attention', subKey: 'photo.requiredSub', link: '/app/security',
        fragment: 'photo', icon: 'camera', tone: 'amber' });
    }
    for (const t of this.data.actionsNeeded().slice(0, 3)) {
      const k = actionKey(t)!;
      const look = ACTION_LOOK[k] ?? { icon: 'clock', tone: 'blue' };
      out.push({ key: k, sub: `${t.reference} · ${t.title || t.counterpartyName}`, link: `/app/transactions/${t.id}`, ...look });
    }
    return out.slice(0, 5);
  });

  /** Entrées / sorties du solde disponible sur la période choisie : par jour (7 ou 30 jours) ou par mois (3, 6 ou 12 mois). */
  readonly series = computed<MonthPoint[]>(() => {
    const period = this.period();
    const now = new Date();
    const locale = this.i18n.lang() === 'fr' ? 'fr-FR' : 'en-GB';
    const buckets: (MonthPoint & { key: string })[] = [];
    const daily = period === '7d' || period === '30d';
    if (daily) {
      const days = period === '7d' ? 7 : 30;
      const fmt = new Intl.DateTimeFormat(locale, period === '7d' ? { weekday: 'short', day: 'numeric' } : { day: 'numeric', month: 'short' });
      for (let k = days - 1; k >= 0; k--) {
        const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - k);
        buckets.push({ key: dayKey(d), label: capitalize(fmt.format(d).replace('.', '')), inflow: 0, outflow: 0 });
      }
    } else {
      const n = monthsOf(period);
      const short = new Intl.DateTimeFormat(locale, { month: 'short' });
      for (let k = n - 1; k >= 0; k--) {
        const d = new Date(now.getFullYear(), now.getMonth() - k, 1);
        buckets.push({ key: monthKey(d), label: capitalize(short.format(d).replace('.', '')), inflow: 0, outflow: 0 });
      }
    }
    const byKey = new Map(buckets.map(b => [b.key, b]));
    for (const h of this.history()) {
      if (h.account !== 'USER_AVAILABLE') { continue; }
      const at = new Date(h.createdAt);
      const b = byKey.get(daily ? dayKey(at) : monthKey(at));
      if (!b) { continue; }
      if (h.direction === 'CREDIT') { b.inflow += h.amount; } else { b.outflow += h.amount; }
    }
    return buckets.map(({ label, inflow, outflow }) => ({ label, inflow, outflow }));
  });

  /** Variation nette du solde disponible ce mois-ci (entrées − sorties). */
  readonly monthNet = computed(() => {
    const s = this.series();
    const last = s[s.length - 1];
    return last ? last.inflow - last.outflow : 0;
  });

  constructor() {
    effect(() => this.loadHistory(this.period()));
  }

  setPeriod(v: ActivityPeriod): void {
    this.period.set(v);
  }

  readonly tone = statusTone;

  initial(name: string | null | undefined): string {
    return (name ?? '?').trim().charAt(0).toUpperCase() || '?';
  }

  amount(v: number | null | undefined): string {
    if (v === null || v === undefined) { return '—'; }
    return new Intl.NumberFormat(this.i18n.lang() === 'fr' ? 'fr-FR' : 'en-GB', { maximumFractionDigits: 0 }).format(v);
  }

  /** Historique paginé (100 lignes par page) jusqu'au début de la période, 10 pages au plus. */
  private loadHistory(period: ActivityPeriod): void {
    const now = new Date();
    const from = period === '7d' ? new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6)
      : period === '30d' ? new Date(now.getFullYear(), now.getMonth(), now.getDate() - 29)
      : new Date(now.getFullYear(), now.getMonth() - (monthsOf(period) - 1), 1);
    const acc: HistoryLine[] = [];
    this.historyLoading.set(true);
    const next = (page: number) => {
      this.http.get<Page<HistoryLine>>(`${environment.apiBase}/wallet/history?page=${page}&size=100`).subscribe({
        next: p => {
          const rows = p?.content ?? [];
          acc.push(...rows);
          const oldest = rows[rows.length - 1];
          const more = page + 1 < p.totalPages && page < 9 && oldest && new Date(oldest.createdAt) >= from;
          if (more) { next(page + 1); } else { this.history.set(acc); this.historyLoading.set(false); }
        },
        error: () => { this.history.set(acc); this.historyLoading.set(false); }
      });
    };
    next(0);
  }
}

interface Attention { key: string; link: string; fragment?: string; subKey?: string; sub?: string; icon: string; tone: 'amber' | 'blue' | 'green'; }

const ACTION_LOOK: Record<string, { icon: string; tone: 'amber' | 'blue' | 'green' }> = {
  'shell.todo.review': { icon: 'handshake', tone: 'blue' },
  'shell.todo.pay': { icon: 'wallet', tone: 'amber' },
  'shell.todo.ship': { icon: 'truck', tone: 'blue' },
  'shell.todo.receive': { icon: 'check', tone: 'green' }
};

function capitalize(s: string): string { return s.charAt(0).toUpperCase() + s.slice(1); }
function monthKey(d: Date): string { return `${d.getFullYear()}-${d.getMonth()}`; }
function dayKey(d: Date): string { return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`; }
function monthsOf(p: ActivityPeriod): number { return p === '3m' ? 3 : p === '12m' ? 12 : 6; }
