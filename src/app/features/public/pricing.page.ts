import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { RouterLink } from '@angular/router';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { debounceTime, filter } from 'rxjs';
import { environment } from '../../../environments/environment';
import { I18nService } from '../../core/i18n.service';
import { errorMessage } from '../../core/api';
import { FcfaPipe, TranslatePipe } from '../../shared/pipes';
import { IconComponent } from '../../shared/icon';
import { PageHero } from '../../shared/page-hero';
import { RevealDirective } from '../../shared/reveal';
import { TouchFocusDirective } from '../../shared/touch-motion';

interface Rule {
  category: string; labelFr: string; labelEn: string; version: number; ratePercent: number;
  payerSharePct: number | null; payeeSharePct: number | null; status: string;
}

/** Règles financières en vigueur (version active approuvée par le Super Admin) : aucune donnée interne. */
interface FinRules {
  active: boolean; version?: number; depositFeePercent?: number; withdrawalDeductionPercent?: number;
  transferRateClient?: number | null; transferRateSupplier?: number | null; businessTransferMode?: string; transferRateBusiness?: number | null;
}

interface Simulation {
  ratePercent: number; amount: number; commissionTotal: number; payerFee: number; payeeFee: number;
  payerTotal: number; payeeNet: number;
}

const QUICK = [10000, 50000, 100000, 500000];

/**
 * Tarifs réels issus des règles en base + simulateur (recalcul automatique, curseur, montants rapides).
 * Les taux non validés sont signalés comme tels.
 */
@Component({
  selector: 'kf-pricing',
  imports: [ReactiveFormsModule, RouterLink, TranslatePipe, FcfaPipe, IconComponent, PageHero, RevealDirective, TouchFocusDirective],
  template: `
    <kf-page-hero photo="photos/page-pricing.webp">
      <span class="tag"><span class="live-dot" aria-hidden="true"></span>{{ 'site.pricing.tag' | t }}</span>
      <h1>{{ 'site.pricing.titleA' | t }} <em>{{ 'site.pricing.titleB' | t }}</em></h1>
      <p class="intro">{{ 'pricing.intro' | t }}</p>
      <div class="page-actions hero-actions">
        <button type="button" class="btn btn-primary btn-lg" (click)="toSimulator()">{{ 'pricing.simulator' | t }} ↓</button>
        <a routerLink="/register" class="btn btn-ghost btn-lg">{{ 'home.ctaRegister' | t }}</a>
      </div>
      @if (activeRules()[0]; as r) {
        <div float class="float-card">
          <span class="fc-icon rate">{{ r.ratePercent }}<small>%</small></span>
          <span><strong>{{ 'site.pricing.floatLabel' | t }}</strong><small>{{ i18n.lang() === 'fr' ? r.labelFr : r.labelEn }}</small></span>
        </div>
      }
    </kf-page-hero>

    <section class="band band-white" id="simulateur">
      <div class="container">
        <div class="sec-head" kfReveal>
          <span class="tag">{{ 'pricing.simulator' | t }}</span>
          <h2 class="section-title">{{ 'site.pricing.simTitle' | t }}</h2>
          <p>{{ 'site.pricing.simSub' | t }}</p>
        </div>

        <div class="sim" kfReveal="zoom">
          <form [formGroup]="form" (ngSubmit)="simulate()" class="sim-form">
            <div class="field">
              <label for="cat">{{ 'pricing.operation' | t }}</label>
              <select id="cat" formControlName="category">
                @for (r of activeRules(); track r.category) {
                  <option [value]="r.category">{{ i18n.lang() === 'fr' ? r.labelFr : r.labelEn }} — {{ r.ratePercent }} %</option>
                }
              </select>
            </div>
            <div class="field">
              <label for="amt">{{ 'common.amount' | t }} (FCFA)</label>
              <div class="amount-box">
                <input id="amt" type="number" min="1" formControlName="amount" inputmode="numeric">
                <span>FCFA</span>
              </div>
              <input type="range" class="range" min="1000" max="1000000" step="1000" [value]="amountValue()"
                     (input)="setAmount(+$any($event.target).value)" [style.--pct.%]="rangePct()" [attr.aria-label]="'common.amount' | t">
            </div>
            <div class="quick">
              <span>{{ 'site.pricing.quick' | t }}</span>
              @for (q of quick; track q) {
                <button type="button" class="chip-btn" [class.on]="form.controls.amount.value === q" (click)="setAmount(q)">{{ q | fcfa }}</button>
              }
            </div>
            <button class="btn btn-primary sr-submit" type="submit" [disabled]="form.invalid || activeRules().length === 0">{{ 'pricing.compute' | t }}</button>
            @if (error()) { <div class="alert alert-error">{{ error() }}</div> }
          </form>

          <aside class="result" aria-live="polite" [class.busy]="busy()">
            <span class="r-label">{{ 'pricing.payerTotal' | t }}</span>
            <p class="r-big">{{ result() ? (shownTotal() | fcfa) : '—' }}</p>
            @if (result(); as r) {
              <div class="bar" role="img" [attr.aria-label]="'site.pricing.breakdown' | t">
                <span class="seg amount" [style.flex-grow]="r.amount"></span>
                <span class="seg fee" [style.flex-grow]="r.payerFee || 0.0001"></span>
              </div>
              <ul class="legend">
                <li><i class="dot amount"></i>{{ 'common.amount' | t }}<b>{{ r.amount | fcfa }}</b></li>
                <li><i class="dot fee"></i>{{ 'pricing.payerFee' | t }}<b>{{ r.payerFee | fcfa }}</b></li>
              </ul>
              <dl class="r-kv">
                <dt>{{ 'pricing.commission' | t }} ({{ r.ratePercent }} %)</dt><dd>{{ r.commissionTotal | fcfa }}</dd>
                <dt>{{ 'pricing.payeeFee' | t }}</dt><dd>{{ r.payeeFee | fcfa }}</dd>
                <dt class="strong">{{ 'pricing.payeeNet' | t }}</dt><dd class="strong">{{ r.payeeNet | fcfa }}</dd>
              </dl>
            }
            <p class="r-note"><kf-icon name="lock" [size]="14" />{{ 'site.pricing.totalNote' | t }}</p>
          </aside>
        </div>
      </div>
    </section>

    <section class="band band-mesh">
      <div class="container">
        <div class="sec-head" kfReveal>
          <span class="tag">{{ 'pricing.rate' | t }}</span>
          <h2 class="section-title">{{ 'site.pricing.rulesTitle' | t }}</h2>
          <p>{{ 'site.pricing.rulesSub' | t }}</p>
        </div>
        <div class="rules">
          @for (r of rules(); track r.category + r.version; let i = $index) {
            <article class="rule" [class.pending]="r.status !== 'ACTIVE'" kfTouchFocus kfReveal [rvDelay]="i * 90">
              <div class="rule-rate">{{ r.ratePercent }}<small>%</small></div>
              <div class="rule-body">
                <h3>{{ i18n.lang() === 'fr' ? r.labelFr : r.labelEn }}</h3>
                <p>{{ 'pricing.split' | t }} : {{ r.payerSharePct !== null ? (r.payerSharePct + ' / ' + r.payeeSharePct) : '—' }}</p>
              </div>
              @if (r.status === 'ACTIVE') { <span class="state green">{{ 'pricing.active' | t }}</span> }
              @else { <span class="state amber">{{ 'pricing.pending' | t }}</span> }
            </article>
          }
        </div>
        <p class="hint">{{ 'pricing.pendingNote' | t }}</p>
      </div>
    </section>

    <section class="band band-white" id="wallet-fees">
      <div class="container">
        <div class="sec-head" kfReveal>
          <span class="tag">{{ 'site.pricing.walletTag' | t }}</span>
          <h2 class="section-title">{{ 'site.pricing.walletTitle' | t }}</h2>
          <p>{{ 'site.pricing.walletSub' | t }}</p>
        </div>
        @if (fin(); as f) {
          @if (f.active) {
            <div class="ops">
              <article class="op" kfReveal>
                <span class="op-ico"><kf-icon name="arrowDownLeft" [size]="22" /></span>
                <h3>{{ 'site.pricing.depositTitle' | t }}</h3>
                <p class="op-big">0 <small>%</small></p>
                <p>{{ 'site.pricing.depositText' | t }}</p>
              </article>
              <article class="op" kfReveal [rvDelay]="90">
                <span class="op-ico"><kf-icon name="arrowUpRight" [size]="22" /></span>
                <h3>{{ 'site.pricing.payoutTitle' | t }}</h3>
                <p class="op-big">{{ num(f.withdrawalDeductionPercent) }} <small>%</small></p>
                <p>{{ 'site.pricing.payoutText' | t: { p: num(f.withdrawalDeductionPercent) } }}</p>
              </article>
              <article class="op" kfReveal [rvDelay]="180">
                <span class="op-ico"><kf-icon name="send" [size]="22" /></span>
                <h3>{{ 'site.pricing.transferTitle' | t }}</h3>
                <ul class="op-rates">
                  <li><span>{{ 'site.pricing.forClient' | t }}</span><b>{{ num(f.transferRateClient) }} %</b></li>
                  <li><span>{{ 'site.pricing.forSupplier' | t }}</span><b>{{ num(f.transferRateSupplier) }} %</b></li>
                  <li><span>{{ 'site.pricing.forBusiness' | t }}</span>
                    <b>{{ f.businessTransferMode === 'RATE' ? num(f.transferRateBusiness) + ' %' : ('site.pricing.notOpen' | t) }}</b></li>
                </ul>
                <p>{{ 'site.pricing.transferText' | t }}</p>
              </article>
            </div>
          } @else {
            <div class="alert alert-info">{{ 'site.pricing.finPending' | t }}</div>
          }
        }
        <p class="more"><a routerLink="/faq" class="link-strong">{{ 'faq.title' | t }} →</a></p>
      </div>
    </section>
  `,
  styles: `
    .hero-actions { margin-top: 1.8rem; }
    .fc-icon.rate { display: flex; align-items: baseline; justify-content: center; padding-top: .55rem; font-family: var(--font-display); font-weight: 800; font-size: 1.05rem; }
    .fc-icon.rate small { font-size: .65rem; margin-left: 1px; }

    .sim { display: grid; grid-template-columns: minmax(0, 1.1fr) minmax(0, 1fr); gap: 0; border-radius: 24px; overflow: hidden;
      border: 1px solid var(--line); box-shadow: 0 40px 80px -48px rgba(16, 45, 54, .55); background: var(--surface); }
    .sim-form { padding: clamp(1.5rem, 3.5vw, 2.6rem); display: flex; flex-direction: column; gap: .4rem; }
    .amount-box { position: relative; }
    .amount-box input { font-family: var(--font-display); font-weight: 700; font-size: 1.5rem; padding: .8rem 4.5rem .8rem 1rem; }
    .amount-box span { position: absolute; right: 1rem; top: 50%; transform: translateY(-50%); color: var(--ink-600); font-weight: 600; font-size: .85rem; }
    .range { -webkit-appearance: none; appearance: none; width: 100%; height: 6px; margin: 1.1rem 0 .4rem; padding: 0; border: 0; border-radius: 6px; cursor: pointer;
      background: linear-gradient(90deg, var(--brand) var(--pct, 0%), var(--line) var(--pct, 0%)); box-shadow: none; }
    .range::-webkit-slider-thumb { -webkit-appearance: none; width: 22px; height: 22px; border-radius: 50%; background: var(--surface); border: 3px solid var(--brand);
      box-shadow: 0 4px 12px -2px color-mix(in srgb, var(--brand) 60%, transparent); transition: transform .2s; }
    .range::-webkit-slider-thumb:hover { transform: scale(1.15); }
    .range::-moz-range-thumb { width: 18px; height: 18px; border-radius: 50%; background: var(--surface); border: 3px solid var(--brand); }
    .range:focus { box-shadow: none; }
    .range:focus-visible { outline: 2px solid var(--brand); outline-offset: 6px; }
    .quick { display: flex; flex-wrap: wrap; align-items: center; gap: .45rem; margin-top: .4rem; }
    .quick > span { font-size: .78rem; color: var(--ink-600); margin-right: .2rem; }
    .chip-btn { padding: .45rem .7rem; border-radius: 999px; border: 1px solid var(--line); background: var(--surface); color: var(--ink-800);
      font: inherit; font-size: .78rem; font-weight: 600; cursor: pointer; transition: all .2s; }
    .chip-btn:hover { border-color: var(--brand); color: var(--brand); }
    .chip-btn.on { background: var(--brand); border-color: var(--brand); color: var(--on-brand); }
    .sr-submit { align-self: flex-start; margin-top: 1.2rem; }
    .sim-form .alert { margin: 1rem 0 0; }

    .result { position: relative; overflow: hidden; padding: clamp(1.5rem, 3.5vw, 2.6rem); color: #fff; display: flex; flex-direction: column;
      background: radial-gradient(80% 60% at 100% 0%, rgba(42, 174, 140, .38), transparent 70%), radial-gradient(60% 50% at 0% 100%, rgba(108, 147, 230, .2), transparent 70%), var(--deep); }
    .result.busy .r-big { opacity: .55; }
    .r-label { font-size: .72rem; font-weight: 600; text-transform: uppercase; letter-spacing: .06em; color: #8FD9C2; }
    .r-big { font-family: var(--font-display); font-weight: 800; font-size: clamp(2.2rem, 4vw, 3.1rem); letter-spacing: -.02em; margin: .5rem 0 1.4rem;
      font-variant-numeric: tabular-nums; transition: opacity .2s; }
    .bar { display: flex; gap: 3px; height: 12px; border-radius: 8px; overflow: hidden; background: rgba(255, 255, 255, .08); }
    .seg { display: block; min-width: 4px; transition: flex-grow .6s var(--ease-out); }
    .seg.amount { background: linear-gradient(90deg, #2AAE8C, #3CC4A0); }
    .seg.fee { background: #6C93E6; }
    .legend { list-style: none; margin: .9rem 0 1.4rem; padding: 0; display: flex; flex-direction: column; gap: .45rem; font-size: .84rem; color: var(--on-dark); }
    .legend li { display: flex; align-items: center; gap: .55rem; }
    .legend b { margin-left: auto; color: #fff; font-weight: 600; font-variant-numeric: tabular-nums; }
    .dot { width: 10px; height: 10px; border-radius: 3px; }
    .dot.amount { background: #3CC4A0; } .dot.fee { background: #6C93E6; }
    .r-kv { display: grid; grid-template-columns: 1fr auto; gap: .55rem 1rem; margin: 0; padding-top: 1.1rem; border-top: 1px solid rgba(255, 255, 255, .12); font-size: .86rem; }
    .r-kv dt { color: var(--on-dark); } .r-kv dd { margin: 0; text-align: right; font-weight: 600; font-variant-numeric: tabular-nums; }
    .r-kv .strong { color: #fff; font-weight: 700; }
    .r-kv dd.strong { color: #8FD9C2; }
    .r-note { display: flex; gap: .5rem; align-items: flex-start; margin: auto 0 0; padding-top: 1.4rem; font-size: .76rem; color: var(--on-dark); line-height: 1.5; }
    .r-note kf-icon { flex: none; margin-top: .1rem; }

    .rules { display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 1rem; }
    .rule { display: flex; align-items: center; gap: 1.1rem; padding: 1.3rem 1.4rem; border-radius: 18px; background: var(--surface); border: 1px solid var(--line);
      box-shadow: var(--home-card-shadow); transition: transform .3s, border-color .3s, opacity .9s var(--ease-out) var(--rd, 0ms), translate .9s var(--ease-out) var(--rd, 0ms); }
    .rule:hover, .rule.t-focus { transform: translateY(-3px); border-color: color-mix(in srgb, var(--brand) 40%, var(--line)); }
    .rule.pending { border-style: dashed; }
    .rule-rate { width: 64px; height: 64px; flex: none; border-radius: 18px; display: flex; align-items: center; justify-content: center; gap: 1px; font-family: var(--font-display); font-weight: 800; font-size: 1.35rem;
      color: #fff; background: linear-gradient(135deg, #2AAE8C, #087F68); box-shadow: 0 12px 24px -12px rgba(8, 127, 104, .8); }
    .rule.pending .rule-rate { background: linear-gradient(135deg, #C8A15A, #9A6B1E); box-shadow: none; }
    .rule-rate small { font-size: .7rem; }
    .rule-body { flex: 1; min-width: 0; }
    .rule-body h3 { margin: 0 0 .25rem; font-size: 1rem; }
    .rule-body p { margin: 0; font-size: .8rem; color: var(--ink-600); }
    .hint { color: var(--ink-600); font-size: .8rem; margin: 1.4rem 0 0; }
    .more { margin: 1rem 0 0; }
    .ops { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 260px), 1fr)); gap: 1rem; }
    .op { padding: 1.4rem; border-radius: 18px; background: var(--surface); border: 1px solid var(--line); box-shadow: var(--home-card-shadow);
      display: flex; flex-direction: column; gap: .5rem; min-width: 0; }
    .op h3 { margin: .3rem 0 0; font-size: 1.05rem; }
    .op p { margin: 0; color: var(--ink-600); font-size: .86rem; line-height: 1.55; }
    .op .op-big { font-family: var(--font-display); font-weight: 800; font-size: 2rem; color: var(--ink-900); line-height: 1.1; }
    .op-big small { font-size: 1rem; }
    .op-ico { width: 44px; height: 44px; border-radius: 12px; display: grid; place-items: center; background: var(--brand-50); color: var(--brand); }
    .op-rates { list-style: none; margin: .2rem 0; padding: 0; display: flex; flex-direction: column; gap: .35rem; }
    .op-rates li { display: flex; justify-content: space-between; gap: .8rem; font-size: .9rem; border-bottom: 1px dashed var(--line); padding-bottom: .3rem; }
    .op-rates b { color: var(--ink-900); white-space: nowrap; }
    @media (max-width: 900px) { .sim { grid-template-columns: minmax(0, 1fr); } }
  `
})
export class PricingPage {
  readonly i18n = inject(I18nService);
  private http = inject(HttpClient);
  readonly quick = QUICK;
  readonly rules = signal<Rule[]>([]);
  readonly activeRules = signal<Rule[]>([]);
  readonly result = signal<Simulation | null>(null);
  readonly fin = signal<FinRules | null>(null);
  readonly shownTotal = signal(0);
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);
  readonly form = inject(FormBuilder).nonNullable.group({
    category: ['', Validators.required],
    amount: [100000, [Validators.required, Validators.min(1)]]
  });
  private readonly amount = signal(100000);
  /** Le curseur et le champ partagent le même montant : le curseur passe par setAmount() pour que le champ suive. */
  readonly amountValue = this.amount.asReadonly();
  readonly rangePct = computed(() => Math.min(100, Math.max(0, (this.amount() - 1000) / (1000000 - 1000) * 100)));
  private frame = 0;

  constructor() {
    const destroyRef = inject(DestroyRef);
    destroyRef.onDestroy(() => cancelAnimationFrame(this.frame));
    this.form.controls.amount.valueChanges.pipe(takeUntilDestroyed()).subscribe(v => this.amount.set(Number(v) || 0));
    // Recalcul automatique dès que l'opération ou le montant change.
    this.form.valueChanges.pipe(debounceTime(350), filter(() => this.form.valid && this.activeRules().length > 0), takeUntilDestroyed())
      .subscribe(() => this.simulate());

    this.http.get<FinRules>(`${environment.apiBase}/public/financial-rules`).subscribe({ next: f => this.fin.set(f), error: () => this.fin.set({ active: false }) });
    this.http.get<Rule[]>(`${environment.apiBase}/public/commission-rules`).subscribe({
      next: rules => {
        this.rules.set(rules);
        const active = rules.filter(r => r.status === 'ACTIVE');
        this.activeRules.set(active);
        if (active.length) { this.form.controls.category.setValue(active[0].category); }
      },
      error: e => this.error.set(errorMessage(e, this.i18n))
    });
  }

  num(v: number | null | undefined): string {
    return v === null || v === undefined ? '—' : String(Number(v)).replace('.', this.i18n.lang() === 'fr' ? ',' : '.');
  }

  setAmount(v: number): void { this.form.controls.amount.setValue(v); }

  toSimulator(): void {
    const smooth = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
    document.getElementById('simulateur')?.scrollIntoView({ behavior: smooth, block: 'start' });
  }

  simulate(): void {
    this.error.set(null);
    this.busy.set(true);
    this.http.post<Simulation>(`${environment.apiBase}/public/fees/simulate`, this.form.getRawValue()).subscribe({
      next: r => { this.busy.set(false); this.result.set(r); this.animateTotal(r.payerTotal); },
      error: e => { this.busy.set(false); this.result.set(null); this.error.set(errorMessage(e, this.i18n)); }
    });
  }

  /** Le total « défile » de l'ancienne valeur vers la nouvelle. */
  private animateTotal(to: number): void {
    cancelAnimationFrame(this.frame);
    const from = this.shownTotal();
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches || from === to) { this.shownTotal.set(to); return; }
    const start = performance.now(), duration = 650;
    const step = (now: number) => {
      const p = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      this.shownTotal.set(p >= 1 ? to : Math.round(from + (to - from) * eased));
      if (p < 1) { this.frame = requestAnimationFrame(step); }
    };
    this.frame = requestAnimationFrame(step);
  }
}
