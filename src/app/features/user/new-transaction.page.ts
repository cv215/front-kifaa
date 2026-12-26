import { Component, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { toSignal } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { environment } from '../../../environments/environment';
import { SessionService } from '../../core/session.service';
import { I18nService } from '../../core/i18n.service';
import { errorMessage } from '../../core/api';
import { RecipientView, TxDetail } from '../../core/models';
import { FcfaPipe, TranslatePipe } from '../../shared/pipes';
import { RecipientCheck } from './recipient-check';
import { MethodSelectComponent } from '../../shared/pay-method';
import { DELIVERY_ICONS, DELIVERY_MODES } from '../../shared/delivery-modes';

interface Simulation { ratePercent: number; commissionTotal: number; payerFee: number; payeeFee: number; payerTotal: number; payeeNet: number; clientUnverified?: boolean; supplierUnverified?: boolean; }

/** Création d'une transaction par le client OU le fournisseur, avec récapitulatif des frais avant validation. */
@Component({
  selector: 'kf-new-transaction',
  imports: [ReactiveFormsModule, TranslatePipe, FcfaPipe, RecipientCheck, MethodSelectComponent],
  template: `
    @if (error()) { <div class="alert alert-danger" role="alert">{{ error() }}</div> }
    <div class="grid grid-2">
      <form class="card card-body" [formGroup]="form" (ngSubmit)="confirmStep.set(true)">
        <div class="field">
          <label for="role">{{ 'tx.iAm' | t }}</label>
          <select id="role" formControlName="myRole">
            <option value="CLIENT">{{ 'tx.roles.CLIENT' | t }}</option>
            <option value="SUPPLIER">{{ 'tx.roles.SUPPLIER' | t }}</option>
          </select>
        </div>
        <kf-recipient-check label="tx.counterpartyId" (confirmed)="counterparty.set($event); simulate()" />
        <div class="field">
          <label for="type">{{ 'tx.type' | t }}</label>
          <select id="type" formControlName="type">
            <option value="PURCHASE">{{ 'tx.types.PURCHASE' | t }}</option>
            <option value="SERVICE">{{ 'tx.types.SERVICE' | t }}</option>
          </select>
        </div>
        <div class="field">
          <label for="amount">{{ 'common.amount' | t }} (FCFA)</label>
          <input id="amount" type="number" min="1" formControlName="amount" (change)="simulate()">
        </div>
        <div class="field">
          <label for="desc">{{ 'tx.description' | t }}</label>
          <textarea id="desc" rows="3" formControlName="description"></textarea>
        </div>
        <div class="field">
          <label for="mode">{{ 'tx.deliveryMode' | t }}</label>
          <kf-method-select inputId="mode" label="tx.deliveryMode" placeholder="tx.chooseDelivery" labelKey="tx.delivery." tagKey="proof.modeHint."
                            phIcon="truck" [wrap]="true" [icons]="deliveryIcons" [methods]="deliveryModes"
                            [value]="form.controls.deliveryMode.value" (valueChange)="form.controls.deliveryMode.setValue($event)" />
        </div>
        <div class="field">
          <label for="delay">{{ 'tx.shippingDelay' | t }}</label>
          <input id="delay" type="number" min="0" max="365" formControlName="shippingDelayDays">
        </div>
        <button class="btn btn-primary" type="submit" [disabled]="form.invalid || !counterparty() || !sim()">{{ 'common.continue' | t }}</button>
      </form>

      <div class="card card-body">
        <h2>{{ 'tx.summary' | t }}</h2>
        @if (sim(); as s) {
          <div class="summary">
            <div><span>{{ 'common.amount' | t }}</span><span>{{ form.value.amount ?? 0 | fcfa }}</span></div>
            <div><span>{{ 'pricing.commission' | t }}</span><span>{{ s.commissionTotal | fcfa }}</span></div>
            <div><span>{{ 'tx.clientFee' | t }}</span><span>{{ s.payerFee | fcfa }}</span></div>
            <div><span>{{ 'tx.supplierFee' | t }}</span><span>{{ s.payeeFee | fcfa }}</span></div>
            <div class="total"><span>{{ 'tx.clientPays' | t }}</span><span>{{ s.payerTotal | fcfa }}</span></div>
            <div class="total"><span>{{ 'tx.supplierReceives' | t }}</span><span>{{ s.payeeNet | fcfa }}</span></div>
          </div>
          @if (s.clientUnverified || s.supplierUnverified) {
            <div class="alert alert-info" role="note" style="margin-top:1rem">
              @if (s.clientUnverified) { <div>{{ 'fees.unverifiedClient' | t }}</div> }
              @if (s.supplierUnverified) { <div>{{ 'fees.unverifiedSupplier' | t }}</div> }
            </div>
          } @else if (!counterparty()) {
            <p class="muted" style="margin-top:.75rem">{{ 'fees.previewNeedsCounterparty' | t }}</p>
          }
        } @else if (simError()) {
          <div class="alert alert-warning">{{ simError() }}</div>
        } @else {
          <p class="muted">{{ 'tx.enterAmount' | t }}</p>
        }
        @if (confirmStep()) {
          <div class="alert alert-info" style="margin-top:1rem">{{ 'tx.confirmCreate' | t: { code: counterparty()?.userCode ?? '' } }}</div>
          <div class="d-flex flex-wrap align-items-center gap-2">
            <button class="btn btn-primary" (click)="create()" [disabled]="busy()">{{ 'common.confirm' | t }}</button>
            <button class="btn btn-outline-primary" (click)="confirmStep.set(false)">{{ 'common.cancel' | t }}</button>
          </div>
        }
      </div>
    </div>
  `
})
export class NewTransactionPage {
  private http = inject(HttpClient);
  private router = inject(Router);
  private i18n = inject(I18nService);
  private session = inject(SessionService);
  readonly counterparty = signal<RecipientView | null>(null);
  readonly sim = signal<Simulation | null>(null);
  readonly simError = signal<string | null>(null);
  readonly confirmStep = signal(false);
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);
  readonly form = inject(FormBuilder).nonNullable.group({
    myRole: [(this.session.user()?.activeMode ?? 'CLIENT') as 'CLIENT' | 'SUPPLIER', Validators.required],
    type: ['PURCHASE' as 'PURCHASE' | 'SERVICE', Validators.required],
    amount: [0, [Validators.required, Validators.min(1)]],
    description: ['', [Validators.required, Validators.maxLength(2000)]],
    deliveryMode: ['SUPPLIER_DELIVERY', Validators.required],
    shippingDelayDays: [3, [Validators.required, Validators.min(0), Validators.max(365)]]
  });
  readonly values = toSignal(this.form.valueChanges);
  readonly deliveryModes = DELIVERY_MODES;
  readonly deliveryIcons = DELIVERY_ICONS;
  readonly category = computed(() => {
    const v = this.values() ?? this.form.getRawValue();
    if (v.type === 'SERVICE') { return 'SERVICE_SALE'; }
    return v.myRole === 'SUPPLIER' ? 'PURCHASE_BY_SUPPLIER' : 'PURCHASE_BY_CLIENT';
  });

  constructor() {
    this.form.controls.myRole.valueChanges.subscribe(() => this.simulate());
    this.form.controls.type.valueChanges.subscribe(() => this.simulate());
  }

  simulate(): void {
    this.sim.set(null);
    this.simError.set(null);
    this.confirmStep.set(false);
    const amount = this.form.controls.amount.value;
    if (!amount || amount <= 0) { return; }
    const cp = this.counterparty();
    const v = this.form.getRawValue();
    // Avec l'ID de l'autre partie : frais exacts (tarif « documents non validés » compris) ; sinon tarif général.
    const req = cp
      ? this.http.post<Simulation>(`${environment.apiBase}/transactions/fee-preview`, { myRole: v.myRole, counterpartyCode: cp.userCode, type: v.type, amount })
      : this.http.post<Simulation>(`${environment.apiBase}/public/fees/simulate`, { category: this.category(), amount });
    req.subscribe({
      next: s => this.sim.set(s), error: e => this.simError.set(errorMessage(e, this.i18n))
    });
  }

  create(): void {
    this.busy.set(true);
    this.error.set(null);
    const v = this.form.getRawValue();
    this.http.post<TxDetail>(`${environment.apiBase}/transactions`, { ...v, counterpartyCode: this.counterparty()!.userCode }).subscribe({
      next: d => this.router.navigate(['/app/transactions', d.summary.id]),
      error: e => { this.busy.set(false); this.confirmStep.set(false); this.error.set(errorMessage(e, this.i18n)); }
    });
  }
}
