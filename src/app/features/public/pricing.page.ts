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
import { FeesArt } from '../../shared/kf-art';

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
  imports: [ReactiveFormsModule, RouterLink, TranslatePipe, FcfaPipe, FeesArt],
  template: `
    <!-- En-tête -->
    <section class="pr-hero text-white">
      <div class="container-xl position-relative">
        <div class="row align-items-center g-5 py-5 my-lg-3">
          <div class="col-lg-6">
            <span class="badge rounded-pill gold-badge mb-3"><i class="bi bi-tag-fill" aria-hidden="true"></i>{{ 'site.mk.pPill' | t }}</span>
            <h1 class="hero-title fw-bold mb-3">{{ 'site.mk.pA' | t }} <span class="text-gold">{{ 'site.mk.pB' | t }}</span></h1>
            <p class="lead hero-lead mb-4">{{ 'site.mk.pLead' | t }}</p>
            <div class="d-flex flex-wrap gap-3 mb-4">
              <button type="button" class="btn btn-warning btn-lg px-4 fw-semibold" (click)="toSimulator()"><i class="bi bi-calculator-fill" aria-hidden="true"></i>{{ 'pricing.compute' | t }}</button>
              <a routerLink="/register" class="btn btn-outline-light btn-lg px-4">{{ 'home.ctaRegister' | t }} <i class="bi bi-arrow-right" aria-hidden="true"></i></a>
            </div>
            <ul class="list-unstyled d-flex flex-wrap gap-2 mb-0 hero-chips">
              <li><i class="bi bi-eye-fill" aria-hidden="true"></i>{{ 'site.mk.pChip1' | t }}</li>
              <li><i class="bi bi-phone-fill" aria-hidden="true"></i>{{ 'site.mk.pChip2' | t }}</li>
              <li><i class="bi bi-piggy-bank-fill" aria-hidden="true"></i>{{ 'site.pricing.chipDeposit' | t }}</li>
            </ul>
          </div>
          <div class="col-lg-6">
            <div class="art-frame"><kf-fees-art /></div>
          </div>
        </div>
      </div>
    </section>

    <!-- Simulateur -->
    <section class="py-5 bg-body-tertiary" id="simulateur">
      <div class="container-xl py-lg-4">
        <header class="text-center mx-auto mb-5 sec-head">
          <span class="badge rounded-pill bg-primary-subtle text-primary-emphasis sec-badge"><i class="bi bi-calculator-fill" aria-hidden="true"></i>{{ 'pricing.simulator' | t }}</span>
          <h2 class="display-6 fw-bold mt-3 mb-2">{{ 'site.pricing.simTitle' | t }}</h2>
          <p class="lead text-body-secondary mb-0">{{ 'site.pricing.simSub' | t }}</p>
        </header>

        <div class="card sim-card">
          <div class="row g-0">
            <div class="col-lg-7">
              <form [formGroup]="form" (ngSubmit)="simulate()" class="p-4 p-xl-5">
                <label for="cat" class="form-label fw-semibold"><i class="bi bi-ui-checks-grid me-1" aria-hidden="true"></i>{{ 'pricing.operation' | t }}</label>
                <select id="cat" class="form-select form-select-lg mb-4" formControlName="category">
                  @for (r of activeRules(); track r.category) {
                    <option [value]="r.category">{{ i18n.lang() === 'fr' ? r.labelFr : r.labelEn }} — {{ r.ratePercent }} %</option>
                  }
                </select>

                <label for="amt" class="form-label fw-semibold"><i class="bi bi-cash-stack me-1" aria-hidden="true"></i>{{ 'common.amount' | t }}</label>
                <div class="input-group input-group-lg mb-3">
                  <input id="amt" type="number" min="1" class="form-control amt-input" formControlName="amount" inputmode="numeric">
                  <span class="input-group-text fw-bold">FCFA</span>
                </div>
                <input type="range" class="form-range mb-4" min="1000" max="1000000" step="1000" [value]="amountValue()"
                       (input)="setAmount(+$any($event.target).value)" [attr.aria-label]="'common.amount' | t">

                <p class="small fw-semibold text-body-secondary mb-2">{{ 'site.pricing.quick' | t }}</p>
                <div class="d-flex flex-wrap gap-2 mb-4">
                  @for (q of quick; track q) {
                    <button type="button" class="btn quick-btn" [class.active]="form.controls.amount.value === q" (click)="setAmount(q)">{{ q | fcfa }}</button>
                  }
                </div>

                <button class="btn btn-primary btn-lg w-100" type="submit" [disabled]="form.invalid || activeRules().length === 0">
                  @if (busy()) { <span class="spinner-border spinner-border-sm" aria-hidden="true"></span> } @else { <i class="bi bi-calculator-fill" aria-hidden="true"></i> }
                  {{ 'pricing.compute' | t }}
                </button>
                @if (error()) {
                  <div class="alert alert-danger d-flex align-items-start gap-2 mt-3 mb-0" role="alert"><i class="bi bi-exclamation-triangle-fill" aria-hidden="true"></i><span>{{ error() }}</span></div>
                }
              </form>
            </div>

            <div class="col-lg-5">
              <aside class="result h-100 p-4 p-xl-5" aria-live="polite" [class.busy]="busy()">
                <span class="r-label"><i class="bi bi-receipt" aria-hidden="true"></i>{{ 'pricing.payerTotal' | t }}</span>
                <p class="r-big">{{ result() ? (shownTotal() | fcfa) : '—' }}</p>
                @if (result(); as r) {
                  <div class="progress-stacked r-bar mb-3" role="img" [attr.aria-label]="'site.pricing.breakdown' | t">
                    <div class="progress" [style.width.%]="share(r.amount, r.amount + r.payerFee)"><div class="progress-bar seg-amount"></div></div>
                    <div class="progress" [style.width.%]="share(r.payerFee, r.amount + r.payerFee)"><div class="progress-bar seg-fee"></div></div>
                  </div>
                  <ul class="list-unstyled r-legend mb-4">
                    <li><i class="dot amount"></i>{{ 'common.amount' | t }}<b>{{ r.amount | fcfa }}</b></li>
                    <li><i class="dot fee"></i>{{ 'pricing.payerFee' | t }}<b>{{ r.payerFee | fcfa }}</b></li>
                  </ul>
                  <dl class="r-kv mb-4">
                    <div><dt>{{ 'pricing.commission' | t }} ({{ r.ratePercent }} %)</dt><dd>{{ r.commissionTotal | fcfa }}</dd></div>
                    <div><dt>{{ 'pricing.payeeFee' | t }}</dt><dd>{{ r.payeeFee | fcfa }}</dd></div>
                    <div class="strong"><dt>{{ 'pricing.payeeNet' | t }}</dt><dd>{{ r.payeeNet | fcfa }}</dd></div>
                  </dl>
                } @else {
                  <div class="r-empty mb-4"><i class="bi bi-graph-up-arrow" aria-hidden="true"></i></div>
                }
                <p class="r-note mb-0"><i class="bi bi-lock-fill" aria-hidden="true"></i>{{ 'site.pricing.totalNote' | t }}</p>
              </aside>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- Portefeuille -->
    <section class="py-5 bg-white" id="wallet-fees">
      <div class="container-xl py-lg-4">
        <header class="text-center mx-auto mb-5 sec-head">
          <span class="badge rounded-pill bg-primary-subtle text-primary-emphasis sec-badge"><i class="bi bi-wallet-fill" aria-hidden="true"></i>{{ 'site.pricing.walletTag' | t }}</span>
          <h2 class="display-6 fw-bold mt-3 mb-2">{{ 'site.pricing.walletTitle' | t }}</h2>
          <p class="lead text-body-secondary mb-0">{{ 'site.pricing.walletSub' | t }}</p>
        </header>
        @if (fin(); as f) {
          @if (f.active) {
            <div class="row g-4">
              <div class="col-md-6 col-lg-4">
                <article class="card op-card h-100">
                  <div class="card-body p-4 p-xl-5">
                    <div class="d-flex justify-content-between align-items-start mb-4">
                      <span class="op-ico"><i class="bi bi-box-arrow-in-down" aria-hidden="true"></i></span>
                      <span class="badge rounded-pill bg-success-subtle text-success-emphasis op-tag"><i class="bi bi-check-circle-fill" aria-hidden="true"></i>{{ 'site.pricing.free' | t }}</span>
                    </div>
                    <h3 class="h4 fw-bold mb-1">{{ 'site.pricing.depositTitle' | t }}</h3>
                    <p class="op-big mb-3">0<small>%</small></p>
                    <p class="text-body-secondary mb-0">{{ 'site.pricing.depositText' | t }}</p>
                  </div>
                </article>
              </div>
              <div class="col-md-6 col-lg-4">
                <article class="card op-card h-100">
                  <div class="card-body p-4 p-xl-5">
                    <div class="d-flex justify-content-between align-items-start mb-4">
                      <span class="op-ico"><i class="bi bi-box-arrow-up" aria-hidden="true"></i></span>
                    </div>
                    <h3 class="h4 fw-bold mb-1">{{ 'site.pricing.payoutTitle' | t }}</h3>
                    <p class="op-big mb-3">{{ num(f.withdrawalDeductionPercent) }}<small>%</small></p>
                    <p class="text-body-secondary mb-0">{{ 'site.pricing.payoutText' | t: { p: num(f.withdrawalDeductionPercent) } }}</p>
                  </div>
                </article>
              </div>
              <div class="col-md-12 col-lg-4">
                <article class="card op-card op-featured h-100">
                  <div class="card-body p-4 p-xl-5">
                    <div class="d-flex justify-content-between align-items-start mb-4">
                      <span class="op-ico"><i class="bi bi-arrow-left-right" aria-hidden="true"></i></span>
                    </div>
                    <h3 class="h4 fw-bold mb-3">{{ 'site.pricing.transferTitle' | t }}</h3>
                    <ul class="list-group list-group-flush op-rates mb-3">
                      <li class="list-group-item d-flex justify-content-between align-items-center"><span><i class="bi bi-person-fill" aria-hidden="true"></i>{{ 'site.pricing.forClient' | t }}</span><span class="badge rate">{{ num(f.transferRateClient) }} %</span></li>
                      <li class="list-group-item d-flex justify-content-between align-items-center"><span><i class="bi bi-shop" aria-hidden="true"></i>{{ 'site.pricing.forSupplier' | t }}</span><span class="badge rate">{{ num(f.transferRateSupplier) }} %</span></li>
                      <li class="list-group-item d-flex justify-content-between align-items-center"><span><i class="bi bi-building-fill" aria-hidden="true"></i>{{ 'site.pricing.forBusiness' | t }}</span>
                        <span class="badge rate">{{ f.businessTransferMode === 'RATE' ? num(f.transferRateBusiness) + ' %' : ('site.pricing.notOpen' | t) }}</span></li>
                    </ul>
                    <p class="text-body-secondary small mb-0">{{ 'site.pricing.transferText' | t }}</p>
                  </div>
                </article>
              </div>
            </div>
          } @else {
            <div class="alert pending d-flex align-items-start gap-3 mx-auto mb-0" role="status">
              <span class="pending-ico"><i class="bi bi-hourglass-split" aria-hidden="true"></i></span><span>{{ 'site.pricing.finPending' | t }}</span>
            </div>
          }
        }

        <!-- Questions -->
        <div class="card help-card mt-5">
          <div class="card-body p-4 p-lg-5 d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-4">
            <div class="d-flex align-items-center gap-3">
              <span class="help-ico"><i class="bi bi-question-circle-fill" aria-hidden="true"></i></span>
              <div><h3 class="h4 fw-bold mb-1 text-white">{{ 'faq.title' | t }}</h3><p class="mb-0 help-sub">{{ 'site.pricing.helpSub' | t }}</p></div>
            </div>
            <div class="d-flex flex-wrap gap-2">
              <a routerLink="/faq" class="btn btn-warning btn-lg fw-semibold px-4"><i class="bi bi-chat-square-text-fill" aria-hidden="true"></i>{{ 'nav.faq' | t }}</a>
              <a routerLink="/contact" class="btn btn-outline-light btn-lg px-4"><i class="bi bi-headset" aria-hidden="true"></i>{{ 'nav.contact' | t }}</a>
            </div>
          </div>
        </div>
      </div>
    </section>
  `,
  styles: `
    :host { display: block; }
    /* En-tête */
    .pr-hero { position: relative; overflow: hidden; isolation: isolate;
      background: radial-gradient(40% 60% at 78% 45%, rgba(36, 70, 127, .7), rgba(36, 70, 127, 0) 70%), linear-gradient(135deg, #0b1f42, #07152e); }
    .pr-hero::before { content: ""; position: absolute; inset: 0; z-index: -1; pointer-events: none;
      background-image: linear-gradient(rgba(255, 255, 255, .045) 1px, transparent 1px), linear-gradient(90deg, rgba(255, 255, 255, .045) 1px, transparent 1px);
      background-size: 48px 48px; -webkit-mask-image: radial-gradient(70% 80% at 30% 40%, #000, transparent); mask-image: radial-gradient(70% 80% at 30% 40%, #000, transparent); }
    .gold-badge { display: inline-flex; align-items: center; gap: .45rem; padding: .55rem 1rem; font-size: .9rem; font-weight: 600;
      color: #f1e0a8; background: rgba(212, 175, 55, .14); border: 1px solid rgba(212, 175, 55, .35); }
    .hero-title { font-family: var(--font-display); font-size: clamp(2.3rem, 4.6vw, 3.8rem); line-height: 1.07; letter-spacing: -.025em; color: #fff; }
    .text-gold { color: #e8cd78; }
    .hero-lead { max-width: 32em; color: rgba(255, 255, 255, .78); }
    .hero-chips li { display: inline-flex; align-items: center; gap: .45rem; padding: .5rem .9rem; border-radius: 999px; font-size: .9rem; font-weight: 600;
      background: rgba(255, 255, 255, .07); border: 1px solid rgba(255, 255, 255, .14); }
    .hero-chips li i { color: #e8cd78; }
    .art-frame { position: relative; max-width: 520px; margin: 0 auto; padding: 1.5rem; border-radius: 2rem;
      background: radial-gradient(circle at 50% 40%, #fff, #eef2f9); border: 1px solid rgba(255, 255, 255, .5);
      box-shadow: 0 0 0 10px rgba(255, 255, 255, .05), 0 40px 80px -30px rgba(0, 0, 0, .7); }

    /* En-têtes de section */
    .sec-head { max-width: 760px; }
    .sec-badge { display: inline-flex; align-items: center; gap: .4rem; padding: .55rem 1rem; font-size: .85rem; font-weight: 600; }
    .sec-head h2 { font-family: var(--font-display); letter-spacing: -.02em; }

    /* Cartes : bordure fine + ombres superposées */
    .sim-card, .op-card { border: 1px solid rgba(16, 42, 86, .1); border-radius: 1.5rem; overflow: hidden; background: #fff;
      box-shadow: 0 1px 2px rgba(16, 42, 86, .06), 0 8px 16px -8px rgba(16, 42, 86, .12), 0 30px 60px -30px rgba(16, 42, 86, .35); }

    /* Simulateur */
    .form-select-lg, .input-group-lg .form-control, .input-group-lg .input-group-text { border-radius: .8rem; }
    .amt-input { font-family: var(--font-display); font-weight: 800; font-size: 1.5rem; }
    .input-group-text { color: #102a56; background: #f3f6fb; }
    .form-range::-webkit-slider-runnable-track { height: .5rem; background: linear-gradient(90deg, #102a56, #d4af37); border-radius: 99px; }
    .form-range::-webkit-slider-thumb { width: 1.4rem; height: 1.4rem; margin-top: -.45rem; background: #fff; border: 4px solid #102a56;
      box-shadow: 0 4px 10px rgba(16, 42, 86, .35); }
    .form-range::-moz-range-track { height: .5rem; background: linear-gradient(90deg, #102a56, #d4af37); border-radius: 99px; }
    .form-range::-moz-range-thumb { width: 1.1rem; height: 1.1rem; background: #fff; border: 4px solid #102a56; }
    .quick-btn { border-radius: 999px; padding: .45rem 1rem; font-weight: 600; font-size: .9rem; color: #102a56; background: #fff;
      border: 1px solid #bcc8de; box-shadow: 0 2px 6px -3px rgba(16, 42, 86, .3); }
    .quick-btn:hover { background: #e2e8f3; color: #102a56; border-color: #bcc8de; }
    .quick-btn.active { color: #07152e; background: #d4af37; border-color: #d4af37; box-shadow: 0 6px 14px -6px rgba(212, 175, 55, .8); }

    .result { position: relative; display: flex; flex-direction: column; color: #fff; overflow: hidden;
      background: radial-gradient(70% 60% at 100% 0%, rgba(212, 175, 55, .16), rgba(212, 175, 55, 0) 60%), linear-gradient(160deg, #102a56, #07152e); transition: opacity .2s; }
    .result.busy { opacity: .75; }
    .r-label { display: inline-flex; align-items: center; gap: .45rem; font-size: .78rem; font-weight: 700; letter-spacing: .1em; text-transform: uppercase; color: #e8cd78; }
    .r-big { margin: .6rem 0 1.4rem; font-family: var(--font-display); font-weight: 900; font-size: clamp(2.2rem, 4vw, 3rem); line-height: 1; letter-spacing: -.02em; }
    .r-bar { height: 12px; background: rgba(255, 255, 255, .12); border-radius: 99px; }
    .r-bar .progress { height: 12px; background: transparent; }
    .seg-amount { background: #a9b8d6; }
    .seg-fee { background: #d4af37; }
    .r-legend li { display: flex; align-items: center; gap: .6rem; padding: .3rem 0; font-size: .92rem; color: rgba(255, 255, 255, .85); }
    .r-legend b { margin-left: auto; color: #fff; }
    .dot { width: 10px; height: 10px; border-radius: 50%; display: inline-block; }
    .dot.amount { background: #a9b8d6; } .dot.fee { background: #d4af37; }
    .r-kv { margin: 0; padding: 1rem 1.1rem; border-radius: 1rem; background: rgba(255, 255, 255, .06); border: 1px solid rgba(255, 255, 255, .12); }
    .r-kv > div { display: flex; justify-content: space-between; gap: 1rem; padding: .4rem 0; font-size: .9rem; }
    .r-kv > div + div { border-top: 1px dashed rgba(255, 255, 255, .15); }
    .r-kv dt { font-weight: 500; color: rgba(255, 255, 255, .75); }
    .r-kv dd { margin: 0; font-weight: 700; }
    .r-kv .strong dt, .r-kv .strong dd { color: #e8cd78; font-weight: 800; }
    .r-empty { flex: 1; display: grid; place-items: center; min-height: 140px; font-size: 4rem; color: rgba(255, 255, 255, .12); }
    .r-note { margin-top: auto; display: flex; gap: .5rem; align-items: flex-start; font-size: .8rem; color: rgba(255, 255, 255, .65); }

    /* Portefeuille */
    .op-card { transition: transform .25s, box-shadow .25s; border-top: 4px solid #102a56; }
    .op-card:hover { transform: translateY(-6px);
      box-shadow: 0 1px 2px rgba(16, 42, 86, .06), 0 14px 24px -10px rgba(16, 42, 86, .18), 0 40px 70px -30px rgba(16, 42, 86, .45); }
    .op-featured { border-top-color: #d4af37; }
    .op-ico { width: 60px; height: 60px; border-radius: 18px; display: grid; place-items: center; font-size: 1.6rem; color: #d4af37;
      background: linear-gradient(135deg, #24467f, #07152e); box-shadow: 0 12px 24px -14px rgba(16, 42, 86, .9); }
    .op-tag { display: inline-flex; align-items: center; gap: .3rem; padding: .45rem .75rem; }
    .op-big { font-family: var(--font-display); font-weight: 900; font-size: 3rem; line-height: 1; color: #102a56; }
    .op-big small { margin-left: .15rem; font-size: 1.4rem; color: #a8862a; }
    .op-rates .list-group-item { padding: .7rem 0; background: transparent; }
    .op-rates .list-group-item span:first-child { display: inline-flex; align-items: center; gap: .5rem; font-weight: 500; }
    .op-rates .list-group-item i { color: #a8862a; }
    .rate { padding: .45rem .7rem; font-size: .85rem; color: #102a56; background: #e2e8f3; border: 1px solid #bcc8de; }
    .pending { max-width: 820px; padding: 1.2rem 1.4rem; border-radius: 1.25rem; color: #102a56; background: #fff; border: 1px solid #bcc8de;
      box-shadow: 0 18px 40px -26px rgba(16, 42, 86, .5); }
    .pending-ico { width: 42px; height: 42px; flex: none; border-radius: 12px; display: grid; place-items: center; font-size: 1.2rem; color: #07152e; background: #f1e0a8; }

    /* Questions */
    .help-card { border: 0; border-radius: 1.5rem; overflow: hidden;
      background: radial-gradient(60% 120% at 100% 0%, rgba(212, 175, 55, .14), rgba(212, 175, 55, 0) 60%), linear-gradient(135deg, #102a56, #07152e);
      box-shadow: 0 30px 60px -30px rgba(7, 21, 46, .8); }
    .help-ico { width: 56px; height: 56px; flex: none; border-radius: 16px; display: grid; place-items: center; font-size: 1.6rem; color: #07152e; background: #d4af37; }
    .help-sub { color: rgba(255, 255, 255, .75); }

    @media (prefers-reduced-motion: reduce) { .op-card, .result { transition: none; } }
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

  /** Part (en %) d'un montant dans le total, pour la barre de répartition. */
  share(part: number, total: number): number { return total > 0 ? Math.max(0, Math.min(100, part / total * 100)) : 0; }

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
