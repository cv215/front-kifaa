import { Component, DestroyRef, computed, inject, signal, viewChild } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { I18nService } from '../../core/i18n.service';
import { errorMessage, newIdempotencyKey } from '../../core/api';
import { OperationWatcher } from '../../core/operation-watcher.service';
import { Balances, Page, PaymentView } from '../../core/models';
import { DateTimePipe, FcfaPipe, TranslatePipe } from '../../shared/pipes';
import { IconComponent } from '../../shared/icon';
import { MethodSelectComponent, PayLogoComponent } from '../../shared/pay-method';
import { OpTrackerComponent } from '../../shared/op-tracker';
import { CardFormComponent } from '../../shared/card-form';

/** Montants proposés en un clic (raccourcis de saisie, sans effet sur les règles). */
const QUICK = [1000, 2000, 5000, 10000, 25000, 50000];
/** Doit rester aligné sur PaymentService.MIN_DEPOSIT (le serveur fait foi). */
const MIN_DEPOSIT = 1000;
const PHONE_METHODS = ['MTN_MOMO', 'ORANGE_MONEY'];
/** Moyens proposés au dépôt, dans cet ordre. Ceux qu'aucun prestataire ne couvre encore sont grisés (« Bientôt disponible »). */
const SHOWN = ['MTN_MOMO', 'ORANGE_MONEY', 'CARD'];
/** Suivi automatique : relecture du statut toutes les 4 s tant que le dépôt n'est pas terminé. */
const POLL_MS = 4000;

/** Dépôt : alimenter son solde KIFAA via un prestataire de paiement. */
@Component({
  selector: 'kf-deposit',
  imports: [FormsModule, RouterLink, TranslatePipe, FcfaPipe, DateTimePipe, IconComponent, PayLogoComponent, MethodSelectComponent,
    OpTrackerComponent, CardFormComponent],
  template: `
    @if (error()) { <div class="alert alert-danger" role="alert">{{ error() }}</div> }

    <section class="hero">
      <div class="hero-main">
        <span class="hero-lbl"><kf-icon name="wallet" [size]="16" />{{ 'wallet.available' | t }}</span>
        <strong class="hero-val">{{ (bal()?.available ?? 0) | fcfa }}</strong>
        <span class="hero-sub">{{ 'deposit.heroSub' | t }}</span>
      </div>
      <div class="hero-side">
        <div class="mini"><span>{{ 'deposit.pending' | t }}</span><strong>{{ pendingTotal() | fcfa }}</strong></div>
        <div class="mini"><span>{{ 'deposit.confirmedCount' | t }}</span><strong>{{ confirmedCount() }}</strong></div>
      </div>
    </section>

    <div class="cols">
      <section class="panel">
        <header class="panel-head"><div><h3>{{ 'deposit.title' | t }}</h3><p>{{ 'deposit.sub' | t }}</p></div>
          <span class="head-ico"><kf-icon name="arrowDownLeft" [size]="20" /></span></header>

        @if (tracked(); as p) {
          <kf-op-tracker kind="deposit" [status]="p.status" [amount]="p.amount" [method]="p.method" [reference]="p.reference"
                         [createdAt]="p.createdAt" [phone]="isPhone(p.method)" (closed)="reset()" />
          @if (p.ussdCode && p.status === 'PENDING') {
            <div class="confirm" role="status">
              <p class="c-main"><kf-icon name="smartphone" [size]="18" /><span>{{ 'payment.confirmOnPhone' | t }}</span></p>
              <p class="c-alt">{{ 'payment.noPrompt' | t }}</p>
              <a class="ussd" [href]="ussdLink(p.ussdCode)" [attr.aria-label]="'payment.dial' | t: { code: p.ussdCode }">{{ p.ussdCode }}</a>
              <p class="c-alt">{{ 'payment.noPromptThen' | t }}</p>
            </div>
          } @else if (p.instructions && p.status === 'PENDING') { <p class="instr"><kf-icon name="smartphone" [size]="16" />{{ p.instructions }}</p> }
          @if (p.checkoutUrl && p.status === 'PENDING') {
            <a class="btn btn-primary checkout" [href]="p.checkoutUrl" target="_blank" rel="noopener noreferrer">{{ 'payment.openCheckout' | t }}</a>
            <p class="small muted center">{{ 'payment.checkoutHint' | t }}</p>
          }
          @if (p.status === 'FAILED') {
            <div class="alert alert-danger" role="alert">{{ 'payment.failedReason' | t: { reason: p.failureReason || ('payment.noReason' | t) } }}</div>
          }
          <div class="d-flex flex-wrap align-items-center gap-2 center after">
            <button type="button" class="btn btn-primary" (click)="reset()"><kf-icon name="plus" [size]="15" />{{ 'deposit.another' | t }}</button>
            <a routerLink="/app/wallet" class="btn btn-outline-primary">{{ 'nav.wallet' | t }}</a>
          </div>
        } @else {
          <form (ngSubmit)="deposit()" novalidate>
            <label class="step" for="dm"><span>1</span>{{ 'payment.method' | t }}</label>
            <kf-method-select inputId="dm" [methods]="shown" [unavailable]="unavailable()" [previewable]="['CARD']" [value]="method" (valueChange)="pickMethod($event)" />
            @if (loadedMethods() && unavailable().length === shown.length) { <span class="field-error">{{ 'errors.PAYMENT_METHOD_NOT_AVAILABLE' | t }}</span> }

            @if (needsPhone()) {
              <label class="step" for="dn"><span>2</span>{{ 'deposit.payNumber' | t }}</label>
              <div class="phone"><kf-icon name="smartphone" [size]="18" />
                <input id="dn" name="dn" type="tel" inputmode="tel" autocomplete="tel" [(ngModel)]="payerPhone" placeholder="+2376XXXXXXXX"
                       aria-describedby="dn-hint"></div>
              @if (wrongOperator()) { <span class="field-error" role="alert">{{ 'payment.wrongOperator' | t }}</span> }
              <span id="dn-hint" class="small muted hint-t">{{ 'payment.payerPhoneHint' | t }}</span>
            } @else if (method === 'CARD') {
              <p class="step"><span>2</span>{{ 'card.title' | t }}</p>
              @if (unavailable().includes('CARD')) {
                <p class="card-soon" role="status"><kf-icon name="clock" [size]="16" />{{ 'card.soonNote' | t }}</p>
              }
              <kf-card-form mode="charge" uid="dc" />
              <p class="card-safe"><kf-icon name="lock" [size]="14" />{{ 'card.cvvNeverStored' | t }}</p>
            }

            <label class="step" for="da"><span>{{ needsPhone() || method === 'CARD' ? 3 : 2 }}</span>{{ 'wallet.amountToCredit' | t }}</label>
            <div class="amount-input"><input id="da" name="da" type="number" inputmode="numeric" [min]="minAmount" step="100" [(ngModel)]="amount"
                   (change)="quote()" placeholder="0" aria-describedby="da-hint"><span>FCFA</span></div>
            <span id="da-hint" class="small muted hint-t">{{ 'deposit.minHint' | t: { min: (minAmount | fcfa) } }}</span>
            <div class="chips">
              @for (q of quick; track q) { <button type="button" class="chip" [class.on]="amount === q" (click)="setAmount(q)">{{ q | fcfa }}</button> }
            </div>

            @if (fee(); as f) {
              <div class="receipt">
                <div class="r-head"><kf-pay-logo [method]="method" [size]="28" /><span>{{ 'wallet.paidWith' | t }} <strong>{{ 'payment.methods.' + method | t }}</strong></span></div>
                <div class="summary">
                  <div><span>{{ 'wallet.credited' | t }}</span><span>{{ f.amount | fcfa }}</span></div>
                  <div><span>{{ 'wallet.fee' | t }}</span>@if (f.fee) { <span>{{ f.fee | fcfa }}</span> } @else { <span style="color: var(--brand); font-weight: 600">{{ 'deposit.feeOffered' | t }}</span> }</div>
                  <div class="total"><span>{{ 'wallet.toPay' | t }}</span><span>{{ f.total | fcfa }}</span></div>
                </div>
                @if (!f.fee) { <p class="hint" style="margin:.6rem 0 0; font-size:.8rem; color: var(--ink-500)">{{ 'deposit.netNote' | t }}</p> }
              </div>
            }
            @if (feeError()) { <div class="alert alert-warning" style="margin-top:.8rem">{{ feeError() }}</div> }

            <button type="submit" class="validate" [disabled]="!canSubmit() || busy()" [attr.aria-busy]="busy()">
              @if (busy()) { <span class="spin" aria-hidden="true"></span>{{ 'deposit.validating' | t }} }
              @else { <kf-icon name="check" [size]="18" />{{ 'deposit.validate' | t }}@if (fee(); as f) { <span class="v-amt">{{ f.total | fcfa }}</span> } }
            </button>
            <p class="secure"><kf-icon name="shield" [size]="14" />{{ 'payment.noScreenshot' | t }}</p>
          </form>
        }
      </section>

      <aside class="side">
        <section class="panel">
          <header class="panel-head"><div><h3>{{ 'deposit.howTitle' | t }}</h3></div></header>
          <ol class="how">
            <li><span class="how-ico"><kf-icon name="wallet" [size]="18" /></span><span><strong>{{ 'deposit.how1' | t }}</strong><small>{{ 'deposit.how1Sub' | t }}</small></span></li>
            <li><span class="how-ico"><kf-icon name="smartphone" [size]="18" /></span><span><strong>{{ 'deposit.how2' | t }}</strong><small>{{ 'deposit.how2Sub' | t }}</small></span></li>
            <li><span class="how-ico"><kf-icon name="check" [size]="18" /></span><span><strong>{{ 'deposit.how3' | t }}</strong><small>{{ 'deposit.how3Sub' | t }}</small></span></li>
          </ol>
          <p class="trust"><kf-icon name="shield" [size]="14" />{{ 'payment.noScreenshot' | t }}</p>
        </section>
      </aside>
    </div>

    <section class="panel">
      <header class="panel-head"><div><h3>{{ 'wallet.deposits' | t }}</h3><p>{{ 'deposit.historySub' | t }}</p></div></header>
      @if (deposits().length === 0) {
        <div class="empty-state"><kf-icon name="arrowDownLeft" [size]="22" /><span>{{ 'shell.noDeposit' | t }}</span></div>
      } @else {
        <div class="table-wrap">
          <table class="adm-table">
            <thead><tr><th>{{ 'payment.method' | t }}</th><th>{{ 'common.date' | t }}</th><th>{{ 'payout.colStatus' | t }}</th>
              <th class="num">{{ 'wallet.credited' | t }}</th></tr></thead>
            <tbody>
              @for (p of deposits(); track p.reference) {
                <tr>
                  <td><div class="op"><kf-pay-logo [method]="p.method" [size]="32" />
                    <span><strong>{{ 'payment.methods.' + p.method | t }}</strong><small class="sub mono">{{ p.reference }}</small></span></div></td>
                  <td class="muted nowrap">{{ p.createdAt | dt }}</td>
                  <td><span class="pill" [attr.data-tone]="tone(p.status)">{{ 'payment.status.' + p.status | t }}</span>
                    @if (p.status === 'FAILED' && p.failureReason) { <span class="small muted fail-reason" style="display:block">{{ p.failureReason }}</span> }
                    @if (p.status === 'PENDING' || p.status === 'UNKNOWN') {
                      <button type="button" class="follow" (click)="follow(p)"><kf-icon name="target" [size]="13" />{{ 'track.follow' | t }}</button> }</td>
                  <td class="num nowrap amt">+{{ p.amount | fcfa }}@if (p.fee) { <small class="sub">{{ 'wallet.fee' | t }} {{ p.fee | fcfa }}</small> }</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }
    </section>
  `,
  styles: `
    :host { display: block; }
    .hero { display: grid; grid-template-columns: minmax(0, 1.3fr) minmax(0, 1fr); gap: 1.2rem; align-items: center;
      padding: 1.3rem 1.4rem; margin-bottom: 1.2rem; border-radius: 18px; color: #fff; overflow: hidden;
      background: radial-gradient(90% 140% at 100% 0%, rgba(125, 147, 189, .3), transparent 55%), linear-gradient(135deg, #102a56, #0b1f42 60%, #07152e); }
    .hero-main { display: flex; flex-direction: column; gap: .25rem; min-width: 0; }
    .hero-lbl { display: inline-flex; align-items: center; gap: .4rem; font-size: .82rem; font-weight: 600; color: #a9b8d6; }
    .hero-val { font-family: var(--font-display); font-size: 2rem; font-weight: 800; letter-spacing: -.02em; font-variant-numeric: tabular-nums; }
    .hero-sub { font-size: .78rem; color: #a9b8d6; }
    .hero-side { display: flex; gap: .7rem; flex-wrap: wrap; }
    .mini { display: flex; flex-direction: column; gap: .15rem; padding: .65rem .85rem; border-radius: 12px; background: rgba(255, 255, 255, .07);
      border: 1px solid rgba(255, 255, 255, .12); min-width: 130px; }
    .mini span { font-size: .72rem; color: #a9b8d6; }
    .mini strong { font-family: var(--font-display); font-size: 1.05rem; }
    .cols { display: grid; grid-template-columns: minmax(0, 1.35fr) minmax(0, 1fr); gap: 1.2rem; align-items: start; }
    .cols .panel { margin-bottom: 1.2rem; }
    .side { min-width: 0; }
    .panel-head > div { flex: 1; min-width: 0; }
    .head-ico { width: 40px; height: 40px; border-radius: 12px; display: grid; place-items: center; background: var(--brand-50); color: var(--brand); }
    .step { display: flex; align-items: center; gap: .5rem; margin: 1rem 0 .55rem; font-size: .8rem; font-weight: 700; color: var(--ink-700);
      text-transform: uppercase; letter-spacing: .05em; }
    .step:first-of-type { margin-top: .3rem; }
    .step span { width: 22px; height: 22px; border-radius: 50%; display: grid; place-items: center; font-size: .72rem; background: var(--brand); color: #fff; }
    .phone { position: relative; }
    .phone kf-icon { position: absolute; left: .9rem; top: 50%; translate: 0 -50%; color: var(--ink-600); pointer-events: none; }
    .phone input { padding-left: 2.6rem; margin: 0; font-variant-numeric: tabular-nums; font-size: 1.05rem; font-weight: 600; letter-spacing: .02em; }
    .hint-t { display: block; margin-top: .35rem; }
    .card-soon { display: flex; gap: .5rem; align-items: flex-start; margin: 0 0 .9rem; padding: .65rem .85rem; border-radius: 12px;
      background: var(--amber-50); color: var(--amber-700); font-size: .84rem; line-height: 1.45; }
    .card-soon kf-icon { flex: none; margin-top: .1rem; }
    .card-safe { display: flex; gap: .4rem; align-items: center; margin: .6rem 0 0; font-size: .76rem; color: var(--ink-600); }
    .card-safe kf-icon { color: var(--brand); flex: none; }
    .validate { width: 100%; margin-top: 1.1rem; min-height: 54px; display: flex; align-items: center; justify-content: center; gap: .55rem;
      border: 0; border-radius: 14px; font: inherit; font-size: 1rem; font-weight: 700; color: #fff; cursor: pointer;
      background: linear-gradient(135deg, var(--brand), color-mix(in srgb, var(--brand) 70%, #212529));
      box-shadow: 0 14px 28px -16px var(--brand); transition: transform .15s, box-shadow .15s, filter .15s; }
    .validate:hover:not(:disabled) { transform: translateY(-1px); box-shadow: 0 18px 32px -16px var(--brand); filter: brightness(1.05); }
    .validate:focus-visible { outline: 3px solid color-mix(in srgb, var(--brand) 40%, transparent); outline-offset: 3px; }
    .validate:disabled { cursor: not-allowed; background: var(--line); color: var(--ink-600); box-shadow: none; }
    .validate[aria-busy="true"] { background: var(--brand); color: #fff; opacity: .85; cursor: progress; }
    .v-amt { padding: .15rem .55rem; border-radius: 999px; background: rgba(255, 255, 255, .18); font-variant-numeric: tabular-nums; }
    .validate:disabled .v-amt { background: rgba(0, 0, 0, .06); }
    .spin { width: 18px; height: 18px; border-radius: 50%; border: 2.5px solid rgba(255, 255, 255, .35); border-top-color: #fff; animation: spin .8s linear infinite; }
    @keyframes spin { to { rotate: 360deg; } }
    .amount-input { position: relative; }
    .amount-input input { padding-right: 4rem; font-family: var(--font-display); font-weight: 800; font-size: 1.4rem; height: 56px;
      -moz-appearance: textfield; appearance: textfield; }
    .amount-input input::-webkit-outer-spin-button, .amount-input input::-webkit-inner-spin-button { -webkit-appearance: none; margin: 0; }
    .amount-input span { position: absolute; right: .9rem; top: 50%; translate: 0 -50%; font-size: .8rem; font-weight: 700; color: var(--ink-600); }
    .chips { display: flex; flex-wrap: wrap; gap: .4rem; margin-top: .55rem; }
    .chip { padding: .38rem .75rem; border-radius: 999px; border: 1px solid var(--line); background: var(--bg); color: var(--ink-700);
      font: inherit; font-size: .8rem; font-weight: 600; cursor: pointer; }
    .chip:hover { border-color: var(--brand); color: var(--brand); }
    .chip.on { background: var(--brand); border-color: var(--brand); color: #fff; }
    .receipt { margin-top: 1rem; padding: .9rem 1rem; border-radius: 14px; background: var(--bg); border: 1px dashed var(--line); }
    .r-head { display: flex; align-items: center; gap: .6rem; padding-bottom: .55rem; margin-bottom: .3rem; border-bottom: 1px solid var(--line); font-size: .86rem; color: var(--ink-700); }
    .full { width: 100%; margin-top: 1rem; }
    .secure { display: flex; align-items: center; justify-content: center; gap: .4rem; margin: .7rem 0 0; font-size: .76rem; color: var(--ink-600); text-align: center; }
    .secure kf-icon { color: var(--brand); flex: none; }
    .checkout { display: flex; width: 100%; justify-content: center; margin: .9rem 0 .3rem; }
    .instr { display: flex; gap: .5rem; align-items: flex-start; margin: .9rem 0 0; padding: .7rem .9rem; border-radius: 12px;
      background: var(--amber-50); color: var(--amber-700); font-size: .86rem; }
    .confirm { margin: .9rem 0 0; padding: .9rem 1rem; border-radius: 14px; background: var(--amber-50); color: var(--amber-700); text-align: center; }
    .confirm p { margin: 0; }
    .c-main { display: flex; gap: .5rem; align-items: flex-start; text-align: left; font-weight: 700; font-size: .92rem; }
    .c-main kf-icon { flex: none; margin-top: .1rem; }
    .c-alt { font-size: .84rem; line-height: 1.45; }
    .c-main + .c-alt { margin-top: .7rem; }
    .ussd { display: inline-block; margin: .5rem 0; padding: .5rem 1.2rem; border-radius: 12px; background: var(--surface, #fff); color: var(--ink-900);
      border: 1px solid currentColor; font-family: var(--font-display); font-size: 1.35rem; font-weight: 800; letter-spacing: .04em; text-decoration: none; }
    .ussd:focus-visible { outline: 3px solid var(--brand); outline-offset: 2px; }
    .after { margin-top: 1rem; }
    .follow { display: inline-flex; align-items: center; gap: .25rem; margin-left: .4rem; padding: .2rem .55rem; border-radius: 999px;
      border: 1px solid color-mix(in srgb, var(--brand) 40%, var(--line)); background: var(--brand-50); color: var(--brand);
      font: inherit; font-size: .72rem; font-weight: 700; cursor: pointer; }
    .follow:hover { background: var(--brand); color: #fff; }
    .done { text-align: center; padding: 1rem .5rem .5rem; }
    .done-ico { width: 56px; height: 56px; border-radius: 50%; display: inline-grid; place-items: center; background: var(--amber-50); color: var(--amber-700); }
    .done h4 { margin: .8rem 0 .3rem; font-size: 1.1rem; }
    .done p { margin: 0 auto; max-width: 420px; color: var(--ink-600); font-size: .9rem; }
    .done-card { display: flex; align-items: center; gap: .75rem; text-align: left; margin: 1.1rem auto; max-width: 420px; padding: .8rem 1rem;
      border-radius: 14px; border: 1px solid var(--line); background: var(--bg); }
    .done-card > span:nth-child(2) { display: flex; flex-direction: column; flex: 1; min-width: 0; }
    .done-card strong { font-family: var(--font-display); color: var(--brand); }
    .done-card small { font-size: .74rem; color: var(--ink-600); }
    .center { justify-content: center; }
    .how { list-style: none; margin: 0; padding: 0; display: grid; gap: .9rem; }
    .how li { display: flex; gap: .75rem; align-items: flex-start; }
    .how li > span:last-child { display: flex; flex-direction: column; }
    .how strong { font-size: .9rem; color: var(--ink-900); }
    .how small { font-size: .8rem; color: var(--ink-600); line-height: 1.45; }
    .how-ico { width: 36px; height: 36px; border-radius: 11px; display: grid; place-items: center; flex: none; background: var(--brand-50); color: var(--brand); }
    .trust { display: flex; gap: .45rem; align-items: flex-start; margin: 1.1rem 0 0; padding-top: .9rem; border-top: 1px solid var(--line); font-size: .78rem; color: var(--ink-600); }
    .trust kf-icon { color: var(--brand); flex: none; margin-top: .1rem; }
    .op { display: flex; align-items: center; gap: .7rem; }
    .op strong { display: block; font-weight: 600; color: var(--ink-900); }
    .sub { display: block; font-size: .74rem; color: var(--ink-600); font-weight: 500; }
    .amt { font-family: var(--font-display); font-weight: 700; color: var(--brand); }
    @media (max-width: 900px) { .cols { grid-template-columns: minmax(0, 1fr); } }
    @media (max-width: 600px) {
      .hero { grid-template-columns: minmax(0, 1fr); } .mini { flex: 1; min-width: 0; } .head-ico { display: none; }
      .adm-table thead { display: none; }
      .adm-table tr { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: .35rem .6rem; padding: .75rem 0; border-bottom: 1px solid var(--line); }
      .adm-table td { padding: 0 !important; border: 0 !important; }
      .adm-table td:nth-child(1) { grid-column: 1; grid-row: 1; }
      .adm-table td:nth-child(2) { grid-column: 1; grid-row: 2; font-size: .78rem; padding-left: 2.6rem !important; white-space: normal; min-width: 0; }
      .adm-table td:nth-child(3) { grid-column: 2; grid-row: 2; justify-self: end; }
      .adm-table td:nth-child(4) { grid-column: 2; grid-row: 1; text-align: right; }
      .adm-table td:nth-child(5) { grid-column: 1 / -1; text-align: right; }
      .table-wrap { overflow: visible; }
    }
  `
})
export class DepositPage {
  private http = inject(HttpClient);
  private i18n = inject(I18nService);
  readonly shown = SHOWN;
  readonly bal = signal<Balances | null>(null);
  /** Moyens réellement ouverts côté serveur (un prestataire est configuré). */
  readonly methods = signal<string[]>([]);
  readonly loadedMethods = signal(false);
  readonly unavailable = computed(() => this.loadedMethods() ? SHOWN.filter(m => !this.methods().includes(m)) : []);
  readonly deposits = signal<PaymentView[]>([]);
  readonly fee = signal<{ amount: number; fee: number; total: number } | null>(null);
  readonly feeError = signal<string | null>(null);
  readonly busy = signal(false);
  /** Dépôt suivi en direct (celui qui vient d'être lancé, ou un dépôt en attente choisi dans l'historique). */
  readonly tracked = signal<PaymentView | null>(null);
  readonly error = signal<string | null>(null);
  readonly pendingTotal = computed(() => this.deposits().filter(d => d.status === 'PENDING').reduce((s, d) => s + d.amount, 0));
  readonly confirmedCount = computed(() => this.deposits().filter(d => d.status === 'CONFIRMED').length);
  readonly quick = QUICK;
  private readonly cardForm = viewChild(CardFormComponent);
  readonly minAmount = MIN_DEPOSIT;
  method = '';
  payerPhone = '';
  amount: number | null = null;
  private idemKey = newIdempotencyKey();
  private poll: ReturnType<typeof setInterval> | null = null;
  private ops = inject(OperationWatcher);

  constructor() {
    this.http.get<{ methods: string[]; sandbox: boolean }>(`${environment.apiBase}/payments/methods`).subscribe({
      next: m => {
        this.methods.set(m.methods);
        this.method = SHOWN.find(x => m.methods.includes(x)) ?? '';
        this.quote();
        this.loadedMethods.set(true);
      },
      error: () => this.loadedMethods.set(true)
    });
    this.load();
    inject(DestroyRef).onDestroy(() => {
      this.stopPoll();
      // Dépôt encore en cours : son résultat sera annoncé même après avoir quitté cette page.
      const t = this.tracked();
      if (t && t.status === 'PENDING') { this.ops.watch('deposit', t.reference, t.amount); }
    });
  }

  needsPhone(): boolean { return PHONE_METHODS.includes(this.method); }
  /** Le lien ouvre le clavier d'appel avec le code déjà saisi (sans effet sur ordinateur). */
  ussdLink(code: string): string { return 'tel:' + encodeURIComponent(code); }
  /** Numéro manifestement de l'autre opérateur (67… = MTN, 69… = Orange) : la demande n'arriverait jamais. */
  wrongOperator(): boolean {
    const n = this.payerPhone.replace(/\D/g, '').replace(/^(00)?237/, '');
    return (this.method === 'MTN_MOMO' && n.startsWith('69')) || (this.method === 'ORANGE_MONEY' && n.startsWith('67'));
  }
  isPhone(m: string): boolean { return PHONE_METHODS.includes(m); }
  isOff(m: string): boolean { return this.unavailable().includes(m); }

  tone(status: string): string {
    return status === 'CONFIRMED' || status === 'SUCCEEDED' ? 'green' : status === 'PENDING' ? 'amber' : status === 'FAILED' || status === 'UNKNOWN' ? 'red' : 'gray';
  }

  load(): void {
    this.http.get<Balances>(`${environment.apiBase}/wallet/balances`).subscribe({ next: b => this.bal.set(b), error: e => this.error.set(errorMessage(e, this.i18n)) });
    this.http.get<Page<PaymentView>>(`${environment.apiBase}/payments?size=50`).subscribe({
      next: p => {
        const list = p.content.filter(x => x.purpose === 'DEPOSIT');
        this.deposits.set(list);
        const t = this.tracked();
        if (t) {
          const fresh = list.find(x => x.reference === t.reference);
          if (fresh) {
            this.tracked.set({ ...fresh, instructions: fresh.instructions ?? t.instructions, ussdCode: fresh.status === 'PENDING' ? (t.ussdCode ?? fresh.ussdCode) : null, checkoutUrl: fresh.checkoutUrl ?? (fresh.status === 'PENDING' ? t.checkoutUrl : null) });
            if (fresh.status !== 'PENDING' && fresh.status !== 'UNKNOWN') { this.stopPoll(); }
          }
        }
      },
      error: () => {}
    });
  }

  pickMethod(m: string): void { this.method = m; this.quote(); }
  setAmount(q: number): void { this.amount = q; this.quote(); }

  /** Contrôle léger côté écran ; le serveur valide montant, numéro et moyen. Numéro vide = numéro du compte. */
  canSubmit(): boolean {
    const phone = this.payerPhone.replace(/[\s.-]/g, '');
    const phoneOk = !this.needsPhone() || phone === '' || /^\+?[0-9]{8,15}$/.test(phone);
    // Carte : toutes les informations doivent être valides. Elles restent dans le navigateur (jamais envoyées au serveur KIFAA).
    const cardOk = this.method !== 'CARD' || !!this.cardForm()?.valid();
    return !!this.method && !this.isOff(this.method) && !!this.fee() && phoneOk && cardOk;
  }

  quote(): void {
    this.fee.set(null);
    this.feeError.set(null);
    this.idemKey = newIdempotencyKey();
    if (!this.method || this.isOff(this.method) || !this.amount || this.amount <= 0) { return; }
    if (this.amount < MIN_DEPOSIT) {
      this.feeError.set(this.i18n.t('errors.DEPOSIT_BELOW_MINIMUM'));
      return;
    }
    this.http.get<{ amount: number; fee: number; total: number }>(
      `${environment.apiBase}/payments/deposit-fee?method=${this.method}&amount=${this.amount}`).subscribe({
      next: f => this.fee.set(f), error: e => this.feeError.set(errorMessage(e, this.i18n))
    });
  }

  deposit(): void {
    if (!this.canSubmit() || this.busy()) { return; }
    this.busy.set(true);
    this.error.set(null);
    this.http.post<PaymentView>(`${environment.apiBase}/payments/deposits`,
      { amount: this.amount, method: this.method, payerPhone: this.needsPhone() ? (this.payerPhone.trim() || null) : null },
      { headers: { 'Idempotency-Key': this.idemKey } }).subscribe({
      next: p => {
        this.busy.set(false);
        this.fee.set(null);
        this.idemKey = newIdempotencyKey();
        this.follow(p);
        this.load();
      },
      error: e => { this.busy.set(false); this.error.set(errorMessage(e, this.i18n)); }
    });
  }

  /** Affiche le suivi d'un dépôt et relit son statut jusqu'à ce qu'il soit terminé. */
  follow(p: PaymentView): void {
    this.tracked.set(p);
    this.ops.forget(p.reference); // suivi affiché sur cette page
    this.stopPoll();
    if (p.status === 'PENDING' || p.status === 'UNKNOWN') { this.poll = setInterval(() => { if (!document.hidden) { this.load(); } }, POLL_MS); }
    setTimeout(() => document.querySelector('kf-op-tracker')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80);
  }

  reset(): void {
    this.stopPoll();
    this.tracked.set(null);
    this.amount = null;
  }

  private stopPoll(): void {
    if (this.poll) { clearInterval(this.poll); this.poll = null; }
  }
}
