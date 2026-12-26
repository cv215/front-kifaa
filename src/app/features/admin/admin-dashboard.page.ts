import { HealthService } from '../../core/health.service';
import { Component, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { RouterLink } from '@angular/router';
import { environment } from '../../../environments/environment';
import { SessionService } from '../../core/session.service';
import { PlatformTreasuryComponent } from './platform-treasury';
import { I18nService } from '../../core/i18n.service';
import { AdminDataService, TrendPoint } from '../../core/admin-data.service';
import { errorMessage } from '../../core/api';
import { Page, TxSummary } from '../../core/models';
import { IconComponent } from '../../shared/icon';
import { DateTimePipe, FcfaPipe, TranslatePipe } from '../../shared/pipes';
import { auditIcon, auditLabel, statusTone } from './admin-ui';

type Metric = 'transactions' | 'volume' | 'signups';
interface AuditRow { id: number; actorUserId: number | null; action: string; entityType: string | null; entityId: string | null; createdAt: string; }

/** Phases du cycle de vie, dans l'ordre, pour la répartition des transactions. */
const PHASES: { key: string; tone: string; statuses: string[] }[] = [
  { key: 'waiting', tone: 'amber', statuses: ['PENDING_ACCEPTANCE', 'AWAITING_PAYMENT'] },
  { key: 'held', tone: 'blue', statuses: ['FUNDED', 'SHIPPED', 'RECEIVED'] },
  { key: 'disputed', tone: 'red', statuses: ['DISPUTED'] },
  { key: 'done', tone: 'green', statuses: ['COMPLETED'] },
  { key: 'closed', tone: 'gray', statuses: ['REFUSED', 'REFUNDED', 'CANCELLED'] }
];

/**
 * Tableau de bord de la console : uniquement des chiffres calculés par l'API à partir des données réelles
 * (aucune valeur d'exemple). Les blocs n'apparaissent qu'avec la permission correspondante.
 */
@Component({
  selector: 'kf-admin-dashboard',
  imports: [RouterLink, TranslatePipe, FcfaPipe, DateTimePipe, IconComponent, PlatformTreasuryComponent],
  templateUrl: './admin-dashboard.page.html',
  styleUrl: './admin-dashboard.page.css'
})
export class AdminDashboardPage {
  private readonly http = inject(HttpClient);
  private readonly i18n = inject(I18nService);
  readonly session = inject(SessionService);
  readonly data = inject(AdminDataService);
  readonly health = inject(HealthService);

  readonly canDashboard = this.session.hasPermission('DASHBOARD_ADMIN');
  readonly canTx = this.session.hasPermission('TX_READ_ALL');
  readonly canAudit = this.session.hasPermission('AUDIT_READ');
  readonly isSuper = this.session.user()?.roles.includes('SUPER_ADMIN') ?? false;

  readonly d = this.data.dashboard;
  readonly error = computed(() => this.data.failed() ? errorMessage(this.data.failed(), this.i18n) : null);
  readonly recentTx = signal<TxSummary[] | null>(null);
  readonly recentAudit = signal<AuditRow[] | null>(null);
  readonly metric = signal<Metric>('transactions');
  readonly hover = signal<number | null>(null);

  readonly firstName = computed(() => this.session.user()?.firstName || '');
  readonly today = computed(() => new Intl.DateTimeFormat(this.locale(), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date()));
  readonly greetingKey = computed(() => {
    const h = new Date().getHours();
    return h < 12 ? 'admin.dash.morning' : h < 18 ? 'admin.dash.afternoon' : 'admin.dash.evening';
  });

  readonly trend = computed<TrendPoint[]>(() => this.d()?.trend ?? []);
  readonly totals = computed(() => {
    const t = this.trend();
    return { transactions: sum(t.map(p => p.transactions)), volume: sum(t.map(p => p.volume)), signups: sum(t.map(p => p.signups)) };
  });
  readonly txTotal = computed(() => sum(Object.values(this.d()?.transactionsByStatus ?? {})));
  readonly txHeld = computed(() => {
    const s = this.d()?.transactionsByStatus ?? {};
    return ['FUNDED', 'SHIPPED', 'RECEIVED', 'DISPUTED'].reduce((a, k) => a + (s[k] ?? 0), 0);
  });

  /** Mini-courbes des indicateurs (SVG 100 × 32). */
  readonly sparks = computed(() => ({
    signups: spark(this.trend().map(p => p.signups)),
    transactions: spark(this.trend().map(p => p.transactions)),
    volume: spark(this.trend().map(p => p.volume))
  }));

  /** Graphique d'activité : une seule série à la fois (pas de double axe). */
  readonly chart = computed(() => {
    const m = this.metric();
    const pts = this.trend();
    const values = pts.map(p => p[m]);
    const max = niceCeil(Math.max(0, ...values));
    const ticks = [4, 3, 2, 1, 0].map(i => max * i / 4);
    const fmtDay = new Intl.DateTimeFormat(this.locale(), { day: 'numeric', month: 'short' });
    const fmtLong = new Intl.DateTimeFormat(this.locale(), { weekday: 'long', day: 'numeric', month: 'long' });
    return {
      ticks, empty: values.every(v => v === 0),
      bars: pts.map((p, i) => {
        const date = new Date(p.date + 'T12:00:00');
        return { i, value: values[i], pct: max ? values[i] / max * 100 : 0, label: fmtDay.format(date), long: fmtLong.format(date),
          weekend: [0, 6].includes(date.getDay()), today: i === pts.length - 1 };
      })
    };
  });

  readonly phases = computed(() => {
    const s = this.d()?.transactionsByStatus ?? {};
    const total = this.txTotal();
    return PHASES.map(p => {
      const count = p.statuses.reduce((a, k) => a + (s[k] ?? 0), 0);
      return { ...p, count, pct: total ? count / total * 100 : 0, rows: p.statuses.map(k => ({ key: k, count: s[k] ?? 0 })) };
    });
  });
  readonly maxStatus = computed(() => Math.max(1, ...Object.values(this.d()?.transactionsByStatus ?? {})));

  readonly userMix = computed(() => {
    const u = this.d()?.usersByType ?? {};
    const total = sum(Object.values(u));
    return ['INDIVIDUAL', 'BUSINESS', 'STAFF'].map(k => ({ key: k, count: u[k] ?? 0, pct: total ? (u[k] ?? 0) / total * 100 : 0 }));
  });

  readonly statusTone = statusTone;
  readonly auditIcon = auditIcon;
  readonly auditLabel = auditLabel;

  constructor() {
    if (this.canTx) {
      this.http.get<Page<TxSummary>>(`${environment.apiBase}/admin/transactions?page=0&size=6`)
        .subscribe({ next: p => this.recentTx.set(p.content), error: () => this.recentTx.set([]) });
    }
    if (this.canAudit) {
      this.http.get<Page<AuditRow>>(`${environment.apiBase}/admin/audit-logs?page=0&size=7`)
        .subscribe({ next: p => this.recentAudit.set(p.content), error: () => this.recentAudit.set([]) });
    }
  }

  format(v: number): string {
    if (this.metric() === 'volume') {
      return new Intl.NumberFormat(this.locale(), { notation: v >= 100000 ? 'compact' : 'standard', maximumFractionDigits: 1 }).format(v);
    }
    return new Intl.NumberFormat(this.locale()).format(v);
  }

  shortDate(v: string): string {
    return new Intl.DateTimeFormat(this.locale(), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(v));
  }

  updated(): string {
    const at = this.data.updatedAt();
    return at ? new Intl.DateTimeFormat(this.locale(), { hour: '2-digit', minute: '2-digit' }).format(at) : '';
  }

  private locale(): string {
    return this.i18n.lang() === 'fr' ? 'fr-FR' : 'en-GB';
  }
}

function sum(a: number[]): number {
  return a.reduce((s, v) => s + v, 0);
}

/** Plafond « rond » de l'axe : 1, 2, 2,5, 5 × 10^n. */
function niceCeil(v: number): number {
  if (v <= 4) { return 4; }
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  return ([1, 2, 2.5, 5, 10].map(m => m * p).find(c => c >= v) ?? 10 * p);
}

function spark(values: number[]): { line: string; area: string } | null {
  if (values.length < 2) { return null; }
  const max = Math.max(...values) || 1;
  const pts = values.map((v, i) => [i / (values.length - 1) * 100, 29 - v / max * 25] as const);
  const line = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
  return { line, area: `${line} L100 32 L0 32 Z` };
}
