import { Component, DestroyRef, computed, inject, signal, viewChild } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { environment } from '../../../environments/environment';
import { I18nService } from '../../core/i18n.service';
import { errorMessage, newIdempotencyKey } from '../../core/api';
import { OperationWatcher } from '../../core/operation-watcher.service';
import { Balances, Page } from '../../core/models';
import { DateTimePipe, FcfaPipe, TranslatePipe } from '../../shared/pipes';
import { IconComponent } from '../../shared/icon';
import { RevealToggleComponent } from '../../shared/reveal-toggle';
import { MethodSelectComponent, PayLogoComponent } from '../../shared/pay-method';
import { OpTrackerComponent } from '../../shared/op-tracker';
import { CardFormComponent } from '../../shared/card-form';
import { ConfirmDialogComponent } from '../../shared/confirm-dialog';

interface Destination { id: number; method: string; holderName: string; accountMasked: string; verified: boolean; primary: boolean; createdAt: string; }
interface PayoutView { reference: string; amount: number; fee: number; realAmount: number | null; debited: number | null; status: string; destinationId: number; createdAt: string; failureReason?: string | null; }
/** Aperçu du moteur financier : montant saisi, commission KIFAA (2 % / 1 %), commission SasPay, montant reçu et solde après. */
interface WithdrawalQuote { amount: number; commissionRate: number; commission: number; providerFee: number; realAmount: number; debited: number; balanceAfter: number;
  allowed: boolean; refusalReason: string | null; maxAmount: number; minAmount: number; }

/** Montants proposés en un clic (raccourcis de saisie, sans effet sur les règles). */
const QUICK = [3000, 5000, 10000, 25000, 50000];
/** Moyens proposés, dans cet ordre. Ceux qu'aucun prestataire ne couvre encore sont grisés (« Bientôt disponible »). */
const SHOWN = ['MTN_MOMO', 'ORANGE_MONEY', 'CARD'];
const POLL_MS = 4000;
const RUNNING = ['RESERVED', 'SENT', 'UNKNOWN'];

/**
 * Retrait vers n'importe quel numéro : opérateur + numéro + montant, PIN, puis code de confirmation reçu par e-mail.
 * Le code est lié au numéro et au montant (contrôle serveur) ; le retrait est ensuite suivi en direct.
 */
@Component({
  selector: 'kf-payouts',
  imports: [ConfirmDialogComponent, FormsModule, TranslatePipe, FcfaPipe, DateTimePipe, IconComponent, RevealToggleComponent, PayLogoComponent, MethodSelectComponent,
    OpTrackerComponent, CardFormComponent],
  template: `
    @if (error()) { <div class="alert alert-danger" role="alert">{{ error() }}</div> }
    @if (info()) { <div class="alert alert-success" role="status">{{ info() }}</div> }

    <kf-confirm-dialog [open]="confirmOpen()" [heading]="'payout.confirmTitle' | t" [confirmLabel]="'payout.agree' | t" [cancelLabel]="'common.cancel' | t"
                       icon="arrowUpRight" [busy]="busy()" (confirmed)="agree()" (cancelled)="confirmOpen.set(false)">
      @if (fee(); as f) {
        <p class="cf-lead">{{ 'payout.confirmLead' | t: { to: (displayAccount() || ('payment.methods.' + method | t)) } }}</p>
        <div class="summary cf-sum">
          <div><span>{{ 'payout.toWithdraw' | t }}</span><span>{{ f.amount | fcfa }}</span></div>
          <div><span>{{ 'payout.kifaaFee' | t: { rate: f.commissionRate } }}</span><span>−{{ f.commission | fcfa }}</span></div>
          <div><span>{{ 'payout.providerFee' | t }}</span><span>−{{ f.providerFee | fcfa }}</span></div>
          <div class="total"><span>{{ 'payout.youReceive' | t }}</span><span>{{ f.realAmount | fcfa }}</span></div>
          <div><span>{{ 'payout.balanceAfter' | t }}</span><span>{{ f.balanceAfter | fcfa }}</span></div>
        </div>
        <p class="cf-note">{{ 'payout.confirmNote' | t }}</p>
      }
    </kf-confirm-dialog>

    <section class="hero">
      <div class="hero-main">
        <span class="hero-lbl"><kf-icon name="wallet" [size]="16" />{{ 'payout.availableNow' | t }}</span>
        <strong class="hero-val">{{ (bal()?.available ?? 0) | fcfa }}</strong>
        <span class="hero-sub">{{ 'payout.minHint' | t: { min: (minAmount | fcfa) } }}</span>
      </div>
      <div class="hero-side">
        <div class="mini"><span>{{ 'wallet.pendingPayout' | t }}</span><strong>{{ (bal()?.pendingPayout ?? 0) | fcfa }}</strong></div>
        <div class="mini"><span>{{ 'payout.history' | t }}</span><strong>{{ doneCount() }}</strong></div>
      </div>
    </section>

    <div class="cols">
      <section class="panel">
        <header class="panel-head"><div><h3>{{ 'payout.request' | t }}</h3><p>{{ 'payout.anyNumber' | t }}</p></div>
          <span class="head-ico"><kf-icon name="arrowUpRight" [size]="20" /></span></header>

        @if (tracked(); as p) {
          <kf-op-tracker kind="payout" [status]="p.status" [amount]="p.amount" [method]="methodOf(p)"
                         [reference]="p.reference" [createdAt]="p.createdAt" (closed)="closeTrack()" />
          @if (p.status === 'CONFIRMED') {
            <div class="alert alert-success new-bal" role="status"><kf-icon name="check" [size]="16" />
              <span>{{ 'payout.doneNewBalance' | t: { received: ((p.realAmount ?? p.amount) | fcfa), balance: ((bal()?.available ?? 0) | fcfa) } }}</span></div>
          }
          @if (p.status === 'FAILED') {
            <div class="alert alert-danger" role="alert">{{ 'payout.failedReason' | t: { reason: p.failureReason || ('payment.noReason' | t) } }}</div>
          }
          <div class="d-flex flex-wrap align-items-center gap-2 center after">
            <button type="button" class="btn btn-primary" (click)="closeTrack()"><kf-icon name="plus" [size]="15" />{{ 'payout.request' | t }}</button>
          </div>
        } @else if (sentTo()) {
          <!-- Étape 2 : code reçu par e-mail -->
          <div class="recap">
            <kf-pay-logo [method]="pendingMethod()" [size]="44" />
            <span class="recap-txt"><small>{{ 'payout.recap' | t }}</small>
              <strong>{{ (fee()?.amount ?? 0) | fcfa }} → <span class="mono">{{ pendingAccount() }}</span></strong>
              <small>{{ 'payment.methods.' + pendingMethod() | t }} · {{ 'payout.received' | t }} {{ (fee()?.realAmount ?? 0) | fcfa }} · {{ 'payout.debited' | t }} {{ (fee()?.debited ?? 0) | fcfa }}</small></span>
            <button type="button" class="btn btn-outline-primary btn-sm" (click)="backToForm()" [disabled]="busy()">{{ 'payout.edit' | t }}</button>
          </div>

          <div class="code-card">
            <span class="code-ico"><kf-icon name="message" [size]="22" /></span>
            <h4>{{ 'payout.codeTitle' | t }}</h4>
            <p>{{ 'payout.codeSentTo' | t: { email: sentTo() ?? '' } }}</p>
            <label class="sr-only" for="oc">{{ 'payout.codeLabel' | t }}</label>
            <div class="code-box">
              @for (i of codeSlots; track i) { <span class="code-cell" [class.on]="code.length > i" [class.cur]="code.length === i">{{ code.charAt(i) }}</span> }
              <input id="oc" inputmode="numeric" autocomplete="one-time-code" maxlength="6" [ngModel]="code" (ngModelChange)="setCode($event)">
            </div>
            <p class="hint center-t">{{ 'payout.codeHint' | t }}</p>
            <button type="button" class="link-btn" (click)="sendCode(true)" [disabled]="busy()">{{ 'payout.resendCode' | t }}</button>
          </div>

          <button type="button" class="validate" [disabled]="code.length !== 6 || busy()" [attr.aria-busy]="busy()" (click)="confirm()">
            @if (busy()) { <span class="spin" aria-hidden="true"></span>{{ 'payout.validating' | t }} }
            @else { <kf-icon name="check" [size]="18" />{{ 'payout.validate' | t }}<span class="v-amt">{{ (fee()?.amount ?? 0) | fcfa }}</span> }
          </button>
          <p class="secure"><kf-icon name="shield" [size]="14" />{{ 'payout.emailNote' | t }}</p>
        } @else {
          <!-- Étape 1 : moyen, numéro, montant, PIN (même formulaire que le dépôt) -->
          <form (ngSubmit)="askConfirm()" novalidate>
            <label class="step" for="pm"><span>1</span>{{ 'payment.method' | t }}</label>
            <kf-method-select inputId="pm" [methods]="shown" [unavailable]="unavailable()" [previewable]="['CARD']" [value]="method" (valueChange)="pickMethod($event)" />
            @if (loaded() && unavailable().length === shown.length) { <span class="field-error">{{ 'errors.PAYMENT_METHOD_NOT_AVAILABLE' | t }}</span> }

            @if (method === 'CARD') {
              <p class="step"><span>2</span>{{ 'card.titlePayout' | t }}</p>
              @if (unavailable().includes('CARD')) {
                <p class="card-soon" role="status"><kf-icon name="clock" [size]="16" />{{ 'card.soonNote' | t }}</p>
              }
              <kf-card-form mode="payout" uid="pc" />
            } @else {
              <label class="step" for="pn"><span>2</span>{{ 'payout.toNumber' | t }}</label>
              <div class="phone"><kf-icon name="smartphone" [size]="18" />
                <input id="pn" name="pn" type="tel" inputmode="tel" autocomplete="off" [(ngModel)]="account" placeholder="+2376XXXXXXXX"></div>
              <div class="field ben"><label for="bn">{{ 'payout.beneficiary' | t }}</label>
                <input id="bn" name="bn" [(ngModel)]="holder" autocomplete="off" maxlength="200" [placeholder]="'payout.beneficiaryPh' | t"></div>
            }

            <label class="step" for="pa"><span>3</span>{{ 'common.amount' | t }}</label>
            <div class="amount-input"><input id="pa" name="pa" type="number" inputmode="numeric" [min]="minAmount" step="100" [(ngModel)]="amount" (ngModelChange)="amountTyped()" (change)="quote()"
                   placeholder="0" aria-describedby="pa-hint"><span>FCFA</span></div>
            <span id="pa-hint" class="small muted hint-t">{{ 'payout.minHint' | t: { min: (minAmount | fcfa) } }}</span>
            <div class="chips">
              @for (q of quick(); track q) {
                <button type="button" class="chip" [class.on]="amount === q" (click)="setAmount(q)">{{ q | fcfa }}</button>
              }
              @if (maxAmount(); as mx) {
                @if (mx >= minAmount) {
                  <button type="button" class="chip chip-max" [class.on]="amount === mx" (click)="setAmount(mx)">{{ 'payout.maxChip' | t: { max: (mx | fcfa) } }}</button>
                }
              }
            </div>
            @if (maxAmount() !== null && maxAmount()! < minAmount) {
              <div class="alert alert-warning" role="status">{{ 'errors.WITHDRAWAL_NOTHING_AVAILABLE' | t }}</div>
            }

            @if (fee(); as f) {
              <div class="receipt">
                <div class="r-head"><kf-pay-logo [method]="method" [size]="28" />
                  <span>{{ 'payment.methods.' + method | t }} @if (displayAccount()) { <span class="mono">{{ displayAccount() }}</span> }</span></div>
                <div class="summary">
                  <div><span>{{ 'payout.toWithdraw' | t }}</span><span>{{ f.amount | fcfa }}</span></div>
                  <div><span>{{ 'payout.kifaaFee' | t: { rate: f.commissionRate } }}</span><span>−{{ f.commission | fcfa }}</span></div>
                  <div><span>{{ 'payout.providerFee' | t }}</span><span>−{{ f.providerFee | fcfa }}</span></div>
                  <div class="total"><span>{{ 'payout.received' | t }}</span><span>{{ f.realAmount | fcfa }}</span></div>
                  @if (f.allowed) {
                    <div><span>{{ 'payout.balanceAfter' | t }}</span><span>{{ f.balanceAfter | fcfa }}</span></div>
                  }
                </div>
              </div>
              @if (!f.allowed) {
                <div class="alert alert-warning refused" role="alert">
                  @if (f.maxAmount >= minAmount) {
                    <span>{{ 'errors.WITHDRAWAL_IMPOSSIBLE' | t: { max: (f.maxAmount | fcfa) } }}</span>
                    <button type="button" class="btn btn-sm" (click)="setAmount(f.maxAmount)">{{ 'payout.useMax' | t: { max: (f.maxAmount | fcfa) } }}</button>
                  } @else { <span>{{ 'errors.WITHDRAWAL_NOTHING_AVAILABLE' | t }}</span> }
                </div>
              }
              <label class="step" for="pp"><span>4</span>{{ 'security.pin' | t }}</label>
              <div class="pin-row">
                <div class="pin-box">
                  @for (i of pinSlots; track i) {
                    @if (showPin() && pin.length > i) { <span class="pin-digit" aria-hidden="true">{{ pin[i] }}</span> }
                    @else { <span class="pin-dot" [class.on]="pin.length > i" aria-hidden="true"></span> }
                  }
                  <input id="pp" name="pp" [type]="showPin() ? 'text' : 'password'" inputmode="numeric" maxlength="6" [(ngModel)]="pin" autocomplete="off">
                </div>
                <span class="input-icon pin-eye"><kf-reveal-toggle [(shown)]="showPin" controls="pp" showKey="security.showPin" hideKey="security.hidePin" /></span>
              </div>
              <p class="hint">{{ (pin.length < 4 ? 'payout.pinFirst' : 'payout.how2Sub') | t }}</p>
            }
            @if (feeError()) { <div class="alert alert-warning">{{ feeError() }}</div> }

            <button type="submit" class="validate" [disabled]="!canSend() || busy()" [attr.aria-busy]="busy()">
              @if (busy()) { <span class="spin" aria-hidden="true"></span>{{ 'payout.sendingCode' | t }} }
              @else { <kf-icon name="message" [size]="18" />{{ 'payout.getCode' | t }} }
            </button>
          </form>
        }
      </section>

      <aside class="side">
        <section class="panel">
          <header class="panel-head"><div><h3>{{ 'payout.howTitle' | t }}</h3></div></header>
          <ol class="how">
            <li><span class="how-ico"><kf-icon name="smartphone" [size]="18" /></span><span><strong>{{ 'payout.how1' | t }}</strong><small>{{ 'payout.how1Sub' | t }}</small></span></li>
            <li><span class="how-ico"><kf-icon name="lock" [size]="18" /></span><span><strong>{{ 'payout.how2' | t }}</strong><small>{{ 'payout.how2Sub' | t }}</small></span></li>
            <li><span class="how-ico"><kf-icon name="message" [size]="18" /></span><span><strong>{{ 'payout.how3' | t }}</strong><small>{{ 'payout.how3Sub' | t }}</small></span></li>
            <li><span class="how-ico"><kf-icon name="target" [size]="18" /></span><span><strong>{{ 'payout.how4' | t }}</strong><small>{{ 'payout.how4Sub' | t }}</small></span></li>
          </ol>
          <p class="trust"><kf-icon name="shield" [size]="14" />{{ 'payout.emailNote' | t }}</p>
        </section>
      </aside>
    </div>

    <section class="panel">
      <header class="panel-head"><div><h3>{{ 'payout.history' | t }}</h3></div></header>
      @if (payouts().length === 0) {
        <div class="empty-state"><kf-icon name="clock" [size]="22" /><span>{{ 'common.empty' | t }}</span></div>
      } @else {
        <div class="table-wrap">
          <table class="adm-table">
            <thead><tr><th>{{ 'payout.colAccount' | t }}</th><th>{{ 'common.date' | t }}</th><th>{{ 'payout.colStatus' | t }}</th>
              <th class="num">{{ 'common.amount' | t }}</th></tr></thead>
            <tbody>
              @for (p of payouts(); track p.reference) {
                <tr>
                  <td><div class="op">
                    @if (byId(p.destinationId); as d) { <kf-pay-logo [method]="d.method" [size]="32" /> } @else { <span class="op-ico"><kf-icon name="arrowUpRight" [size]="16" /></span> }
                    <span><strong>{{ byId(p.destinationId) ? ('payment.methods.' + byId(p.destinationId)!.method | t) : ('shell.withdraw' | t) }}</strong>
                      <small class="sub mono">{{ byId(p.destinationId)?.accountMasked }} {{ p.reference }}</small></span></div></td>
                  <td class="muted nowrap">{{ p.createdAt | dt }}</td>
                  <td><span class="pill" [attr.data-tone]="tone(p.status)">{{ 'payout.status.' + p.status | t }}</span>
                    @if (p.status === 'FAILED' && p.failureReason) { <span class="small muted fail-reason" style="display:block">{{ p.failureReason }}</span> }
                    @if (running(p.status)) { <button type="button" class="follow" (click)="follow(p)"><kf-icon name="target" [size]="13" />{{ 'track.follow' | t }}</button> }</td>
                  <td class="num nowrap amt">−{{ (p.debited ?? p.amount + p.fee) | fcfa }}@if (p.realAmount !== null) { <small class="sub">{{ 'payout.received' | t }} {{ p.realAmount | fcfa }}</small> } @else if (p.fee) { <small class="sub">{{ 'wallet.fee' | t }} {{ p.fee | fcfa }}</small> }</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }
    </section>
  `,
  styles: `
    .cf-lead { margin: 0 0 .7rem; color: var(--ink-800); }
    .cf-sum { margin-bottom: .6rem; }
    .cf-note { font-size: .8rem; color: var(--ink-600); margin: 0; }
    .new-bal { display: flex; align-items: center; gap: .5rem; margin-top: .8rem; }
    :host { display: block; }
    .hero { position: relative; display: grid; grid-template-columns: minmax(0, 1.3fr) minmax(0, 1fr); gap: 1.2rem; align-items: center;
      padding: 1.3rem 1.4rem; margin-bottom: 1.2rem; border-radius: 18px; color: #fff; overflow: hidden;
      background: radial-gradient(90% 140% at 100% 0%, rgba(125, 147, 189, .28), transparent 55%), linear-gradient(135deg, #102a56, #0b1f42 60%, #07152e); }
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
    .hint-t { display: block; margin-top: .35rem; }
    .card-soon { display: flex; gap: .5rem; align-items: flex-start; margin: 0 0 .9rem; padding: .65rem .85rem; border-radius: 12px;
      background: var(--amber-50); color: var(--amber-700); font-size: .84rem; line-height: 1.45; }
    .card-soon kf-icon { flex: none; margin-top: .1rem; }
    .phone input { padding-left: 2.6rem; margin: 0; font-variant-numeric: tabular-nums; font-size: 1.05rem; font-weight: 600; letter-spacing: .02em; }
    .ben { margin: .7rem 0 0; }
    .ben label { font-size: .8rem; }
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
    .chip-max { border-style: dashed; font-weight: 700; }
    .refused { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .6rem; }
    .receipt { margin-top: 1rem; padding: .9rem 1rem; border-radius: 14px; background: var(--bg); border: 1px dashed var(--line); }
    .r-head { display: flex; align-items: center; gap: .6rem; padding-bottom: .55rem; margin-bottom: .3rem; border-bottom: 1px solid var(--line);
      font-size: .86rem; font-weight: 600; color: var(--ink-800, var(--ink-900)); }
    .pin-box { position: relative; display: flex; gap: .55rem; justify-content: center; padding: .85rem; border-radius: 14px;
      border: 1.5px solid var(--line); background: var(--bg); }
    .pin-box:focus-within { border-color: var(--brand); box-shadow: 0 0 0 3px rgba(16, 42, 86, .18); }
    .pin-box input, .code-box input { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0; margin: 0; cursor: text; }
    .pin-row { display: flex; align-items: center; gap: .5rem; }
    .pin-row .pin-box { flex: 1; }
    .pin-eye { position: relative; width: 40px; height: 40px; flex: none; }
    .pin-eye .reveal { right: 2px; }
    .pin-digit { width: 16px; height: 16px; display: grid; place-items: center; font: 700 1.05rem/1 var(--font-mono, monospace); color: var(--brand); transform: scale(1.1); }
    .pin-dot { width: 16px; height: 16px; border-radius: 50%; border: 2px solid var(--line); transition: all .2s; }
    .pin-dot.on { border-color: var(--brand); background: linear-gradient(135deg, #7d93bd, #102a56); transform: scale(1.1); }
    .validate { width: 100%; margin-top: 1.1rem; min-height: 54px; display: flex; align-items: center; justify-content: center; gap: .55rem;
      border: 0; border-radius: 14px; font: inherit; font-size: 1rem; font-weight: 700; color: #fff; cursor: pointer;
      background: linear-gradient(135deg, #102a56, #102a56); box-shadow: 0 14px 28px -16px #102a56;
      transition: transform .15s, box-shadow .15s, filter .15s; }
    .validate:hover:not(:disabled) { transform: translateY(-1px); box-shadow: 0 18px 32px -16px #102a56; filter: brightness(1.06); }
    .validate:focus-visible { outline: 3px solid rgba(16, 42, 86, .45); outline-offset: 3px; }
    .validate:disabled { cursor: not-allowed; background: var(--line); color: var(--ink-600); box-shadow: none; }
    .validate[aria-busy="true"] { background: #102a56; color: #fff; opacity: .85; cursor: progress; }
    .v-amt { padding: .15rem .55rem; border-radius: 999px; background: rgba(255, 255, 255, .18); font-variant-numeric: tabular-nums; }
    .validate:disabled .v-amt { background: rgba(0, 0, 0, .06); }
    .spin { width: 18px; height: 18px; border-radius: 50%; border: 2.5px solid rgba(255, 255, 255, .35); border-top-color: #fff; animation: spin .8s linear infinite; }
    @keyframes spin { to { rotate: 360deg; } }
    .after { margin-top: 1rem; }
    .center { justify-content: center; }
    .center-t { text-align: center; justify-content: center; }
    .recap { display: flex; align-items: center; gap: .8rem; padding: .85rem 1rem; border-radius: 16px; border: 1px solid var(--line);
      background: linear-gradient(135deg, color-mix(in srgb, #7d93bd 8%, var(--surface)), var(--surface)); }
    .recap-txt { display: flex; flex-direction: column; min-width: 0; flex: 1; }
    .recap-txt strong { font-family: var(--font-display); font-size: 1.05rem; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .recap-txt small { font-size: .74rem; color: var(--ink-600); }
    .code-card { margin-top: 1rem; padding: 1.3rem 1.1rem 1rem; border-radius: 18px; text-align: center; border: 1px solid var(--line);
      background: radial-gradient(120% 80% at 50% 0%, rgba(125, 147, 189, .12), transparent 60%), var(--surface); animation: rise .45s cubic-bezier(.2, .8, .2, 1); }
    .code-ico { width: 50px; height: 50px; border-radius: 16px; display: inline-grid; place-items: center; color: #fff;
      background: linear-gradient(135deg, #7d93bd, #102a56); box-shadow: 0 10px 22px -10px #102a56; }
    .code-card h4 { margin: .7rem 0 .25rem; font-size: 1.05rem; }
    .code-card > p { margin: 0 auto .9rem; max-width: 380px; font-size: .86rem; color: var(--ink-600); }
    .code-box { position: relative; display: flex; justify-content: center; gap: .45rem; padding: .3rem; border-radius: 14px; border: 1.5px solid transparent; }
    .code-cell { width: 46px; height: 56px; border-radius: 12px; display: grid; place-items: center; border: 1.5px solid var(--line); background: var(--bg);
      font-family: var(--font-display); font-size: 1.5rem; font-weight: 800; color: var(--ink-900); transition: all .15s; }
    .code-cell.on { border-color: var(--brand); background: color-mix(in srgb, #7d93bd 10%, var(--surface)); }
    .code-box:focus-within .code-cell.cur { border-color: var(--brand); box-shadow: 0 0 0 3px rgba(16, 42, 86, .2); }
    .link-btn { margin-top: .3rem; border: 0; background: none; color: var(--brand); font: inherit; font-size: .84rem; font-weight: 700; cursor: pointer; }
    .link-btn:hover { text-decoration: underline; }
    :host-context([data-theme="dark"]) .link-btn { color: #7d93bd; }
    .secure { display: flex; align-items: center; justify-content: center; gap: .4rem; margin: .7rem 0 0; font-size: .76rem; color: var(--ink-600); text-align: center; }
    .secure kf-icon { color: var(--brand); flex: none; }
    .how { list-style: none; margin: 0; padding: 0; display: grid; gap: .9rem; }
    .how li { display: flex; gap: .75rem; align-items: flex-start; }
    .how li > span:last-child { display: flex; flex-direction: column; }
    .how strong { font-size: .9rem; color: var(--ink-900); }
    .how small { font-size: .8rem; color: var(--ink-600); line-height: 1.45; }
    .how-ico { width: 36px; height: 36px; border-radius: 11px; display: grid; place-items: center; flex: none; background: var(--brand-50); color: var(--brand); }
    .trust { display: flex; gap: .45rem; align-items: flex-start; margin: 1.1rem 0 0; padding-top: .9rem; border-top: 1px solid var(--line); font-size: .78rem; color: var(--ink-600); }
    .trust kf-icon { color: var(--brand); flex: none; margin-top: .1rem; }
    .hint { display: flex; align-items: flex-start; gap: .4rem; }
    .follow { display: inline-flex; align-items: center; gap: .25rem; margin-left: .4rem; padding: .2rem .55rem; border-radius: 999px;
      border: 1px solid color-mix(in srgb, var(--brand) 40%, var(--line)); background: var(--brand-50); color: var(--brand);
      font: inherit; font-size: .72rem; font-weight: 700; cursor: pointer; }
    .follow:hover { background: var(--brand); color: #fff; }
    .op { display: flex; align-items: center; gap: .7rem; }
    .op strong { display: block; font-weight: 600; color: var(--ink-900); }
    .op-ico { width: 32px; height: 32px; border-radius: 50%; display: grid; place-items: center; background: var(--blue-50); color: var(--series-out); }
    .sub { display: block; font-size: .74rem; color: var(--ink-600); font-weight: 500; }
    .amt { font-family: var(--font-display); font-weight: 700; color: var(--ink-900); }
    @keyframes rise { from { opacity: 0; transform: translateY(8px); } }
    @media (max-width: 900px) { .cols { grid-template-columns: minmax(0, 1fr); } }
    @media (max-width: 600px) {
      .hero { grid-template-columns: minmax(0, 1fr); }
      .mini { flex: 1; min-width: 0; }
      .head-ico { display: none; }
      .code-cell { width: 40px; height: 50px; font-size: 1.3rem; }
      .code-box { gap: .35rem; }
      .recap-txt strong { white-space: normal; overflow-wrap: anywhere; }
      .adm-table thead { display: none; }
      .adm-table tr { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: .35rem .6rem; padding: .75rem 0; border-bottom: 1px solid var(--line); }
      .adm-table td { padding: 0 !important; border: 0 !important; }
      .adm-table td:nth-child(1) { grid-column: 1; grid-row: 1; }
      .adm-table td:nth-child(2) { grid-column: 1; grid-row: 2; font-size: .78rem; padding-left: 2.6rem !important; white-space: normal; min-width: 0; }
      .adm-table td:nth-child(3) { grid-column: 2; grid-row: 2; justify-self: end; }
      .adm-table td:nth-child(4) { grid-column: 2; grid-row: 1; text-align: right; }
      .table-wrap { overflow: visible; }
    }
    @media (prefers-reduced-motion: reduce) { .code-card { animation: none; } }
  `
})
export class PayoutsPage {
  private http = inject(HttpClient);
  private i18n = inject(I18nService);
  readonly shown = SHOWN;
  readonly pinSlots = [0, 1, 2, 3, 4, 5];
  readonly codeSlots = [0, 1, 2, 3, 4, 5];
  /** Doit rester aligné sur PayoutService.MIN_AMOUNT (le serveur fait foi). */
  readonly minAmount = 3000;
  /** Fenêtre de confirmation : montant reçu et commissions, avant l'envoi du code. */
  readonly confirmOpen = signal(false);

  readonly destinations = signal<Destination[]>([]);
  readonly payouts = signal<PayoutView[]>([]);
  readonly bal = signal<Balances | null>(null);
  readonly fee = signal<WithdrawalQuote | null>(null);
  readonly feeError = signal<string | null>(null);
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);
  readonly info = signal<string | null>(null);
  /** Adresse e-mail masquée à laquelle le code a été envoyé (l'étape 2 s'affiche quand elle est connue). */
  readonly sentTo = signal<string | null>(null);
  readonly tracked = signal<PayoutView | null>(null);
  /** Dernière demande de code (moyen, numéro, montant) : la confirmation porte exactement sur ces valeurs. */
  private readonly pending = signal<{ method: string; account: string; amount: number } | null>(null);
  readonly pendingMethod = computed(() => this.pending()?.method ?? '');
  readonly pendingAccount = computed(() => {
    const p = this.pending();
    if (!p) { return ''; }
    return p.method === 'CARD' ? '•••• ' + p.account.slice(-4) : p.account;
  });
  private readonly openMethods = signal<string[] | null>(null);
  readonly loaded = computed(() => this.openMethods() !== null);
  readonly unavailable = computed(() => { const o = this.openMethods(); return o ? SHOWN.filter(m => !o.includes(m)) : []; });
  readonly doneCount = computed(() => this.payouts().filter(p => p.status === 'CONFIRMED').length);
  /** Plus grand retrait possible par le moyen choisi (calculé par le serveur, commission SasPay comprise). */
  readonly maxAmount = signal<number | null>(null);
  readonly quick = computed(() => {
    const max = this.maxAmount() ?? this.bal()?.available ?? 0;
    const list = QUICK.filter(q => q >= this.minAmount && q <= max);
    return list.length ? list : QUICK.slice(0, 3);
  });

  method = '';
  account = '';
  holder = '';
  amount: number | null = null;
  pin = '';
  readonly showPin = signal(false);
  code = '';
  private idemKey = newIdempotencyKey();
  private quotedKey = '';
  private pendingHolder = '';
  private readonly cardForm = viewChild(CardFormComponent);
  private poll: ReturnType<typeof setInterval> | null = null;
  private typing: ReturnType<typeof setTimeout> | null = null;
  private ops = inject(OperationWatcher);

  constructor() {
    this.http.get<{ methods: string[] }>(`${environment.apiBase}/payments/methods`).subscribe({
      next: m => { this.openMethods.set(m.methods); this.method = SHOWN.find(x => m.methods.includes(x)) ?? ''; this.loadMax(); this.quote(); },
      error: () => this.openMethods.set([])
    });
    this.load();
    inject(DestroyRef).onDestroy(() => {
      this.stopPoll();
      if (this.typing) { clearTimeout(this.typing); }
      // Retrait encore en cours : le résultat sera annoncé même après avoir quitté cette page.
      const t = this.tracked();
      if (t && (t.status === 'RESERVED' || t.status === 'SENT')) { this.ops.watch('payout', t.reference, t.amount); }
    });
  }

  byId(id: number): Destination | undefined { return this.destinations().find(d => d.id === id); }
  methodOf(p: PayoutView): string { return this.byId(p.destinationId)?.method ?? this.pendingMethod() ?? this.method; }
  running(status: string): boolean { return RUNNING.includes(status); }

  tone(status: string): string {
    return status === 'CONFIRMED' ? 'green' : status === 'FAILED' ? 'red' : status === 'UNKNOWN' ? 'red' : 'amber';
  }

  /** Contrôle léger côté écran ; le serveur valide le format exact. */
  accountOk(): boolean {
    if (this.method === 'CARD') { return !!this.cardForm()?.valid(); }
    return /^\+?[0-9]{8,15}$/.test(this.account.replace(/[\s.-]/g, ''));
  }

  /** Numéro de destination : celui du formulaire de carte pour une carte, sinon le numéro Mobile Money saisi. */
  private currentAccount(): string { return this.method === 'CARD' ? (this.cardForm()?.cardNumber() ?? '') : this.account.trim(); }
  private currentHolder(): string { return this.method === 'CARD' ? (this.cardForm()?.holderName() ?? '') : this.holder.trim(); }
  /** Affichage dans le récapitulatif : une carte n'apparaît que par ses 4 derniers chiffres. */
  displayAccount(): string {
    const a = this.currentAccount();
    return this.method === 'CARD' ? (a.length >= 4 ? '•••• ' + a.slice(-4) : '') : a;
  }

  /** Le bouton « Recevoir le code » s'active quand moyen, numéro, montant (devis obtenu) et PIN sont renseignés. */
  canSend(): boolean { return !!this.method && !this.unavailable().includes(this.method) && this.accountOk() && !!this.fee()?.allowed && this.pin.length >= 4; }

  setCode(v: string): void { this.code = (v ?? '').replace(/[^0-9]/g, '').slice(0, 6); }
  pickMethod(m: string): void { this.method = m; this.loadMax(); this.quote(); }
  /** Devis recalculé pendant la saisie (après une courte pause), sans attendre que le champ perde le focus. */
  amountTyped(): void {
    if (this.typing) { clearTimeout(this.typing); }
    this.typing = setTimeout(() => this.quote(), 450);
  }

  /** Montant maximal retirable par ce moyen : affiché avant même la saisie d'un montant. */
  loadMax(): void {
    const m = this.method;
    if (!m || this.unavailable().includes(m)) { this.maxAmount.set(null); return; }
    this.http.get<WithdrawalQuote>(`${environment.apiBase}/payouts/fee?method=${m}&amount=${this.minAmount}`).subscribe({
      next: q => { if (this.method === m) { this.maxAmount.set(q.maxAmount); } },
      error: () => { if (this.method === m) { this.maxAmount.set(null); } }
    });
  }
  setAmount(q: number): void { this.amount = q; this.quote(); }

  load(): void {
    this.http.get<Balances>(`${environment.apiBase}/wallet/balances`).subscribe({ next: b => this.bal.set(b), error: () => {} });
    this.http.get<Destination[]>(`${environment.apiBase}/payouts/destinations`).subscribe({ next: d => this.destinations.set(d), error: () => {} });
    this.refreshPayouts();
  }

  quote(): void {
    const key = `${this.method}:${this.amount}`;
    if (this.fee() && key === this.quotedKey) { return; } // rien à recalculer (évite d'effacer le PIN déjà saisi)
    this.quotedKey = key;
    this.fee.set(null);
    this.feeError.set(null);
    if (!this.method || this.unavailable().includes(this.method) || !this.amount || this.amount <= 0) { return; }
    if (this.amount < this.minAmount) {
      this.feeError.set(this.i18n.t('errors.PAYOUT_BELOW_MINIMUM'));
      return;
    }
    this.http.get<WithdrawalQuote>(
      `${environment.apiBase}/payouts/fee?method=${this.method}&amount=${this.amount}`)
      .subscribe({ next: f => { this.fee.set(f); this.maxAmount.set(f.maxAmount); }, error: e => this.feeError.set(errorMessage(e, this.i18n)) });
  }

  /** Avant tout envoi : la personne voit ce qu'elle va recevoir et les commissions, et donne son accord. */
  askConfirm(): void {
    if (this.busy() || !this.canSend() || !this.fee()?.allowed) { return; }
    this.confirmOpen.set(true);
  }

  agree(): void {
    this.confirmOpen.set(false);
    this.sendCode(false);
  }

  /** Étape 1 (ou « Renvoyer le code ») : PIN vérifié par le serveur, puis code envoyé par e-mail. */
  sendCode(resend: boolean): void {
    if (this.busy() || (!resend && !this.canSend())) { return; }
    const prev = this.pending();
    const req = resend && prev ? prev : { method: this.method, account: this.currentAccount(), amount: this.amount ?? 0 };
    if (!resend) { this.pendingHolder = this.currentHolder(); }
    this.busy.set(true);
    this.error.set(null);
    this.info.set(null);
    this.http.post<{ channel: string; sentTo: string }>(`${environment.apiBase}/payouts/direct/code`, { ...req, pin: this.pin }).subscribe({
      next: r => {
        this.busy.set(false);
        this.pending.set(req);
        this.code = '';
        this.idemKey = newIdempotencyKey();
        this.sentTo.set(r.sentTo);
        if (resend) { this.info.set(this.i18n.t('payout.codeResent')); }
        setTimeout(() => document.getElementById('oc')?.focus(), 80);
      },
      error: e => { this.busy.set(false); this.error.set(errorMessage(e, this.i18n)); if (!resend) { this.pin = ''; } }
    });
  }

  /** Étape 2 : le code confirme le retrait ; on passe au suivi en direct. */
  confirm(): void {
    const req = this.pending();
    if (!req || this.code.length !== 6 || this.busy()) { return; }
    this.busy.set(true);
    this.error.set(null);
    this.info.set(null);
    this.http.post<PayoutView>(`${environment.apiBase}/payouts/direct`,
      { ...req, code: this.code, holderName: this.pendingHolder || null },
      { headers: { 'Idempotency-Key': this.idemKey } }).subscribe({
      next: p => {
        this.busy.set(false);
        this.resetForm();
        this.follow(p);
        this.load();
        this.loadMax();
      },
      error: e => { this.busy.set(false); this.code = ''; this.error.set(errorMessage(e, this.i18n)); }
    });
  }

  backToForm(): void { this.sentTo.set(null); this.code = ''; }

  follow(p: PayoutView): void {
    this.tracked.set(p);
    this.ops.forget(p.reference); // suivi affiché sur cette page
    this.stopPoll();
    if (this.running(p.status)) { this.poll = setInterval(() => { if (!document.hidden) { this.refreshPayouts(); } }, POLL_MS); }
    setTimeout(() => document.querySelector('kf-op-tracker')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80);
  }

  closeTrack(): void { this.stopPoll(); this.tracked.set(null); }

  private resetForm(): void {
    this.sentTo.set(null);
    this.fee.set(null);
    this.quotedKey = '';
    this.pin = '';
    this.code = '';
    this.account = '';
    this.holder = '';
    this.amount = null;
    this.idemKey = newIdempotencyKey();
  }

  private stopPoll(): void { if (this.poll) { clearInterval(this.poll); this.poll = null; } }

  private refreshPayouts(): void {
    this.http.get<Page<PayoutView>>(`${environment.apiBase}/payouts?size=20`).subscribe({
      next: p => {
        this.payouts.set(p.content);
        const t = this.tracked();
        const fresh = t && p.content.find(x => x.reference === t.reference);
        if (fresh) {
          this.tracked.set(fresh);
          if (!this.running(fresh.status)) {
            this.stopPoll();
            this.http.get<Balances>(`${environment.apiBase}/wallet/balances`).subscribe({ next: b => this.bal.set(b), error: () => {} });
            this.loadMax();
            this.http.get<Destination[]>(`${environment.apiBase}/payouts/destinations`).subscribe({ next: d => this.destinations.set(d), error: () => {} });
          }
        }
      },
      error: () => {}
    });
  }
}
