import { Component, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { environment } from '../../../environments/environment';
import { I18nService } from '../../core/i18n.service';
import { errorMessage } from '../../core/api';
import { DisputeView, Page } from '../../core/models';
import { DateTimePipe, FcfaPipe, TranslatePipe } from '../../shared/pipes';
import { IconComponent } from '../../shared/icon';

interface DisputeRow { dispute: DisputeView; transactionId: number; transactionReference: string; blockedAmount: number;
  supplierNet: number; commissionTotal: number; }

/**
 * Décision motivée de l'agent de litiges. Aucune règle automatique de remboursement (CDC §12) :
 * l'agent saisit la répartition, qui doit égaler exactement le montant bloqué.
 */
import { TxMessagesComponent } from '../user/tx-messages';
import { DeliveryProofsComponent } from '../user/delivery-proofs';
import { DeliveryArrivalComponent } from '../user/delivery-arrival';
@Component({
  selector: 'kf-admin-disputes',
  imports: [FormsModule, TranslatePipe, FcfaPipe, DateTimePipe, IconComponent, TxMessagesComponent, DeliveryProofsComponent, DeliveryArrivalComponent],
  template: `
    @if (error()) { <div class="alert alert-danger">{{ error() }}</div> }
    @for (r of page()?.content ?? []; track r.dispute.id) {
      <article class="panel dispute" [class.open]="editing() === r.dispute.id">
        <header class="d-head">
          <span class="d-ico"><kf-icon name="scale" [size]="20" /></span>
          <div class="d-title"><h3>{{ 'admin.disputeNo' | t: { id: r.dispute.id } }} · <span class="ref">{{ r.transactionReference }}</span></h3>
            <small>{{ 'dispute.openedBy' | t }} <span class="mono">{{ r.dispute.openedBy }}</span> · {{ r.dispute.createdAt | dt }}</small></div>
          <span class="pill" data-tone="red">{{ 'tx.status.DISPUTED' | t }}</span>
        </header>
        <blockquote class="reason">{{ r.dispute.reason }}</blockquote>
        <div class="kv">
          <div><span>{{ 'admin.blocked' | t }}</span><strong>{{ r.blockedAmount | fcfa }}</strong></div>
          <div><span>{{ 'tx.supplierReceives' | t }}</span><strong>{{ r.supplierNet | fcfa }}</strong></div>
          <div><span>{{ 'pricing.commission' | t }}</span><strong>{{ r.commissionTotal | fcfa }}</strong></div>
        </div>
        @if (editing() === r.dispute.id) {
          <div class="decision">
            <div class="grid grid-2">
              <div class="field"><label for="dt">{{ 'dispute.decision' | t }}</label>
                <select id="dt" [(ngModel)]="form.decisionType">
                  @for (t of types; track t) { <option [value]="t">{{ 'dispute.types.' + t | t }}</option> }
                </select></div>
              <div class="field"><label for="cr">{{ 'dispute.clientRefund' | t }}</label><input id="cr" type="number" min="0" [(ngModel)]="form.clientRefund"></div>
              <div class="field"><label for="sa">{{ 'dispute.supplierAmount' | t }}</label><input id="sa" type="number" min="0" [(ngModel)]="form.supplierAmount"></div>
              <div class="field"><label for="pa">{{ 'dispute.platformAmount' | t }}</label><input id="pa" type="number" min="0" [(ngModel)]="form.platformAmount"></div>
            </div>
            <div class="split-meter" [class.ok]="sum() === r.blockedAmount">
              <span class="sm-bar"><span [style.width.%]="r.blockedAmount ? Math.min(100, sum() / r.blockedAmount * 100) : 0"></span></span>
              <span>{{ sum() | fcfa }} / {{ r.blockedAmount | fcfa }}</span>
            </div>
            <div class="field"><label for="rs">{{ 'dispute.reasoning' | t }}</label><textarea id="rs" rows="3" [(ngModel)]="form.reason"></textarea></div>
            @if (sum() !== r.blockedAmount) { <div class="alert alert-warning">{{ 'admin.splitMustEqual' | t: { total: (r.blockedAmount | fcfa), sum: (sum() | fcfa) } }}</div> }
            <div class="actions-row">
              <button class="btn btn-outline-primary" (click)="editing.set(null)">{{ 'common.cancel' | t }}</button>
              <button class="btn btn-primary" (click)="decide(r)" [disabled]="busy() || sum() !== r.blockedAmount || !form.reason">{{ 'common.confirm' | t }}</button>
            </div>
          </div>
        } @else {
          <div class="actions-row">
            <button class="btn btn-outline-primary" (click)="toggleChat(r.transactionId)" [attr.aria-expanded]="chatOpen() === r.transactionId">
              <kf-icon name="send" [size]="16" />{{ (chatOpen() === r.transactionId ? 'admin.hideMessages' : 'admin.showMessages') | t }}</button>
            <button class="btn btn-outline-primary" (click)="toggleProofs(r.transactionId)" [attr.aria-expanded]="proofsOpen() === r.transactionId">
              <kf-icon name="image" [size]="16" />{{ (proofsOpen() === r.transactionId ? 'admin.hideProofs' : 'admin.showProofs') | t }}</button>
            <button class="btn btn-dark" (click)="edit(r)"><kf-icon name="scale" [size]="16" />{{ 'admin.decide' | t }}</button></div>
        }
        @if (proofsOpen() === r.transactionId) {
          <div class="chat-wrap"><kf-delivery-arrival [txId]="r.transactionId" [staff]="true" /><kf-delivery-proofs [txId]="r.transactionId" /></div>
        }
        @if (chatOpen() === r.transactionId) {
          <div class="chat-wrap"><kf-tx-messages [txId]="r.transactionId" [readOnly]="true" [counterpartyName]="r.transactionReference" /></div>
        }
      </article>
    } @empty {
      <section class="panel"><div class="empty-state"><kf-icon name="check" [size]="22" /><strong>{{ page() ? ('admin.noDispute' | t) : ('admin.loading' | t) }}</strong></div></section>
    }
  `,
  styles: `
    .dispute { border-left: 3px solid #dc3545; }
    .chat-wrap { margin-top: 1rem; }
    .d-head { display: flex; align-items: flex-start; gap: .85rem; margin-bottom: .9rem; }
    .d-ico { width: 42px; height: 42px; border-radius: 12px; display: grid; place-items: center; flex: none; background: var(--red-50); color: var(--red-700); }
    .d-title { flex: 1; min-width: 0; }
    .d-title h3 { margin: 0; font-size: 1rem; }
    .d-title small { color: var(--ink-600); font-size: .78rem; }
    .ref { font-variant-numeric: tabular-nums; color: var(--brand); }
    .reason { margin: 0 0 1rem; padding: .8rem 1rem; border-radius: 10px; background: var(--bg); border-left: 3px solid var(--line); color: var(--ink-800); font-size: .88rem; }
    .decision { margin-top: 1.2rem; padding-top: 1.2rem; border-top: 1px dashed var(--line); }
    .split-meter { display: flex; align-items: center; gap: .8rem; margin: .2rem 0 1rem; font-size: .8rem; font-weight: 600; color: var(--amber-700); }
    .split-meter.ok { color: var(--brand); }
    .sm-bar { flex: 1; height: 8px; border-radius: 999px; background: var(--bg); overflow: hidden; }
    .sm-bar span { display: block; height: 100%; border-radius: 999px; background: currentColor; transition: width .25s; }
    .actions-row { display: flex; justify-content: flex-end; gap: .6rem; margin-top: 1rem; }
  `
})
export class AdminDisputesPage {
  readonly Math = Math;
  private http = inject(HttpClient);
  private i18n = inject(I18nService);
  readonly chatOpen = signal<number | null>(null);
  readonly proofsOpen = signal<number | null>(null);
  readonly types = ['RELEASE_TO_SUPPLIER', 'FULL_REFUND', 'PARTIAL_REFUND', 'OTHER_AGREEMENT'];
  readonly page = signal<Page<DisputeRow> | null>(null);
  readonly editing = signal<number | null>(null);
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);
  form = { decisionType: 'PARTIAL_REFUND', clientRefund: 0, supplierAmount: 0, platformAmount: 0, reason: '' };

  constructor() {
    this.load();
  }

  sum(): number {
    return (Number(this.form.clientRefund) || 0) + (Number(this.form.supplierAmount) || 0) + (Number(this.form.platformAmount) || 0);
  }

  load(): void {
    this.http.get<Page<DisputeRow>>(`${environment.apiBase}/admin/disputes`)
      .subscribe({ next: p => this.page.set(p), error: e => this.error.set(errorMessage(e, this.i18n)) });
  }

  toggleProofs(txId: number): void {
    this.proofsOpen.set(this.proofsOpen() === txId ? null : txId);
  }

  toggleChat(txId: number): void {
    this.chatOpen.set(this.chatOpen() === txId ? null : txId);
  }

  edit(r: DisputeRow): void {
    this.form = { decisionType: 'PARTIAL_REFUND', clientRefund: 0, supplierAmount: 0, platformAmount: 0, reason: '' };
    this.editing.set(r.dispute.id);
  }

  decide(r: DisputeRow): void {
    this.busy.set(true);
    this.error.set(null);
    this.http.post(`${environment.apiBase}/admin/disputes/${r.dispute.id}/decision`, this.form).subscribe({
      next: () => { this.busy.set(false); this.editing.set(null); this.load(); },
      error: e => { this.busy.set(false); this.error.set(errorMessage(e, this.i18n)); }
    });
  }
}
