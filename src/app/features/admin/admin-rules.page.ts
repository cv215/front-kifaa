import { Component, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { environment } from '../../../environments/environment';
import { SessionService } from '../../core/session.service';
import { I18nService } from '../../core/i18n.service';
import { errorMessage } from '../../core/api';
import { DateTimePipe, TranslatePipe } from '../../shared/pipes';
import { ConfirmDialogComponent } from '../../shared/confirm-dialog';
import { statusTone } from './admin-ui';

interface CommissionRule { id: number; category: string; labelFr: string; labelEn: string; version: number; ratePercent: number;
  payerSharePct: number | null; payeeSharePct: number | null; roundingMode: string | null; status: string; note: string | null;
  effectiveFrom: string | null; }
interface FeeRule { id: number; operation: string; method: string; version: number; fixedAmount: number; ratePercent: number;
  minAmount: number | null; maxAmount: number | null; roundingMode: string | null; status: string; effectiveFrom: string | null; }

/** Action directe du super administrateur, confirmée dans une fenêtre. */
interface PendingAction { kind: 'commission'; action: 'activate' | 'deactivate' | 'delete'; id: number; label: string; reactivate: boolean;
  /** Blocage d'une version encore en attente (la règle en vigueur ne change pas). */
  pendingBlock: boolean; }

/**
 * Commissions et frais. Administrateurs : toute nouvelle valeur est créée « en attente » puis activée après approbation
 * par une seconde personne. Super administrateur : activation, modification, désactivation et réactivation directes
 * (tracées dans le journal d'audit). Les transactions passées ne sont jamais recalculées.
 */
@Component({
  selector: 'kf-admin-rules',
  imports: [FormsModule, RouterLink, TranslatePipe, DateTimePipe, ConfirmDialogComponent],
  template: `
    <div class="alert alert-info">{{ (isSuper ? 'admin.rulesExplainSuper' : 'admin.rulesExplain') | t }}</div>
    @if (error()) { <div class="alert alert-danger" role="alert">{{ error() }}</div> }
    @if (info()) { <div class="alert alert-success" role="status">{{ info() }}</div> }

    <div class="panel table-wrap">
      <header class="panel-head"><div><h3>{{ 'admin.commissionRules' | t }}</h3></div></header>
      <table class="adm-table">
        <thead><tr><th>{{ 'admin.category' | t }}</th><th>v</th><th>{{ 'pricing.rate' | t }}</th><th>{{ 'pricing.split' | t }}</th>
          <th>{{ 'admin.rounding' | t }}</th><th>{{ 'common.status' | t }}</th><th>{{ 'admin.effective' | t }}</th><th></th></tr></thead>
        <tbody>
          @for (r of rules(); track r.id) {
            <tr><td><strong>{{ r.category }}</strong><div class="small muted">{{ i18n.lang() === 'fr' ? r.labelFr : r.labelEn }}</div>
                @if (r.note) { <div class="hint">{{ r.note }}</div> }</td>
              <td>{{ r.version }}</td><td>{{ r.ratePercent }} %</td>
              <td>@if (hasSplit(r)) { {{ r.payerSharePct }} / {{ r.payeeSharePct }} } @else { <span class="pill" data-tone="amber">{{ 'admin.splitMissing' | t }}</span> }</td>
              <td>{{ r.roundingMode ?? '—' }}</td>
              <td><span class="pill" [attr.data-tone]="statusTone(r.status)">{{ 'admin.ruleStatus.' + r.status | t }}</span></td>
              <td>{{ r.effectiveFrom | dt }}</td>
              <td class="acts">
                @if (isTransfer(r)) {
                  <span class="pill" data-tone="neutral" [attr.title]="'admin.transferRulesReplaced' | t">{{ 'admin.replacedByFinance' | t }}</span>
                } @else if (isSuper) {
                  @if (r.status !== 'ACTIVE' && hasSplit(r)) {
                    <button class="btn btn-sm btn-primary" (click)="ask('commission', 'activate', r.id, r.category + ' v' + r.version, r.status === 'RETIRED')">
                      {{ (r.status === 'RETIRED' ? 'admin.reactivate' : 'admin.activate') | t }}</button>
                  }
                  @if (hasSplit(r)) {
                    <button class="btn btn-sm btn-outline-primary" (click)="prefill(r)">{{ 'admin.modify' | t }}</button>
                  } @else {
                    <button class="btn btn-sm btn-outline-primary" (click)="prefill(r)" [attr.title]="'admin.defineSplitHint' | t">{{ 'admin.defineSplit' | t }}</button>
                  }
                  @if (r.status !== 'RETIRED') {
                    <button class="btn btn-sm btn-danger" (click)="ask('commission', 'deactivate', r.id, r.category + ' v' + r.version, false, r.status !== 'ACTIVE')">
                      {{ (r.status === 'ACTIVE' ? 'admin.deactivate' : 'admin.block') | t }}</button>
                  }
                  @if (r.status !== 'ACTIVE') {
                    <button class="btn btn-sm btn-outline-primary danger-txt" (click)="ask('commission', 'delete', r.id, r.category + ' v' + r.version, false)"
                            [attr.title]="'admin.deleteRuleHint' | t">{{ 'admin.deleteRule' | t }}</button>
                  }
                } @else if (r.status === 'PENDING_VALIDATION' && canRequest) {
                  @if (hasSplit(r)) {
                    <button class="btn btn-sm btn-outline-primary" (click)="requestActivation('ACTIVATE_COMMISSION_RULE', r.id)">{{ 'admin.requestActivation' | t }}</button>
                  } @else {
                    <button class="btn btn-sm btn-outline-primary" (click)="prefill(r)" [attr.title]="'admin.defineSplitHint' | t">{{ 'admin.defineSplit' | t }}</button>
                  }
                }
              </td></tr>
          }
        </tbody>
      </table>
    </div>

    @if (canRequest || isSuper) {
      <div class="panel" id="new-commission">
        <header class="panel-head"><div><h3>{{ 'admin.newCommissionVersion' | t }}</h3></div></header>
        <div class="grid grid-3">
          <div class="field"><label for="cc">{{ 'admin.category' | t }}</label>
            <select id="cc" [(ngModel)]="c.category">@for (k of categories; track k) { <option [value]="k">{{ k }}</option> }</select></div>
          <div class="field"><label for="cr">{{ 'pricing.rate' | t }} (%)</label><input id="cr" type="number" step="0.0001" min="0" max="100" [(ngModel)]="c.ratePercent"></div>
          <div class="field"><label for="crm">{{ 'admin.rounding' | t }}</label>
            <select id="crm" [(ngModel)]="c.roundingMode"><option value="">{{ 'admin.noRounding' | t }}</option>
              @for (m of roundings; track m) { <option [value]="m">{{ m }}</option> }</select></div>
          <div class="field"><label for="cp">{{ 'admin.payerShare' | t }} (%)</label><input id="cp" type="number" min="0" max="100" [(ngModel)]="c.payerSharePct"></div>
          <div class="field"><label for="ce">{{ 'admin.payeeShare' | t }} (%)</label><input id="ce" type="number" min="0" max="100" [(ngModel)]="c.payeeSharePct"></div>
        </div>
        <div class="grid grid-2">
          <div class="field"><label for="lf">{{ 'admin.labelFr' | t }}</label><input id="lf" [(ngModel)]="c.labelFr"></div>
          <div class="field"><label for="le">{{ 'admin.labelEn' | t }}</label><input id="le" [(ngModel)]="c.labelEn"></div>
        </div>
        <div class="field"><label for="cn">{{ 'admin.note' | t }}</label><input id="cn" [(ngModel)]="c.note"></div>
        @if (!splitOk()) { <p class="hint" style="color:var(--red-700)">{{ 'admin.splitMustTotal' | t }}</p> }
        <div class="kf-row">
          @if (isSuper) {
            <button class="btn btn-primary" (click)="createCommission(true)" [disabled]="busy() || !commissionOk()">{{ 'admin.saveAndActivate' | t }}</button>
            <button class="btn btn-outline-primary" (click)="createCommission(false)" [disabled]="busy() || !commissionOk()">{{ 'admin.createDraft' | t }}</button>
          } @else {
            <button class="btn btn-primary" (click)="createCommission(false)" [disabled]="busy() || !commissionOk()">{{ 'admin.createDraft' | t }}</button>
          }
        </div>
      </div>
    }

    <div class="panel table-wrap" id="fees">
      <header class="panel-head"><div><h3>{{ 'admin.feeRules' | t }}</h3><p>{{ 'admin.feeRulesReplaced' | t }}</p></div>
        <a class="btn btn-sm btn-outline-primary" routerLink="/admin/finance">{{ 'finance.title' | t }}</a></header>
      <table class="adm-table">
        <thead><tr><th>{{ 'admin.operation' | t }}</th><th>{{ 'payment.method' | t }}</th><th>v</th><th>{{ 'admin.fixed' | t }}</th>
          <th>{{ 'pricing.rate' | t }}</th><th>min / max</th><th>{{ 'common.status' | t }}</th></tr></thead>
        <tbody>
          @for (f of fees(); track f.id) {
            <tr><td>{{ f.operation }}</td><td>{{ f.method }}</td><td>{{ f.version }}</td><td>{{ f.fixedAmount }}</td><td>{{ f.ratePercent }} %</td>
              <td>{{ f.minAmount ?? '—' }} / {{ f.maxAmount ?? '—' }}</td>
              <td><span class="pill" [attr.data-tone]="statusTone(f.status)">{{ 'admin.ruleStatus.' + f.status | t }}</span></td></tr>
          } @empty { <tr><td class="muted" colspan="7">{{ 'admin.noFeeRules' | t }}</td></tr> }
        </tbody>
      </table>
    </div>

    <kf-confirm-dialog [open]="!!pending()" [tone]="pending()?.action === 'activate' ? 'primary' : 'danger'"
                       [icon]="pending()?.action === 'delete' ? 'trash' : pending()?.action === 'deactivate' ? 'alert' : 'check'" [busy]="busy()"
                       [heading]="(pending()?.action === 'delete' ? 'admin.confirmDeleteRuleTitle' : pending()?.pendingBlock ? 'admin.confirmBlockTitle' : pending()?.action === 'deactivate' ? 'admin.confirmDeactivateTitle' : pending()?.reactivate ? 'admin.confirmReactivateTitle' : 'admin.confirmActivateTitle') | t"
                       [confirmLabel]="(pending()?.action === 'delete' ? 'admin.deleteRule' : pending()?.pendingBlock ? 'admin.block' : pending()?.action === 'deactivate' ? 'admin.deactivate' : pending()?.reactivate ? 'admin.reactivate' : 'admin.activate') | t"
                       [cancelLabel]="'common.cancel' | t" (confirmed)="runPending()" (cancelled)="pending.set(null)">
      @if (pending(); as a) {
        <p><strong>{{ a.label }}</strong></p>
        <p>{{ (a.action === 'delete' ? 'admin.confirmDeleteRuleText' : a.pendingBlock ? 'admin.confirmBlockText' : a.action === 'deactivate' ? 'admin.confirmDeactivateText' : 'admin.confirmActivateText') | t }}</p>
        @if (a.action !== 'delete') { <p class="small muted">{{ 'admin.liveNote' | t }}</p> }
      }
    </kf-confirm-dialog>
  `,
  styles: `
    .acts { white-space: nowrap; }
    .acts .btn + .btn { margin-left: .4rem; }
    .kf-row { display: flex; flex-wrap: wrap; gap: .6rem; }
  `
})
export class AdminRulesPage {
  readonly statusTone = statusTone;
  readonly i18n = inject(I18nService);
  private http = inject(HttpClient);
  private session = inject(SessionService);
  readonly canRequest = this.session.hasPermission('CONFIG_REQUEST');
  /** Le super administrateur agit directement, sans seconde approbation. */
  readonly isSuper = this.session.user()?.roles.includes('SUPER_ADMIN') ?? false;
  /** Les commissions de transfert relèvent désormais de la « Configuration financière » (Super Admin). */
  readonly categories: string[] = ['PURCHASE_BY_CLIENT', 'PURCHASE_BY_SUPPLIER', 'PURCHASE_BY_INDIVIDUAL', 'SERVICE_SALE'];
  readonly roundings = ['HALF_UP', 'HALF_EVEN', 'UP', 'DOWN', 'CEILING', 'FLOOR'];
  readonly rules = signal<CommissionRule[]>([]);
  readonly fees = signal<FeeRule[]>([]);
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);
  readonly info = signal<string | null>(null);
  readonly pending = signal<PendingAction | null>(null);
  c = { category: 'PURCHASE_BY_SUPPLIER', labelFr: '', labelEn: '', ratePercent: 0, payerSharePct: 50, payeeSharePct: 50, roundingMode: '', note: '' };

  constructor() {
    this.load();
  }

  load(): void {
    this.http.get<CommissionRule[]>(`${environment.apiBase}/admin/commission-rules`).subscribe({ next: r => this.rules.set(r), error: e => this.error.set(errorMessage(e, this.i18n)) });
    this.http.get<FeeRule[]>(`${environment.apiBase}/admin/fee-rules`).subscribe({ next: r => this.fees.set(r), error: () => {} });
  }

  isTransfer(r: CommissionRule): boolean {
    return r.category.startsWith('TRANSFER_');
  }

  hasSplit(r: CommissionRule): boolean {
    return r.payerSharePct != null && r.payeeSharePct != null;
  }

  splitOk(): boolean {
    return this.c.payerSharePct != null && this.c.payeeSharePct != null && Number(this.c.payerSharePct) + Number(this.c.payeeSharePct) === 100;
  }

  commissionOk(): boolean {
    return !!this.c.labelFr && !!this.c.labelEn && this.splitOk() && this.c.ratePercent != null;
  }

  /** Formulaire prérempli avec la règle choisie : on ajuste puis on enregistre une nouvelle version. */
  prefill(r: CommissionRule): void {
    if (!this.categories.includes(r.category)) { this.categories.push(r.category); }
    this.c = { category: r.category, labelFr: r.labelFr, labelEn: r.labelEn, ratePercent: Number(r.ratePercent),
      payerSharePct: r.payerSharePct != null ? Number(r.payerSharePct) : 50, payeeSharePct: r.payeeSharePct != null ? Number(r.payeeSharePct) : 50,
      roundingMode: r.roundingMode ?? '', note: '' };
    this.info.set(this.i18n.t(this.isSuper ? 'admin.prefilledSuper' : 'admin.prefilled', { category: r.category }));
    this.error.set(null);
    document.getElementById('new-commission')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  createCommission(activateNow: boolean): void {
    this.post(`${environment.apiBase}/admin/commission-rules`, { ...this.c, activateNow }, activateNow ? 'admin.savedActive' : this.isSuper ? 'admin.draftCreatedSuper' : 'admin.draftCreated');
  }

  requestActivation(changeType: string, targetId: number): void {
    this.post(`${environment.apiBase}/admin/config-changes`, { changeType, targetId }, 'admin.requestSent');
  }

  ask(kind: 'commission', action: 'activate' | 'deactivate' | 'delete', id: number, label: string, reactivate: boolean, pendingBlock = false): void {
    this.error.set(null);
    this.info.set(null);
    this.pending.set({ kind, action, id, label, reactivate, pendingBlock });
  }

  runPending(): void {
    const a = this.pending();
    if (!a) { return; }
    const path = 'commission-rules';
    if (a.action === 'delete') {
      this.busy.set(true);
      this.http.delete(`${environment.apiBase}/admin/${path}/${a.id}`).subscribe({
        next: () => { this.busy.set(false); this.pending.set(null); this.info.set(this.i18n.t('admin.ruleDeleted')); this.load(); },
        error: e => { this.busy.set(false); this.pending.set(null); this.error.set(errorMessage(e, this.i18n)); }
      });
      return;
    }
    const ok = a.pendingBlock ? 'admin.ruleBlocked' : a.action === 'deactivate' ? 'admin.deactivated' : a.reactivate ? 'admin.reactivated' : 'admin.activated';
    this.post(`${environment.apiBase}/admin/${path}/${a.id}/${a.action}`, {}, ok, () => this.pending.set(null));
  }

  private post(url: string, body: object, okKey: string, done?: () => void): void {
    this.busy.set(true);
    this.error.set(null);
    this.info.set(null);
    this.http.post(url, body).subscribe({
      next: () => { this.busy.set(false); done?.(); this.info.set(this.i18n.t(okKey)); this.load(); },
      error: e => { this.busy.set(false); done?.(); this.error.set(errorMessage(e, this.i18n)); }
    });
  }
}
