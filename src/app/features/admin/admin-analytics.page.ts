import { Component, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { LowerCasePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { environment } from '../../../environments/environment';
import { I18nService } from '../../core/i18n.service';
import { errorMessage } from '../../core/api';
import { IconComponent } from '../../shared/icon';
import { TranslatePipe } from '../../shared/pipes';

type Metric = 'visitors' | 'sessions' | 'pageViews' | 'signups';
type CitySort = 'total' | 'period' | 'city' | 'verified' | 'lastSignup';

interface Totals { visitors: number; sessions: number; pageViews: number; newVisitors: number; signedIn: number; }
interface DayRow { date: string; visitors: number; sessions: number; pageViews: number; signups: number; }
interface GeoRow { country: string; city?: string; cities?: number; total: number; period: number; individual: number; business: number; verified: number; lastSignup: string | null; }
interface Analytics {
  days: number; from: string; to: string; generatedAt: string;
  visits: {
    geoEnabled: boolean; current: Totals; previous: Totals; today: Totals; liveNow: number; allTime: number; daily: DayRow[];
    topPages: { path: string; views: number; visitors: number }[]; entryPages: { path: string; sessions: number }[];
    sources: { source: string; sessions: number }[]; devices: { device: string; visitors: number }[];
    languages: { language: string; visitors: number }[]; countries: { country: string; visitors: number; sessions: number }[];
    cities: { country: string; city: string; visitors: number }[]; unknownCountryVisitors: number; hours: number[];
  };
  signups: {
    totals: { total: number; period: number; previous: number; individual: number; business: number; periodIndividual: number;
      periodBusiness: number; verified: number; contactsVerified: number; countries: number; };
    byCountry: GeoRow[]; byCity: GeoRow[];
  };
}

/** Nom lisible des pages suivies (chemins normalisés côté serveur). */
const PAGE_KEYS: Record<string, string> = {
  '/': 'home', '/pricing': 'pricing', '/how-it-works': 'how', '/security': 'security', '/faq': 'faq', '/contact': 'contact',
  '/login': 'login', '/register': 'register', '/forgot-password': 'forgot', '/change-password': 'change', '/app': 'app',
  '/app/transactions': 'appTx', '/app/transactions/new': 'appTxNew', '/app/transactions/:id': 'appTxId', '/app/wallet': 'appWallet',
  '/app/transfer': 'appTransfer', '/app/payouts': 'appPayouts', '/app/referral': 'appReferral', '/app/security': 'appSecurity',
  '/app/verification': 'appKyc'
};

/**
 * Statistiques de la console : audience du site (pages vues anonymes) et inscriptions par pays / ville.
 * Tous les chiffres viennent de l'API ; rien n'est estimé côté navigateur.
 */
@Component({
  selector: 'kf-admin-analytics',
  imports: [FormsModule, LowerCasePipe, TranslatePipe, IconComponent],
  templateUrl: './admin-analytics.page.html',
  styleUrl: './admin-analytics.page.css'
})
export class AdminAnalyticsPage {
  private readonly http = inject(HttpClient);
  readonly i18n = inject(I18nService);

  readonly periods = [7, 30, 90, 365];
  readonly metrics: Metric[] = ['visitors', 'sessions', 'pageViews', 'signups'];
  readonly days = signal(30);
  readonly data = signal<Analytics | null>(null);
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);
  readonly metric = signal<Metric>('visitors');
  readonly hover = signal<number | null>(null);
  readonly country = signal<string | null>(null);
  readonly query = signal('');
  readonly sort = signal<CitySort>('total');
  readonly shown = signal(15);
  readonly exportOpen = signal(false);

  readonly v = computed(() => this.data()?.visits ?? null);
  readonly s = computed(() => this.data()?.signups ?? null);

  readonly kpis = computed(() => {
    const v = this.v(); const s = this.s();
    if (!v || !s) { return null; }
    const c = v.current; const p = v.previous;
    const conv = c.visitors ? s.totals.period / c.visitors * 100 : null;
    const prevConv = p.visitors ? s.totals.previous / p.visitors * 100 : null;
    return [
      { key: 'visitors', icon: 'users', tone: 'green', value: this.num(c.visitors), delta: delta(c.visitors, p.visitors),
        foot: { k: 'visitorsFoot', n: this.num(c.newVisitors) } },
      { key: 'sessions', icon: 'target', tone: 'blue', value: this.num(c.sessions), delta: delta(c.sessions, p.sessions),
        foot: { k: 'sessionsFoot', n: c.sessions ? this.dec(c.pageViews / c.sessions) : '0' } },
      { key: 'pageViews', icon: 'eye', tone: 'amber', value: this.num(c.pageViews), delta: delta(c.pageViews, p.pageViews),
        foot: { k: 'pageViewsFoot', n: this.num(v.today.pageViews) } },
      { key: 'signups', icon: 'user', tone: 'green', value: this.num(s.totals.period), delta: delta(s.totals.period, s.totals.previous),
        foot: { k: 'signupsFoot', n: this.num(s.totals.total) } },
      { key: 'conversion', icon: 'trendUp', tone: 'dark', value: conv === null ? '—' : this.dec(conv) + ' %',
        delta: conv === null || prevConv === null ? null : { pct: conv - prevConv, pts: true },
        foot: { k: 'conversionFoot', n: '' } }
    ];
  });

  /** Courbe de la série choisie (SVG 1000 × 240, axe Y « rond »). */
  readonly chart = computed(() => {
    const rows = this.v()?.daily ?? [];
    const m = this.metric();
    const values = rows.map(r => r[m]);
    const max = niceCeil(Math.max(0, ...values));
    const n = values.length;
    const x = (i: number) => n <= 1 ? 500 : i / (n - 1) * 1000;
    const y = (val: number) => 232 - (max ? val / max * 220 : 0);
    const pts = values.map((val, i) => [x(i), y(val)] as const);
    const line = pts.map(([a, b], i) => `${i ? 'L' : 'M'}${a.toFixed(1)} ${b.toFixed(1)}`).join(' ');
    const fmtShort = new Intl.DateTimeFormat(this.locale(), { day: 'numeric', month: 'short' });
    const fmtLong = new Intl.DateTimeFormat(this.locale(), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    const labelEvery = Math.max(1, Math.ceil(n / 7));
    let peak = -1;
    values.forEach((val, i) => { if (val > 0 && (peak < 0 || val > values[peak])) { peak = i; } });
    return {
      n, max, line, area: n ? `${line} L${x(n - 1).toFixed(1)} 232 L${x(0).toFixed(1)} 232 Z` : '',
      ticks: [4, 3, 2, 1, 0].map(k => max * k / 4),
      total: m === 'visitors' ? null : values.reduce((a, b) => a + b, 0),
      empty: values.every(val => val === 0),
      peak: peak >= 0 ? fmtLong.format(day(rows[peak].date)) : null,
      points: rows.map((r, i) => ({ i, x: x(i) / 10, y: y(values[i]) / 240 * 100, value: values[i], long: fmtLong.format(day(r.date)),
        label: i % labelEvery === 0 || i === n - 1 ? fmtShort.format(day(r.date)) : '' }))
    };
  });

  readonly countryRows = computed(() => {
    const rows = this.s()?.byCountry ?? [];
    const total = rows.reduce((a, r) => a + r.total, 0) || 1;
    return rows.map(r => ({ ...r, name: this.countryName(r.country), share: r.total / total * 100 }));
  });
  readonly maxCountry = computed(() => Math.max(1, ...this.countryRows().map(r => r.total)));

  readonly cityRows = computed(() => {
    const q = normalize(this.query());
    const c = this.country();
    const all = this.s()?.byCity ?? [];
    const sum = all.filter(r => !c || r.country === c).reduce((a, r) => a + r.total, 0) || 1;
    const rows = all.filter(r => (!c || r.country === c) && (!q || normalize(r.city ?? '').includes(q)))
      .map(r => ({ ...r, name: this.countryName(r.country), share: r.total / sum * 100 }));
    const k = this.sort();
    return rows.sort((a, b) => k === 'city' ? (a.city ?? '').localeCompare(b.city ?? '', this.locale())
      : k === 'lastSignup' ? (b.lastSignup ?? '').localeCompare(a.lastSignup ?? '')
      : (b[k] - a[k]) || (b.total - a.total));
  });
  readonly maxCity = computed(() => Math.max(1, ...this.cityRows().map(r => r.total)));
  readonly topCities = computed(() => [...(this.s()?.byCity ?? [])].filter(r => !this.country() || r.country === this.country()).slice(0, 10));
  readonly maxTopCity = computed(() => Math.max(1, ...this.topCities().map(r => r.total)));

  readonly mix = computed(() => {
    const t = this.s()?.totals;
    if (!t) { return null; }
    const pct = (a: number) => t.total ? a / t.total * 100 : 0;
    return {
      total: t.total,
      individual: { n: t.individual, pct: pct(t.individual), period: t.periodIndividual },
      business: { n: t.business, pct: pct(t.business), period: t.periodBusiness },
      verified: { n: t.verified, pct: pct(t.verified) }, contacts: { n: t.contactsVerified, pct: pct(t.contactsVerified) },
      countries: t.countries, cities: this.s()?.byCity.length ?? 0
    };
  });

  readonly pages = computed(() => {
    const rows = this.v()?.topPages ?? [];
    const max = Math.max(1, ...rows.map(r => r.views));
    return rows.map(r => ({ ...r, label: this.pageLabel(r.path), pct: r.views / max * 100 }));
  });
  readonly entries = computed(() => {
    const rows = this.v()?.entryPages ?? [];
    const max = Math.max(1, ...rows.map(r => r.sessions));
    return rows.map(r => ({ ...r, label: this.pageLabel(r.path), pct: r.sessions / max * 100 }));
  });
  readonly sources = computed(() => share(this.v()?.sources ?? [], r => r.sessions));
  readonly devices = computed(() => {
    const rows = this.v()?.devices ?? [];
    const order = ['MOBILE', 'DESKTOP', 'TABLET'];
    const all = order.map(d => ({ device: d, visitors: rows.find(r => r.device === d)?.visitors ?? 0 }));
    return share(all, r => r.visitors);
  });
  readonly languages = computed(() => share(this.v()?.languages ?? [], r => r.visitors));
  readonly visitorCountries = computed(() => share(this.v()?.countries ?? [], r => r.visitors).map(r => ({ ...r, name: this.countryName(r.country) })));
  readonly visitorCities = computed(() => share(this.v()?.cities ?? [], r => r.visitors));
  readonly hours = computed(() => {
    const h = this.v()?.hours ?? [];
    const max = Math.max(1, ...h);
    const peak = h.some(x => x > 0) ? h.indexOf(Math.max(...h)) : -1;
    return { bars: h.map((val, i) => ({ i, val, pct: val / max * 100, peak: i === peak })), peak };
  });

  constructor() {
    this.load();
  }

  setDays(d: number): void {
    if (d === this.days()) { return; }
    this.days.set(d);
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.error.set(null);
    this.http.get<Analytics>(`${environment.apiBase}/admin/analytics?days=${this.days()}`).subscribe({
      next: d => { this.data.set(d); this.loading.set(false); this.hover.set(null); },
      error: e => { this.error.set(errorMessage(e, this.i18n)); this.loading.set(false); }
    });
  }

  pickCountry(c: string | null): void {
    this.country.set(this.country() === c ? null : c);
    this.shown.set(15);
  }

  setSort(k: CitySort): void {
    this.sort.set(k);
  }

  onPlotMove(ev: PointerEvent, el: HTMLElement): void {
    const n = this.chart().n;
    if (!n) { return; }
    const r = el.getBoundingClientRect();
    const f = Math.min(1, Math.max(0, (ev.clientX - r.left) / r.width));
    this.hover.set(Math.round(f * (n - 1)));
  }

  onPlotKey(ev: KeyboardEvent): void {
    const n = this.chart().n;
    if (!n) { return; }
    const cur = this.hover() ?? n - 1;
    if (ev.key === 'ArrowLeft') { this.hover.set(Math.max(0, cur - 1)); ev.preventDefault(); }
    if (ev.key === 'ArrowRight') { this.hover.set(Math.min(n - 1, cur + 1)); ev.preventDefault(); }
  }

  pageLabel(path: string): string {
    const k = PAGE_KEYS[path];
    return k ? this.i18n.t('admin.analytics.pg.' + k) : path;
  }

  countryName(code: string | null | undefined): string {
    if (!code) { return '—'; }
    try {
      return new Intl.DisplayNames([this.locale()], { type: 'region' }).of(code) ?? code;
    } catch {
      return code;
    }
  }

  num(v: number | null | undefined): string {
    return new Intl.NumberFormat(this.locale()).format(v ?? 0);
  }

  dec(v: number): string {
    return new Intl.NumberFormat(this.locale(), { maximumFractionDigits: 1 }).format(v);
  }

  date(v: string | null): string {
    return v ? new Intl.DateTimeFormat(this.locale(), { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(v)) : '—';
  }

  hourLabel(h: number): string {
    return `${String(h).padStart(2, '0')}h`;
  }

  updated(): string {
    const at = this.data()?.generatedAt;
    return at ? new Intl.DateTimeFormat(this.locale(), { hour: '2-digit', minute: '2-digit' }).format(new Date(at)) : '';
  }

  /** Export CSV (séparateur « ; », lisible directement dans Excel en français). */
  exportCsv(kind: 'cities' | 'countries' | 'daily'): void {
    this.exportOpen.set(false);
    const t = (k: string) => this.i18n.t(k);
    let head: string[]; let rows: (string | number)[][];
    if (kind === 'daily') {
      head = ['date', ...this.metrics.map(m => t('admin.analytics.chart.m.' + m))];
      rows = (this.v()?.daily ?? []).map(r => [r.date, r.visitors, r.sessions, r.pageViews, r.signups]);
    } else {
      const geo = kind === 'cities' ? this.cityRows() : this.countryRows();
      head = [...(kind === 'cities' ? [t('admin.analytics.cities.city')] : []), t('admin.analytics.geo.country'), 'ISO',
        t('admin.analytics.geo.total'), t('admin.analytics.geo.period'), t('admin.analytics.geo.individual'),
        t('admin.analytics.geo.business'), t('admin.analytics.geo.verified'), t('admin.analytics.cities.last')];
      rows = geo.map(r => [...(kind === 'cities' ? [r.city ?? ''] : []), r.name, r.country, r.total, r.period, r.individual,
        r.business, r.verified, r.lastSignup ?? '']);
    }
    const csv = [head, ...rows].map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(';')).join('\r\n');
    const url = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `kifaa-${kind}-${this.data()?.to ?? 'export'}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  private locale(): string {
    return this.i18n.lang() === 'fr' ? 'fr-FR' : 'en-GB';
  }
}

function day(iso: string): Date {
  return new Date(iso + 'T12:00:00');
}

function delta(cur: number, prev: number): { pct: number; pts?: boolean } | null {
  if (!prev) { return cur ? null : null; }
  return { pct: (cur - prev) / prev * 100 };
}

function share<T>(rows: T[], val: (r: T) => number): (T & { pct: number; share: number })[] {
  const total = rows.reduce((a, r) => a + val(r), 0) || 1;
  const max = Math.max(1, ...rows.map(val));
  return rows.map(r => ({ ...r, pct: val(r) / max * 100, share: val(r) / total * 100 }));
}

function normalize(s: string): string {
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}

/** Plafond « rond » de l'axe : 1, 2, 2,5, 5 × 10^n. */
function niceCeil(v: number): number {
  if (v <= 4) { return 4; }
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  return [1, 2, 2.5, 5, 10].map(m => m * p).find(c => c >= v) ?? 10 * p;
}
