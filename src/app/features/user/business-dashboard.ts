import { Component, computed, inject, input, output, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SessionService } from '../../core/session.service';
import { I18nService } from '../../core/i18n.service';
import { UserDataService, statusTone } from '../../core/user-data.service';
import { TxSummary } from '../../core/models';
import { TranslatePipe } from '../../shared/pipes';
import { IconComponent } from '../../shared/icon';
import { AvatarComponent } from '../../shared/avatar';
import { ActivityChart, ActivityPeriod, MonthPoint, PERIODS } from './activity-chart';

export interface BizAttention { key: string; link: string; fragment?: string; subKey?: string; sub?: string; icon: string; tone: 'amber' | 'blue' | 'green'; }

/** Étapes du pipeline des ventes, dans l'ordre du cycle de vie. */
const STAGES: { key: string; status: string; icon: string; filter: string | null }[] = [
  { key: 'accept', status: 'PENDING_ACCEPTANCE', icon: 'handshake', filter: 'active' },
  { key: 'payment', status: 'AWAITING_PAYMENT', icon: 'wallet', filter: 'active' },
  { key: 'ship', status: 'FUNDED', icon: 'store', filter: 'delivery' },
  { key: 'transit', status: 'SHIPPED', icon: 'truck', filter: 'delivery' },
  { key: 'received', status: 'RECEIVED', icon: 'clock', filter: 'delivery' },
  { key: 'done', status: 'COMPLETED', icon: 'check', filter: 'done' }
];
const OPEN_SALES = ['FUNDED', 'SHIPPED', 'RECEIVED'];
const CONCLUDED = ['FUNDED', 'SHIPPED', 'RECEIVED', 'DISPUTED', 'COMPLETED', 'REFUNDED'];

/**
 * Tableau de bord des comptes entreprise : trésorerie, pipeline des ventes, clients, flux.
 * Tout est calculé à partir des données réelles du compte (transactions, soldes, historique) : aucune valeur d'exemple.
 */
@Component({
  selector: 'kf-business-dashboard',
  imports: [RouterLink, TranslatePipe, IconComponent, AvatarComponent, ActivityChart],
  templateUrl: './business-dashboard.html',
  styleUrl: './business-dashboard.css'
})
export class BusinessDashboard {
  private readonly session = inject(SessionService);
  readonly i18n = inject(I18nService);
  readonly data = inject(UserDataService);

  readonly series = input.required<MonthPoint[]>();
  readonly historyLoading = input(false);
  readonly period = input<ActivityPeriod>('6m');
  readonly periods = PERIODS;
  readonly attention = input<BizAttention[]>([]);
  readonly periodChange = output<ActivityPeriod>();

  readonly user = this.session.user;
  readonly balances = this.data.balances;
  readonly copied = signal(false);
  readonly tone = statusTone;

  readonly company = computed(() => this.user()?.companyName || [this.user()?.firstName, this.user()?.lastName].filter(Boolean).join(' '));
  readonly kyc = computed(() => this.user()?.kycStatus ?? 'NONE');
  readonly today = computed(() => new Intl.DateTimeFormat(this.locale(), { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date()));

  readonly sales = computed(() => this.data.txs().filter(t => t.myRole === 'SUPPLIER'));
  readonly openSales = computed(() => this.sales().filter(t => OPEN_SALES.includes(t.status)));
  readonly securedAmount = computed(() => sum(this.openSales().map(t => t.amount)));
  readonly completedCount = computed(() => this.sales().filter(t => t.status === 'COMPLETED').length);
  readonly sampled = computed(() => this.data.txTotal() > this.data.txs().length);

  readonly pipeline = computed(() => {
    const s = this.sales();
    const stages = STAGES.map(st => {
      const rows = s.filter(t => t.status === st.status);
      return { ...st, count: rows.length, amount: sum(rows.map(t => t.amount)) };
    });
    const max = Math.max(1, ...stages.map(x => x.count));
    return { stages: stages.map(x => ({ ...x, pct: x.count / max * 100 })), disputed: s.filter(t => t.status === 'DISPUTED').length,
      empty: stages.every(x => x.count === 0) };
  });

  readonly kpis = computed(() => {
    const pts = this.series();
    const cur = pts[pts.length - 1]?.inflow ?? 0;
    const prev = pts[pts.length - 2]?.inflow ?? 0;
    const concluded = this.sales().filter(t => CONCLUDED.includes(t.status));
    const clients = this.clientsAll();
    const disputes = this.sales().filter(t => t.status === 'DISPUTED' || t.status === 'REFUNDED').length;
    return {
      inflow: { value: cur, prev, delta: prev ? (cur - prev) / prev * 100 : null },
      basket: { value: concluded.length ? sum(concluded.map(t => t.amount)) / concluded.length : null, n: concluded.length },
      clients: { value: clients.length, loyal: clients.filter(c => c.count >= 2).length },
      disputes: { rate: concluded.length ? disputes / concluded.length * 100 : null, n: disputes, t: concluded.length }
    };
  });

  /** Clients classés par montant total des ventes conclues (hors ventes refusées / annulées). */
  private readonly clientsAll = computed(() => {
    const map = new Map<string, { code: string; name: string; photo: boolean; count: number; total: number; last: string }>();
    for (const t of this.sales()) {
      if (['REFUSED', 'CANCELLED'].includes(t.status)) { continue; }
      const c = map.get(t.counterpartyCode) ?? { code: t.counterpartyCode, name: t.counterpartyName, photo: !!t.counterpartyPhoto, count: 0, total: 0, last: t.createdAt };
      c.count++;
      c.total += t.amount;
      if (t.createdAt > c.last) { c.last = t.createdAt; }
      map.set(t.counterpartyCode, c);
    }
    return [...map.values()].sort((a, b) => b.total - a.total);
  });
  readonly topClients = computed(() => {
    const rows = this.clientsAll().slice(0, 5);
    const max = Math.max(1, ...rows.map(r => r.total));
    return rows.map(r => ({ ...r, pct: r.total / max * 100 }));
  });

  readonly recentSales = computed<TxSummary[]>(() => this.sales().slice(0, 6));

  copyId(): void {
    const code = this.user()?.userCode;
    if (!code) { return; }
    navigator.clipboard?.writeText(code).then(() => { this.copied.set(true); setTimeout(() => this.copied.set(false), 1800); });
  }

  amount(v: number | null | undefined): string {
    if (v === null || v === undefined) { return '—'; }
    return new Intl.NumberFormat(this.locale(), { maximumFractionDigits: 0 }).format(v);
  }

  compact(v: number): string {
    return new Intl.NumberFormat(this.locale(), { notation: v >= 1_000_000 ? 'compact' : 'standard', maximumFractionDigits: 1 }).format(v);
  }

  dec(v: number): string {
    return new Intl.NumberFormat(this.locale(), { maximumFractionDigits: 1 }).format(v);
  }

  date(v: string): string {
    return new Intl.DateTimeFormat(this.locale(), { day: 'numeric', month: 'short' }).format(new Date(v));
  }

  private locale(): string {
    return this.i18n.lang() === 'fr' ? 'fr-FR' : 'en-GB';
  }
}

function sum(a: number[]): number {
  return a.reduce((s, v) => s + v, 0);
}
