import { MethodSelectComponent, PayLogoComponent, PayMethodsComponent } from '../../shared/pay-method';
import { DELIVERY_ICONS, DELIVERY_MODES } from '../../shared/delivery-modes';
import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { SessionService } from '../../core/session.service';
import { I18nService } from '../../core/i18n.service';
import { errorMessage, newIdempotencyKey } from '../../core/api';
import { OperationWatcher } from '../../core/operation-watcher.service';
import { Page, PaymentView, TxDetail } from '../../core/models';
import { DateTimePipe, FcfaPipe, TranslatePipe } from '../../shared/pipes';
import { AvatarComponent } from '../../shared/avatar';
import { TxMessagesComponent } from './tx-messages';
import { DeliveryPanelComponent } from './delivery-panel';

type Pending = null | 'accept' | 'refuse' | 'cancel' | 'pay' | 'ship' | 'receive' | 'dispute' | 'terms' | 'handover';

/** Suivi complet d'une transaction : conditions, paiement, livraison, réception, délai de sécurité, litige. */
@Component({
  selector: 'kf-transaction-detail',
  imports: [FormsModule, RouterLink, TranslatePipe, FcfaPipe, DateTimePipe, AvatarComponent, TxMessagesComponent, PayLogoComponent, PayMethodsComponent, DeliveryPanelComponent, MethodSelectComponent],
  template: `
    <a routerLink="/app/transactions" class="small">‹ {{ 'nav.transactions' | t }}</a>
    @if (error()) { <div class="alert alert-danger" role="alert" style="margin-top:.8rem">{{ error() }}</div> }
    @if (info()) { <div class="alert alert-success" style="margin-top:.8rem">{{ info() }}</div> }

    @if (d(); as d) {
      <div class="d-flex flex-wrap align-items-center gap-2 spread" style="margin-top:.6rem">
        <h2 class="mono" style="margin:0">{{ d.summary.reference }}</h2>
        <span class="badge bg-primary-subtle text-primary-emphasis" style="font-size:.9rem">{{ 'tx.status.' + d.summary.status | t }}</span>
      </div>
      @if (d.environment === 'SANDBOX') { <div class="alert alert-warning">{{ 'common.sandboxTx' | t }}</div> }

      <div class="grid grid-2">
        <div class="card card-body">
          <h2>{{ 'tx.terms' | t }} — v{{ d.currentTerms.versionNo }}</h2>
          <p>{{ d.currentTerms.description }}</p>
          <p class="small muted">{{ 'tx.types.' + d.summary.type | t }} · {{ 'tx.delivery.' + d.currentTerms.deliveryMode | t }} ·
            {{ 'tx.shippingDelayValue' | t: { days: d.currentTerms.shippingDelayDays } }}</p>
          <div class="parties">
            @for (p of [
              { role: 'CLIENT', name: d.clientName, code: d.clientCode },
              { role: 'SUPPLIER', name: d.supplierName, code: d.supplierCode }
            ]; track p.role) {
              <div class="party">
                <kf-avatar class="party-av" [class.sup]="p.role === 'SUPPLIER'" [code]="p.code" [name]="p.name" [letters]="1"
                           [photo]="d.summary.myRole === p.role ? session.user()?.photoVersion : (d.summary.myRole === 'OBSERVER' ? false : d.summary.counterpartyPhoto)" />
                <span><small>{{ 'tx.roles.' + p.role | t }}</small><strong>{{ p.name }}</strong><span class="mono">{{ p.code }}</span></span>
              </div>
            }
          </div>
          <div class="summary">
            <div><span>{{ 'common.amount' | t }}</span><span>{{ d.currentTerms.amount | fcfa }}</span></div>
            <div><span>{{ 'pricing.commission' | t }} ({{ d.currentTerms.commissionRate }} % · v{{ d.currentTerms.commissionRuleVersion }})</span><span>{{ d.currentTerms.commissionTotal | fcfa }}</span></div>
            <div><span>{{ 'tx.clientFee' | t }}</span><span>{{ d.currentTerms.clientFee | fcfa }}</span></div>
            <div><span>{{ 'tx.supplierFee' | t }}</span><span>{{ d.currentTerms.supplierFee | fcfa }}</span></div>
            <div class="total"><span>{{ 'tx.clientPays' | t }}</span><span>{{ d.currentTerms.clientTotal | fcfa }}</span></div>
            <div class="total"><span>{{ 'tx.supplierReceives' | t }}</span><span>{{ d.currentTerms.supplierNet | fcfa }}</span></div>
          </div>
          <p class="small">{{ 'tx.acceptedClient' | t }} : {{ d.currentTerms.clientAcceptedAt | dt }}<br>
            {{ 'tx.acceptedSupplier' | t }} : {{ d.currentTerms.supplierAcceptedAt | dt }}</p>
          @if (d.releaseEligibleAt && d.summary.status === 'RECEIVED') {
            <div class="alert alert-info">{{ 'tx.releaseAt' | t: { date: (d.releaseEligibleAt | dt) } }}</div>
          }
        </div>

        <div class="card card-body">
          <h2>{{ 'tx.actions' | t }}</h2>
          @if (noAction()) { <p class="muted">{{ 'tx.noAction' | t }}</p> }

          <div class="d-flex flex-wrap align-items-center gap-2">
            @if (canAccept()) {
              <button class="btn btn-primary" (click)="pending.set('accept')">{{ 'tx.accept' | t }}</button>
              <button class="btn btn-outline-primary" (click)="pending.set('refuse')">{{ 'tx.refuse' | t }}</button>
            }
            @if (termsEditable()) {
              <button class="btn btn-outline-primary" (click)="openTerms(d)">{{ 'tx.proposeTerms' | t }}</button>
              <button class="btn btn-outline-primary" (click)="pending.set('cancel')">{{ 'tx.cancel' | t }}</button>
            }
            @if (isClient() && d.summary.status === 'AWAITING_PAYMENT' && !pendingPayment()) {
              <button class="btn btn-primary" (click)="pending.set('pay')">{{ 'tx.pay' | t }} {{ d.currentTerms.clientTotal | fcfa }}</button>
            }
            @if (isSupplier() && d.summary.status === 'FUNDED' && handMode()) {
              <button class="btn btn-primary" (click)="pending.set('ship')">{{ 'tx.ship' | t }}</button>
            }
            @if (isClient() && (d.summary.status === 'FUNDED' || d.summary.status === 'SHIPPED')) {
              <button class="btn btn-outline-primary" (click)="handoverCode()">{{ 'tx.generateCode' | t }}</button>
            }
            @if (isSupplier() && (d.summary.status === 'SHIPPED' || (d.summary.status === 'FUNDED' && handMode()))) {
              <button class="btn btn-outline-primary" (click)="pending.set('handover')">{{ 'tx.enterCode' | t }}</button>
            }
            @if (isClient() && d.summary.status === 'SHIPPED') {
              <button class="btn btn-primary" (click)="pending.set('receive')">{{ 'tx.confirmReceipt' | t }}</button>
            }
            @if (['FUNDED','SHIPPED','RECEIVED'].includes(d.summary.status)) {
              <button class="btn btn-danger" (click)="pending.set('dispute')">{{ 'tx.openDispute' | t }}</button>
            }
          </div>

          @if (code()) {
            <p style="margin-top:1rem">{{ 'tx.codeExplain' | t }}</p>
            <div class="code-display mono">{{ code() }}</div>
          }

          @switch (pending()) {
            @case ('accept') {
              <div class="alert alert-info" style="margin-top:1rem">{{ 'tx.confirmAccept' | t: { total: (d.currentTerms.clientTotal | fcfa), net: (d.currentTerms.supplierNet | fcfa) } }}</div>
              <div class="d-flex flex-wrap align-items-center gap-2"><button class="btn btn-primary" (click)="act('accept', { versionNo: d.currentTerms.versionNo })" [disabled]="busy()">{{ 'common.confirm' | t }}</button>
                <button class="btn btn-outline-primary" (click)="pending.set(null)">{{ 'common.cancel' | t }}</button></div>
            }
            @case ('refuse') {
              <div class="field" style="margin-top:1rem"><label for="r1">{{ 'tx.reason' | t }}</label><textarea id="r1" rows="2" [(ngModel)]="reason"></textarea></div>
              <div class="d-flex flex-wrap align-items-center gap-2"><button class="btn btn-danger" (click)="act('refuse', { reason })" [disabled]="busy() || !reason">{{ 'tx.refuse' | t }}</button>
                <button class="btn btn-outline-primary" (click)="pending.set(null)">{{ 'common.cancel' | t }}</button></div>
            }
            @case ('cancel') {
              <div class="field" style="margin-top:1rem"><label for="r2">{{ 'tx.reason' | t }}</label><textarea id="r2" rows="2" [(ngModel)]="reason"></textarea></div>
              <div class="d-flex flex-wrap align-items-center gap-2"><button class="btn btn-danger" (click)="act('cancel', { reason })" [disabled]="busy() || !reason">{{ 'tx.cancel' | t }}</button>
                <button class="btn btn-outline-primary" (click)="pending.set(null)">{{ 'common.cancel' | t }}</button></div>
            }
            @case ('dispute') {
              <div class="alert alert-warning" style="margin-top:1rem">{{ 'tx.disputeWarning' | t }}</div>
              <div class="field"><label for="r3">{{ 'tx.reason' | t }}</label><textarea id="r3" rows="3" [(ngModel)]="reason"></textarea></div>
              <div class="d-flex flex-wrap align-items-center gap-2"><button class="btn btn-danger" (click)="act('disputes', { reason })" [disabled]="busy() || !reason">{{ 'tx.openDispute' | t }}</button>
                <button class="btn btn-outline-primary" (click)="pending.set(null)">{{ 'common.cancel' | t }}</button></div>
            }
            @case ('ship') {
              <div class="field" style="margin-top:1rem"><label for="n1">{{ 'tx.shipNote' | t }}</label><input id="n1" [(ngModel)]="note"></div>
              <div class="d-flex flex-wrap align-items-center gap-2"><button class="btn btn-primary" (click)="act('ship', { note })" [disabled]="busy()">{{ 'tx.ship' | t }}</button>
                <button class="btn btn-outline-primary" (click)="pending.set(null)">{{ 'common.cancel' | t }}</button></div>
            }
            @case ('receive') {
              <div class="alert alert-warning" style="margin-top:1rem">{{ 'tx.confirmReceiptWarning' | t }}</div>
              <div class="field"><label for="pinr">{{ 'security.pin' | t }}</label>
                <input id="pinr" type="password" inputmode="numeric" maxlength="6" autocomplete="off" style="letter-spacing:.3em" [(ngModel)]="pin">
                <span class="small muted">{{ 'tx.pinHint' | t }}</span></div>
              <div class="d-flex flex-wrap align-items-center gap-2"><button class="btn btn-primary" (click)="act('receive', { pin })" [disabled]="busy() || pin.length < 4">{{ 'common.confirm' | t }}</button>
                <button class="btn btn-outline-primary" (click)="pending.set(null)">{{ 'common.cancel' | t }}</button></div>
            }
            @case ('handover') {
              <div class="field" style="margin-top:1rem"><label for="hc">{{ 'tx.clientCode' | t }}</label><input id="hc" inputmode="numeric" maxlength="6" [(ngModel)]="handover"></div>
              <div class="d-flex flex-wrap align-items-center gap-2"><button class="btn btn-primary" (click)="act('handover', { code: handover })" [disabled]="busy() || handover.length !== 6">{{ 'common.confirm' | t }}</button>
                <button class="btn btn-outline-primary" (click)="pending.set(null)">{{ 'common.cancel' | t }}</button></div>
            }
            @case ('pay') {
              <div class="field" style="margin-top:1rem"><span class="label">{{ 'payment.method' | t }}</span>
                <kf-pay-methods [methods]="methods()" [(value)]="method" />
                @if (methods().length === 0) { <span class="field-error">{{ 'errors.PAYMENT_METHOD_NOT_AVAILABLE' | t }}</span> }
              </div>
                @if (method === 'MTN_MOMO' || method === 'ORANGE_MONEY') {
                  <div class="field"><label for="pp">{{ 'payment.payerPhone' | t }}</label>
                    <input id="pp" type="tel" [(ngModel)]="payerPhone" placeholder="+2376XXXXXXXX">
                    <span class="small muted">{{ 'payment.payerPhoneHint' | t }}</span></div>
                }
              <div class="alert alert-info">{{ 'tx.confirmPay' | t: { total: (d.currentTerms.clientTotal | fcfa) } }}</div>
              <div class="field"><label for="pinp">{{ 'security.pin' | t }}</label>
                <input id="pinp" type="password" inputmode="numeric" maxlength="6" autocomplete="off" style="letter-spacing:.3em" [(ngModel)]="pin">
                <span class="small muted">{{ 'tx.pinHint' | t }}</span></div>
              <div class="d-flex flex-wrap align-items-center gap-2"><button class="btn btn-primary" (click)="pay(d)" [disabled]="busy() || !method || pin.length < 4">{{ 'common.confirm' | t }}</button>
                <button class="btn btn-outline-primary" (click)="pending.set(null)">{{ 'common.cancel' | t }}</button></div>
            }
            @case ('terms') {
              <div class="alert alert-info" style="margin-top:1rem">{{ 'tx.termsExplain' | t }}</div>
              <div class="field"><label for="ta">{{ 'common.amount' | t }}</label><input id="ta" type="number" min="1" [(ngModel)]="terms.amount"></div>
              <div class="field"><label for="td">{{ 'tx.description' | t }}</label><textarea id="td" rows="2" [(ngModel)]="terms.description"></textarea></div>
              <div class="field"><label for="tm">{{ 'tx.deliveryMode' | t }}</label>
                <kf-method-select inputId="tm" label="tx.deliveryMode" placeholder="tx.chooseDelivery" labelKey="tx.delivery." tagKey="proof.modeHint."
                                  phIcon="truck" [wrap]="true" [icons]="deliveryIcons" [methods]="deliveryModes" [(value)]="terms.deliveryMode" /></div>
              <div class="field"><label for="tl">{{ 'tx.shippingDelay' | t }}</label><input id="tl" type="number" min="0" max="365" [(ngModel)]="terms.shippingDelayDays"></div>
              <div class="d-flex flex-wrap align-items-center gap-2"><button class="btn btn-primary" (click)="act('terms', terms)" [disabled]="busy() || !terms.amount || !terms.description">{{ 'tx.proposeTerms' | t }}</button>
                <button class="btn btn-outline-primary" (click)="pending.set(null)">{{ 'common.cancel' | t }}</button></div>
            }
          }
        </div>
      </div>

      @if (showDelivery()) {
        <kf-delivery-panel [tx]="d" (changed)="d$set($event)" (done)="info.set($event)" />
      }

      @if (payments().length) {
        <div class="card card-body table-wrap">
          <h2>{{ 'payment.title' | t }}</h2>
          <table>
            <thead><tr><th>{{ 'tx.reference' | t }}</th><th>{{ 'payment.method' | t }}</th><th>{{ 'common.amount' | t }}</th><th>{{ 'common.status' | t }}</th><th></th></tr></thead>
            <tbody>
              @for (p of payments(); track p.reference) {
                <tr>
                  <td class="mono">{{ p.reference }}</td><td><span style="display:inline-flex;align-items:center;gap:.5rem"><kf-pay-logo [method]="p.method" [size]="24" />{{ 'payment.methods.' + p.method | t }}</span></td><td>{{ p.total | fcfa }}</td>
                  <td><span class="badge">{{ 'payment.status.' + p.status | t }}</span>
                    @if (p.status === 'FAILED') { <div class="small" style="color:var(--danger, #dc3545);margin-top:.25rem">{{ 'payment.failedReason' | t: { reason: p.failureReason || ('payment.noReason' | t) } }}</div> }</td>
                  <td>
                    @if (p.method === 'SANDBOX' && p.status === 'PENDING') {
                      <span class="small muted">{{ 'payment.simulate' | t }}</span>
                      <button class="btn btn-sm btn-primary" (click)="simulate(p.reference, 'SUCCEEDED')" [disabled]="busy()">{{ 'payment.simSuccess' | t }}</button>
                      <button class="btn btn-sm btn-outline-primary" (click)="simulate(p.reference, 'FAILED')" [disabled]="busy()">{{ 'payment.simFail' | t }}</button>
                    }
                    @if (p.status === 'PENDING' && p.checkoutUrl) {
                      <a class="btn btn-sm btn-primary" [href]="p.checkoutUrl" target="_blank" rel="noopener noreferrer">{{ 'payment.openCheckout' | t }}</a>
                    } @else if (p.status === 'PENDING' && p.method !== 'SANDBOX') { <span class="small muted">{{ p.ussdCode ? ('payment.confirmWithCode' | t: { code: p.ussdCode }) : ('payment.awaitingProvider' | t) }}</span> }
                  </td>
                </tr>
              }
            </tbody>
          </table>
          <p class="hint">{{ 'payment.noScreenshot' | t }}</p>
        </div>
      }

      @for (dp of d.disputes; track dp.id) {
        <div class="card card-body">
          <h2>{{ 'dispute.title' | t }} #{{ dp.id }} <span class="badge" [class.bg-danger-subtle]="dp.status === 'OPEN'" [class.text-danger-emphasis]="dp.status === 'OPEN'">{{ 'dispute.status.' + dp.status | t }}</span></h2>
          <p><strong>{{ 'dispute.openedBy' | t }}</strong> <span class="mono">{{ dp.openedBy }}</span> — {{ dp.createdAt | dt }}</p>
          <p>{{ dp.reason }}</p>
          @if (dp.decisionType) {
            <div class="summary">
              <div><span>{{ 'dispute.decision' | t }}</span><span>{{ 'dispute.types.' + dp.decisionType | t }}</span></div>
              <div><span>{{ 'dispute.clientRefund' | t }}</span><span>{{ dp.clientRefund | fcfa }}</span></div>
              <div><span>{{ 'dispute.supplierAmount' | t }}</span><span>{{ dp.supplierAmount | fcfa }}</span></div>
              <div><span>{{ 'dispute.platformAmount' | t }}</span><span>{{ dp.platformAmount | fcfa }}</span></div>
            </div>
            <p style="margin-top:.6rem">{{ dp.decisionReason }}</p>
          } @else {
            <p class="muted">{{ 'dispute.pendingReview' | t }}</p>
          }
        </div>
      }

      <kf-tx-messages [txId]="d.summary.id" [readOnly]="d.summary.myRole === 'OBSERVER'"
                      [counterpartyName]="d.summary.counterpartyName" [counterpartyPhoto]="d.summary.counterpartyPhoto" />

      <div class="grid grid-2">
        <div class="card card-body">
          <h2>{{ 'tx.timeline' | t }}</h2>
          <ul class="timeline">
            @for (e of d.timeline; track $index) {
              <li><strong>{{ (e.kind === 'STATUS' ? 'tx.status.' : 'tx.event.') + e.label | t }}</strong>
                <span class="muted small"> · {{ e.at | dt }} · <span class="mono">{{ e.actor }}</span></span>
                @if (e.comment) { <div class="small muted">{{ e.comment }}</div> }</li>
            }
          </ul>
        </div>
        <div class="card card-body table-wrap">
          <h2>{{ 'tx.termsHistory' | t }}</h2>
          <table>
            <thead><tr><th>v</th><th>{{ 'common.amount' | t }}</th><th>{{ 'tx.proposedBy' | t }}</th><th>{{ 'tx.acceptances' | t }}</th></tr></thead>
            <tbody>
              @for (v of d.termsHistory; track v.versionNo) {
                <tr><td>{{ v.versionNo }}</td><td>{{ v.amount | fcfa }}</td><td class="mono">{{ v.proposedByUserCode }}</td>
                  <td class="small">{{ v.clientAcceptedAt ? '✓' : '—' }} {{ 'tx.roles.CLIENT' | t }} · {{ v.supplierAcceptedAt ? '✓' : '—' }} {{ 'tx.roles.SUPPLIER' | t }}</td></tr>
              }
            </tbody>
          </table>
        </div>
      </div>
    }
  `,
  styles: [`
    .parties { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: .6rem; margin: .8rem 0 1rem; }
    .party { display: flex; align-items: center; gap: .7rem; padding: .65rem .75rem; border: 1px solid var(--line); border-radius: 14px; background: var(--bg); min-width: 0; }
    .party > span { display: flex; flex-direction: column; min-width: 0; }
    .party small { font-size: .7rem; font-weight: 700; letter-spacing: .05em; text-transform: uppercase; color: var(--ink-500); }
    .party strong { font-size: .92rem; color: var(--ink-900); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .party .mono { font-size: .74rem; color: var(--ink-500); }
    .party-av { width: 46px; height: 46px; flex: none; border-radius: 50%; display: grid; place-items: center; font-weight: 700;
      background: var(--brand-50, #e2e8f3); color: var(--brand); box-shadow: 0 0 0 2px var(--surface), 0 0 0 3px var(--line); }
    .party-av.sup { background: var(--blue-50); color: var(--blue-700); }
    @media (max-width: 520px) { .parties { grid-template-columns: minmax(0, 1fr); } }
  `]
})
export class TransactionDetailPage {
  readonly id = input.required<string>();
  private http = inject(HttpClient);
  private i18n = inject(I18nService);
  readonly session = inject(SessionService);
  readonly d = signal<TxDetail | null>(null);
  readonly payments = signal<PaymentView[]>([]);
  readonly methods = signal<string[]>([]);
  readonly pending = signal<Pending>(null);
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);
  readonly info = signal<string | null>(null);
  readonly code = signal<string | null>(null);
  reason = '';
  note = '';
  handover = '';
  method = '';
  payerPhone = '';
  /** PIN financier : demandé pour payer et pour confirmer la réception ; jamais conservé après la requête. */
  pin = '';
  terms = { amount: 0, description: '', deliveryMode: 'SUPPLIER_DELIVERY', shippingDelayDays: 3 };

  readonly isClient = computed(() => this.d()?.summary.myRole === 'CLIENT');
  readonly isSupplier = computed(() => this.d()?.summary.myRole === 'SUPPLIER');
  readonly termsEditable = computed(() => ['PENDING_ACCEPTANCE', 'AWAITING_PAYMENT'].includes(this.d()?.summary.status ?? '')
    && !this.pendingPayment());
  readonly pendingPayment = computed(() => this.payments().some(p => p.status === 'PENDING' || p.status === 'UNKNOWN'));
  readonly canAccept = computed(() => {
    const d = this.d();
    if (!d || d.summary.status !== 'PENDING_ACCEPTANCE') { return false; }
    return this.isClient() ? !d.currentTerms.clientAcceptedAt : !d.currentTerms.supplierAcceptedAt;
  });
  readonly deliveryModes = DELIVERY_MODES;
  readonly deliveryIcons = DELIVERY_ICONS;
  readonly handMode = computed(() => ['SUPPLIER_DELIVERY', 'HAND_DELIVERY'].includes(this.d()?.currentTerms.deliveryMode ?? ''));
  /** Le volet livraison apparaît dès le paiement sécurisé, et reste visible ensuite (preuves consultables). */
  readonly showDelivery = computed(() => {
    const d = this.d();
    return !!d && (!['PENDING_ACCEPTANCE', 'AWAITING_PAYMENT', 'CANCELLED', 'REFUSED'].includes(d.summary.status) || d.proofs.length > 0);
  });
  readonly noAction = computed(() => ['COMPLETED', 'REFUNDED', 'CANCELLED', 'REFUSED', 'DISPUTED'].includes(this.d()?.summary.status ?? ''));

  private ops = inject(OperationWatcher);
  /** Même clé pour tous les essais d'un même paiement (erreur réseau, double clic) : jamais deux débits. */
  private payKey = newIdempotencyKey();

  constructor() {
    queueMicrotask(() => this.load());
    // Paiement confirmé ou échoué pendant que la page est ouverte : statut de la transaction rechargé.
    effect(() => {
      const f = this.ops.finished();
      if (f?.kind === 'payment' && this.payments().some(p => p.reference === f.reference)) { untracked(() => this.load()); }
    });
    this.http.get<{ methods: string[] }>(`${environment.apiBase}/payments/methods`).subscribe({
      next: m => { this.methods.set(m.methods); this.method = m.methods[0] ?? ''; }, error: () => {}
    });
  }

  load(): void {
    this.http.get<TxDetail>(`${environment.apiBase}/transactions/${this.id()}`).subscribe({
      next: d => this.d.set(d), error: e => this.error.set(errorMessage(e, this.i18n))
    });
    this.http.get<Page<PaymentView>>(`${environment.apiBase}/payments?transactionId=${this.id()}`).subscribe({
      next: p => this.payments.set(p.content), error: () => {}
    });
  }

  d$set(d: TxDetail): void {
    this.error.set(null);
    this.d.set(d);
  }

  openTerms(d: TxDetail): void {
    this.terms = { amount: d.currentTerms.amount, description: d.currentTerms.description,
      deliveryMode: d.currentTerms.deliveryMode, shippingDelayDays: d.currentTerms.shippingDelayDays };
    this.pending.set('terms');
  }

  act(action: string, body: object): void {
    this.run(this.http.post<TxDetail>(`${environment.apiBase}/transactions/${this.id()}/${action}`, body), d => {
      this.d.set(d);
      this.reason = '';
      this.info.set(this.i18n.t('common.done'));
    });
  }

  pay(d: TxDetail): void {
    this.run(this.http.post<PaymentView>(`${environment.apiBase}/payments/transaction`,
      { transactionId: d.summary.id, method: this.method, payerPhone: this.payerPhone.trim() || null, pin: this.pin }, { headers: { 'Idempotency-Key': this.payKey } }), p => {
      this.payKey = newIdempotencyKey();
      this.info.set(p.ussdCode ? this.i18n.t('payment.confirmWithCode', { code: p.ussdCode }) : p.instructions ?? this.i18n.t('payment.initiated'));
      this.load();
      // Résultat annoncé dès que le prestataire répond, y compris si l'utilisateur change de page.
      if (p.status === 'PENDING') { this.ops.watch('payment', p.reference, p.total); }
      // Paiement sur la page de l'opérateur (aucune demande sur le téléphone) : ouverte directement, le bouton
      // « Payer sur la page de l'opérateur » reste dans le tableau des paiements si le navigateur bloque l'ouverture.
      if (p.checkoutUrl) { window.open(p.checkoutUrl, '_blank', 'noopener'); }
    });
  }

  simulate(reference: string, outcome: 'SUCCEEDED' | 'FAILED'): void {
    this.run(this.http.post(`${environment.apiBase}/payments/${reference}/sandbox-simulate`, { outcome }), () => this.load());
  }

  handoverCode(): void {
    this.run(this.http.post<{ code: string }>(`${environment.apiBase}/transactions/${this.id()}/handover-code`, {}),
      r => this.code.set(r.code));
  }

  private run<T>(obs: Observable<T>, ok: (v: T) => void): void {
    this.busy.set(true);
    this.error.set(null);
    this.info.set(null);
    obs.subscribe({
      next: v => { this.busy.set(false); this.pin = ''; this.pending.set(null); ok(v); },
      error: e => { this.busy.set(false); this.pin = ''; this.error.set(errorMessage(e, this.i18n)); this.load(); }
    });
  }
}
