import { Component, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { environment } from '../../../environments/environment';
import { I18nService } from '../../core/i18n.service';
import { errorMessage, newIdempotencyKey } from '../../core/api';
import { Page, RecipientView } from '../../core/models';
import { DateTimePipe, FcfaPipe, TranslatePipe, fcfa } from '../../shared/pipes';
import { OperationWatcher } from '../../core/operation-watcher.service';
import { UserDataService } from '../../core/user-data.service';
import { SessionService } from '../../core/session.service';
import { RecipientCheck } from './recipient-check';
import { IconComponent } from '../../shared/icon';
import { RevealToggleComponent } from '../../shared/reveal-toggle';

/** Aperçu du moteur financier : MT, p × MT (p selon le type de l'expéditeur), total débité, montant reçu (jamais SP). */
interface Preview { recipientCode: string; amount: number; senderFee: number; recipientFee: number; senderTotal: number; recipientNet: number; ratePercent: string; allowed: boolean; refusalReason: string | null; maxAmount: number; }
interface TransferView { reference: string; direction: 'IN' | 'OUT'; counterpartyCode: string; amount: number; senderFee: number; recipientFee: number; status: string; createdAt: string; }

/** Parcours de transfert du CDC §12 : destinataire vérifié, montant, frais, récapitulatif, PIN, exécution, reçu. */
@Component({
  selector: 'kf-transfer',
  imports: [FormsModule, TranslatePipe, FcfaPipe, DateTimePipe, RecipientCheck, IconComponent, RevealToggleComponent],
  template: `
    @if (error()) { <div class="alert alert-danger" role="alert">{{ error() }}</div> }
    @if (done(); as t) {
      <div class="alert alert-success" role="status">{{ 'transfer.doneFull' | t: { amount: (t.amount | fcfa), to: t.counterpartyCode, ref: t.reference } }}</div>
    }
    <div class="grid grid-2">
      <div class="card card-body">
        <kf-recipient-check (confirmed)="recipient.set($event); preview.set(null)" />
        <div class="field"><label for="amt">{{ 'common.amount' | t }}</label>
          <input id="amt" type="number" min="1" [(ngModel)]="amount" (input)="preview.set(null)"></div>
        <button class="btn btn-outline-primary" (click)="getPreview()" [disabled]="!recipient() || !amount || busy()">{{ 'transfer.computeFees' | t }}</button>
      </div>
      <div class="card card-body">
        <h2>{{ 'tx.summary' | t }}</h2>
        @if (preview(); as p) {
          <div class="summary">
            <div><span>{{ 'transfer.to' | t }}</span><span>{{ recipient()?.displayName }} ({{ p.recipientCode }})</span></div>
            <div><span>{{ 'common.amount' | t }}</span><span>{{ p.amount | fcfa }}</span></div>
            <div><span>{{ 'transfer.feeRate' | t: { p: p.ratePercent } }}</span><span>{{ p.senderFee | fcfa }}</span></div>
            <div class="total"><span>{{ 'transfer.debited' | t }}</span><span>{{ p.senderTotal | fcfa }}</span></div>
            <div class="total"><span>{{ 'transfer.received' | t }}</span><span>{{ p.recipientNet | fcfa }}</span></div>
          </div>
          @if (session.user()?.kycStatus !== 'VERIFIED') { <p class="muted" style="margin-top:.75rem">{{ 'fees.unverifiedTransfer' | t }}</p> }
          @if (!p.allowed) {
            <div class="alert alert-warning refused" role="alert" style="margin-top:1rem">
              @if (p.maxAmount > 0) {
                <span>{{ 'errors.TRANSFER_INSUFFICIENT_BALANCE' | t: { max: (p.maxAmount | fcfa) } }}</span>
                <button type="button" class="btn btn-sm" (click)="useMax(p.maxAmount)">{{ 'transfer.useMax' | t: { max: (p.maxAmount | fcfa) } }}</button>
              } @else { <span>{{ 'errors.TRANSFER_NOTHING_AVAILABLE' | t }}</span> }
            </div>
          } @else {
          <div class="alert alert-warning" style="margin-top:1rem">{{ 'transfer.irreversible' | t }}</div>
          <div class="field"><label for="pin">{{ 'security.pin' | t }}</label>
            <div class="input-icon"><kf-icon name="key" [size]="18" />
              <input id="pin" [type]="showPin() ? 'text' : 'password'" inputmode="numeric" maxlength="6" [(ngModel)]="pin" autocomplete="off" style="letter-spacing:.3em">
              <kf-reveal-toggle [(shown)]="showPin" controls="pin" showKey="security.showPin" hideKey="security.hidePin" /></div></div>
          <button class="btn btn-primary" (click)="execute()" [disabled]="busy() || pin.length < 4">{{ 'transfer.confirm' | t }}</button>
          }
        } @else if (previewError()) {
          <div class="alert alert-warning">{{ previewError() }}</div>
        } @else {
          <p class="muted">{{ 'transfer.fillFirst' | t }}</p>
        }
      </div>
    </div>

    <div class="card card-body table-wrap">
      <h2>{{ 'transfer.history' | t }}</h2>
      @if (list().length === 0) { <p class="muted">{{ 'common.empty' | t }}</p> }
      <table><tbody>
        @for (t of list(); track t.reference) {
          <tr><td>{{ t.createdAt | dt }}</td><td class="mono small">{{ t.reference }}</td>
            <td>{{ (t.direction === 'OUT' ? 'transfer.sentTo' : 'transfer.receivedFrom') | t }} <span class="mono">{{ t.counterpartyCode }}</span></td>
            <td>{{ t.amount | fcfa }}</td></tr>
        }
      </tbody></table>
    </div>
  `
})
export class TransferPage {
  private http = inject(HttpClient);
  private i18n = inject(I18nService);
  private ops = inject(OperationWatcher);
  private data = inject(UserDataService);
  readonly session = inject(SessionService);
  readonly recipient = signal<RecipientView | null>(null);
  readonly preview = signal<Preview | null>(null);
  readonly previewError = signal<string | null>(null);
  readonly done = signal<TransferView | null>(null);
  readonly list = signal<TransferView[]>([]);
  readonly busy = signal(false);
  readonly showPin = signal(false);
  readonly error = signal<string | null>(null);
  amount = 0;
  pin = '';
  private idemKey = newIdempotencyKey();

  constructor() {
    this.loadList();
  }

  loadList(): void {
    this.http.get<Page<TransferView>>(`${environment.apiBase}/transfers?size=20`).subscribe({ next: p => this.list.set(p.content), error: () => {} });
  }

  useMax(max: number): void { this.amount = max; this.getPreview(); }

  getPreview(): void {
    this.previewError.set(null);
    this.done.set(null);
    this.idemKey = newIdempotencyKey();
    this.http.post<Preview>(`${environment.apiBase}/transfers/preview`, { recipientCode: this.recipient()!.userCode, amount: this.amount })
      .subscribe({ next: p => this.preview.set(p), error: e => this.previewError.set(errorMessage(e, this.i18n)) });
  }

  execute(): void {
    this.busy.set(true);
    this.error.set(null);
    this.http.post<TransferView>(`${environment.apiBase}/transfers`,
      { recipientCode: this.recipient()!.userCode, amount: this.amount, pin: this.pin },
      { headers: { 'Idempotency-Key': this.idemKey } }).subscribe({
      next: t => {
        this.busy.set(false); this.done.set(t); this.preview.set(null); this.pin = ''; this.idemKey = newIdempotencyKey(); this.loadList();
        this.data.refresh(); // solde affiché dans le menu
        this.ops.show('success', this.i18n.t('ops.transfer.okTitle'),
          this.i18n.t('transfer.doneFull', { amount: fcfa(t.amount, this.i18n.lang()), to: t.counterpartyCode, ref: t.reference }), '/app/wallet');
      },
      error: e => { this.busy.set(false); this.pin = ''; this.error.set(errorMessage(e, this.i18n)); }
    });
  }
}
