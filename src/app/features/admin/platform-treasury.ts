import { Component, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { RouterLink } from '@angular/router';
import { environment } from '../../../environments/environment';
import { FcfaPipe, TranslatePipe } from '../../shared/pipes';
import { IconComponent } from '../../shared/icon';

interface Flow { count: number; amount: number }
export interface Treasury {
  environment: string;
  usersAvailable: number; usersBlocked: number; usersPendingPayout: number; usersReferral: number; usersTotal: number;
  providerHeld: number;
  profitCommission: number; profitTransferFees: number; providerFeesAbsorbed: number; profitNet: number;
  profitToday: number; profitMonth: number; uncoveredProviderFees: number;
  depositsToday: Flow; depositsMonth: Flow; payoutsMonth: Flow; ledgerImbalance: number; adminAdjustments?: number;
}

/**
 * Trésorerie de la plateforme (Super Admin) : argent détenu pour les utilisateurs, fonds chez le prestataire et
 * bénéfices de KIFAA. Tous les montants viennent du grand livre côté serveur : rien n'est calculé ni estimé ici.
 */
@Component({
  selector: 'kf-platform-treasury',
  imports: [TranslatePipe, FcfaPipe, IconComponent, RouterLink],
  template: `
    @if (t(); as t) {
      <section class="tr">
        <header class="tr-head">
          <div><span class="tr-eyebrow">{{ 'admin.treasury.eyebrow' | t }} · {{ t.environment }}</span>
            <h3>{{ 'admin.treasury.title' | t }}</h3></div>
          <span class="pill" [attr.data-tone]="t.ledgerImbalance === 0 ? 'green' : 'red'">
            <kf-icon [name]="t.ledgerImbalance === 0 ? 'shield' : 'alert'" [size]="14" />
            {{ (t.ledgerImbalance === 0 ? 'admin.treasury.balanced' : 'admin.treasury.unbalanced') | t }}</span>
        </header>
        <div class="tr-grid">
          <article class="tile hero">
            <span class="lbl"><kf-icon name="wallet" [size]="16" />{{ 'admin.treasury.usersTotal' | t }}</span>
            <strong class="big">{{ t.usersTotal | fcfa }}</strong>
            <ul class="split">
              <li><span>{{ 'admin.treasury.available' | t }}</span><b>{{ t.usersAvailable | fcfa }}</b></li>
              <li><span>{{ 'admin.treasury.blocked' | t }}</span><b>{{ t.usersBlocked | fcfa }}</b></li>
              <li><span>{{ 'admin.treasury.pendingPayout' | t }}</span><b>{{ t.usersPendingPayout | fcfa }}</b></li>
              <li><span>{{ 'admin.treasury.referral' | t }}</span><b>{{ t.usersReferral | fcfa }}</b></li>
            </ul>
          </article>
          <article class="tile profit">
            <span class="lbl"><kf-icon name="trendUp" [size]="16" />{{ 'admin.treasury.profitNet' | t }}</span>
            <strong class="big">{{ t.profitNet | fcfa }}</strong>
            <ul class="split">
              <li><span>{{ 'admin.treasury.commission' | t }}</span><b>{{ t.profitCommission | fcfa }}</b></li>
              <li><span>{{ 'admin.treasury.transferFees' | t }}</span><b>{{ t.profitTransferFees | fcfa }}</b></li>
              <li><span>{{ 'admin.treasury.providerFees' | t }}</span><b class="neg">−{{ t.providerFeesAbsorbed | fcfa }}</b></li>
            </ul>
          </article>
          <article class="tile">
            <span class="lbl"><kf-icon name="clock" [size]="16" />{{ 'admin.treasury.profitToday' | t }}</span>
            <strong class="mid">{{ t.profitToday | fcfa }}</strong>
            <span class="foot">{{ 'admin.treasury.profitMonth' | t }} : <b>{{ t.profitMonth | fcfa }}</b></span>
          </article>
          <article class="tile">
            <span class="lbl"><kf-icon name="layers" [size]="16" />{{ 'admin.treasury.providerHeld' | t }}</span>
            <strong class="mid">{{ t.providerHeld | fcfa }}</strong>
            <span class="foot">{{ 'admin.treasury.providerHeldFoot' | t }}</span>
          </article>
          <article class="tile">
            <span class="lbl"><kf-icon name="arrowDownLeft" [size]="16" />{{ 'admin.treasury.depositsToday' | t }}</span>
            <strong class="mid">{{ t.depositsToday.amount | fcfa }}</strong>
            <span class="foot">{{ 'admin.treasury.count' | t: { n: t.depositsToday.count } }} · {{ 'admin.treasury.month' | t }} {{ t.depositsMonth.amount | fcfa }}</span>
          </article>
          <article class="tile">
            <span class="lbl"><kf-icon name="arrowUpRight" [size]="16" />{{ 'admin.treasury.payoutsMonth' | t }}</span>
            <strong class="mid">{{ t.payoutsMonth.amount | fcfa }}</strong>
            <span class="foot">{{ 'admin.treasury.count' | t: { n: t.payoutsMonth.count } }}</span>
          </article>
        </div>
        <p class="tr-note"><kf-icon name="shield" [size]="14" />{{ 'admin.treasury.note' | t }}
          @if (t.uncoveredProviderFees > 0) { {{ 'admin.treasury.uncovered' | t: { v: t.uncoveredProviderFees } }} }
          @if (t.adminAdjustments) { {{ 'admin.treasury.adjustments' | t: { v: t.adminAdjustments } }} }
          <a routerLink="/admin/reconciliation">{{ 'admin.nav.reconciliation' | t }}</a></p>
      </section>
    } @else if (failed()) {
      <div class="alert alert-warning">{{ 'admin.treasury.unavailable' | t }}</div>
    }
  `,
  styles: `
    :host { display: block; margin-bottom: 1.2rem; }
    .tr { padding: 1.2rem 1.3rem; border-radius: 18px; background: var(--surface); border: 1px solid var(--line); box-shadow: 0 16px 40px -30px rgba(16, 42, 86, .45); }
    .tr-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 1rem; flex-wrap: wrap; margin-bottom: 1rem; }
    .tr-head h3 { margin: .15rem 0 0; font-family: var(--font-display); font-weight: 800; font-size: 1.15rem; color: var(--ink-900); }
    .tr-eyebrow { font-size: .7rem; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; color: var(--ink-600); }
    .tr-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: .9rem; }
    .tile { display: flex; flex-direction: column; gap: .35rem; padding: 1rem 1.05rem; border-radius: 14px; background: var(--bg); border: 1px solid var(--line); min-width: 0; }
    .tile.hero, .tile.profit { grid-column: span 2; }
    .tile.hero { color: #fff; border-color: transparent;
      background: radial-gradient(90% 140% at 100% 0%, rgba(201, 162, 75, .22), transparent 55%), linear-gradient(135deg, #102a56, #0b1f42 60%, #07152e); }
    .tile.profit { background: linear-gradient(135deg, color-mix(in srgb, var(--brand-50) 80%, var(--surface)), var(--surface)); border-color: color-mix(in srgb, var(--brand) 25%, var(--line)); }
    .lbl { display: flex; align-items: center; gap: .4rem; font-size: .78rem; font-weight: 600; color: var(--ink-600); }
    .hero .lbl, .hero .split span { color: #a9b8d6; }
    .big { font-family: var(--font-display); font-size: 1.9rem; font-weight: 800; letter-spacing: -.02em; font-variant-numeric: tabular-nums; color: var(--ink-900); line-height: 1.1; }
    .hero .big { color: #fff; }
    .mid { font-family: var(--font-display); font-size: 1.3rem; font-weight: 800; font-variant-numeric: tabular-nums; color: var(--ink-900); }
    .split { list-style: none; margin: .35rem 0 0; padding: 0; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: .35rem .9rem; }
    .split li { display: flex; flex-direction: column; font-size: .74rem; color: var(--ink-600); min-width: 0; }
    .split b { font-size: .9rem; color: var(--ink-900); font-variant-numeric: tabular-nums; }
    .hero .split b { color: #fff; }
    .neg { color: var(--red-700) !important; }
    .foot { font-size: .74rem; color: var(--ink-600); }
    .foot b { color: var(--ink-900); }
    .tr-note { display: flex; align-items: center; gap: .4rem; flex-wrap: wrap; margin: .9rem 0 0; font-size: .76rem; color: var(--ink-600); }
    .tr-note kf-icon { color: var(--brand); }
    @media (max-width: 1100px) { .tr-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
    @media (max-width: 640px) { .tr-grid { grid-template-columns: minmax(0, 1fr); } .tile.hero, .tile.profit { grid-column: auto; } }
  `
})
export class PlatformTreasuryComponent {
  readonly t = signal<Treasury | null>(null);
  readonly failed = signal(false);

  constructor() {
    inject(HttpClient).get<Treasury>(`${environment.apiBase}/admin/finance/overview`)
      .subscribe({ next: v => this.t.set(v), error: () => this.failed.set(true) });
  }
}
