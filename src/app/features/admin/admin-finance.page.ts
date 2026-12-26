import { Component, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { environment } from '../../../environments/environment';
import { SessionService } from '../../core/session.service';
import { I18nService } from '../../core/i18n.service';
import { errorMessage } from '../../core/api';
import { DateTimePipe, FcfaPipe, TranslatePipe } from '../../shared/pipes';
import { ConfirmDialogComponent } from '../../shared/confirm-dialog';
import { IconComponent } from '../../shared/icon';
import { statusTone } from './admin-ui';
import { PlatformTreasuryComponent } from './platform-treasury';

interface RuleVersion {
  id: number; version: number; status: string;
  depositCommissionPercent: number; withdrawalDeductionPercent: number; transferCommissionPercent: number;
  transferRateClient: number | null; transferRateSupplier: number | null; businessTransferMode: string; transferRateBusiness: number | null;
  transferConditionConfirmed: boolean; roundingMode: string | null; notes: string | null; previousVersionId: number | null;
  missing: string[]; editable: boolean; createdBy: number | null; createdAt: string; submittedAt: string | null;
  approvedBy: number | null; approvedAt: string | null; activatedBy: number | null; activatedAt: string | null;
  rejectedBy: number | null; rejectedAt: string | null; rejectionReason: string | null; supersededAt: string | null; updatedAt: string;
}
interface RuleEvent { id: number; versionId: number; action: string; actorUserId: number | null; fromStatus: string | null; toStatus: string | null; details: string | null; createdAt: string; }
type Op = Record<string, string | number | null>;
type Action = 'submit' | 'approve' | 'reject' | 'activate';

/**
 * « Configuration financière et règles de transactions » : versions des règles du moteur financier, paramètres
 * administrables (taux p par type d'utilisateur, configuration Entreprise, arrondi), cycle d'approbation, historique,
 * journal financier et solde administratif (SA). Écriture réservée au Super Admin ; rien ne s'active automatiquement.
 */
@Component({
  selector: 'kf-admin-finance',
  imports: [FormsModule, TranslatePipe, DateTimePipe, FcfaPipe, ConfirmDialogComponent, IconComponent, PlatformTreasuryComponent],
  template: `
    @if (error()) { <div class="alert alert-danger" role="alert">{{ error() }}</div> }
    @if (info()) { <div class="alert alert-success" role="status">{{ info() }}</div> }
    @if (isSuper) { <kf-platform-treasury /> }

    @if (active(); as a) {
      <section class="band ok">
        <span class="b-ico"><kf-icon name="shield" [size]="22" /></span>
        <div><strong>{{ 'finance.activeVersion' | t: { v: a.version } }}</strong>
          <span>{{ 'finance.activeSince' | t }} {{ a.activatedAt | dt }}</span></div>
        @if (isSuper && sa() !== null) {
          <div class="b-num"><span>{{ 'finance.sa' | t }}</span><strong>{{ sa()! | fcfa }}</strong></div>
        }
      </section>
    } @else if (loaded()) {
      <section class="band ko" role="alert">
        <span class="b-ico"><kf-icon name="alert" [size]="22" /></span>
        <div><strong>{{ 'finance.noActive' | t }}</strong><span>{{ 'finance.noActiveText' | t }}</span></div>
      </section>
    }

    <section class="panel">
      <header class="panel-head"><div><h3>{{ 'finance.formulas' | t }}</h3><p>{{ 'finance.formulasSub' | t }}</p></div></header>
      <div class="formulas">
        <article><h4>{{ 'finance.deposit' | t }}</h4>
          <code>CP = 0</code><code>SD = SD + {{ 'finance.depositAmount' | t }}</code><code>SP = SP + {{ 'finance.afterProvider' | t }}</code></article>
        <article><h4>{{ 'finance.withdrawal' | t }}</h4>
          <code>MR = MP − {{ 'finance.providerFee' | t }}</code>
          <code>A : SP − MR &lt; 0 → {{ 'finance.refused' | t }}</code>
          <code>B : SD = SD − (MR + 1/100 × SD) ; SP = SP − MR ; CP = SP − SD {{ 'finance.ifPositive' | t }}</code>
          <code>C : SP − MR = 0 → SD = 0 ; SP = 0 ; CP = 0</code></article>
        <article><h4>{{ 'finance.transfer' | t }}</h4>
          <code>{{ 'finance.debitedSender' | t }} = MT + p × MT</code><code>SDR = SDR + MT ; SPR = SPR + MT</code>
          <code>CP = 1,5/100 × MT ; SA = SA + CP</code><code>SPf − (MT + p × MT) ≤ 0 → {{ 'finance.refused' | t }}</code></article>
      </div>
    </section>

    <section class="panel table-wrap">
      <header class="panel-head"><div><h3>{{ 'finance.versions' | t }}</h3><p>{{ 'finance.versionsSub' | t }}</p></div>
        @if (isSuper) { <button class="btn btn-sm btn-primary" (click)="createDraft()" [disabled]="busy()"><kf-icon name="plus" [size]="15" />{{ 'finance.newVersion' | t }}</button> }
      </header>
      <table class="adm-table">
        <thead><tr><th>v</th><th>{{ 'common.status' | t }}</th><th>p {{ 'finance.client' | t }}</th><th>p {{ 'finance.supplier' | t }}</th>
          <th>{{ 'finance.business' | t }}</th><th>{{ 'finance.condition' | t }}</th><th>{{ 'admin.rounding' | t }}</th><th>{{ 'finance.decisions' | t }}</th><th></th></tr></thead>
        <tbody>
          @for (v of versions(); track v.id) {
            <tr [class.sel]="editing()?.id === v.id">
              <td><strong>{{ v.version }}</strong></td>
              <td><span class="pill" [attr.data-tone]="statusTone(v.status)">{{ 'finance.status.' + v.status | t }}</span>
                @if (v.missing.length) { <div class="hint">{{ 'finance.missing' | t }} : @for (m of v.missing; track m; let last = $last) { {{ 'finance.req.' + m | t }}@if (!last) {, } }</div> }</td>
              <td>{{ pct(v.transferRateClient) }}</td><td>{{ pct(v.transferRateSupplier) }}</td>
              <td>{{ 'finance.bizMode.' + v.businessTransferMode | t }}@if (v.businessTransferMode === 'RATE') { · {{ pct(v.transferRateBusiness) }} }</td>
              <td>{{ (v.transferConditionConfirmed ? 'finance.yes' : 'finance.no') | t }}</td>
              <td>{{ v.roundingMode ? ('finance.round.' + v.roundingMode | t) : '—' }}</td>
              <td class="small">
                @if (v.approvedAt) { <div>{{ 'finance.approvedBy' | t: { id: v.approvedBy ?? '—' } }} · {{ v.approvedAt | dt }}</div> }
                @if (v.activatedAt) { <div>{{ 'finance.activatedAt' | t }} {{ v.activatedAt | dt }}</div> }
                @if (v.supersededAt) { <div>{{ 'finance.supersededAt' | t }} {{ v.supersededAt | dt }}</div> }
                @if (v.rejectedAt) { <div>{{ 'finance.rejectedAt' | t }} {{ v.rejectedAt | dt }} — {{ v.rejectionReason }}</div> }
              </td>
              <td class="acts">
                @if (isSuper) {
                  @if (v.editable) { <button class="btn btn-sm btn-outline-primary" (click)="edit(v)">{{ 'admin.modify' | t }}</button> }
                  @if (v.status === 'DRAFT') { <button class="btn btn-sm btn-outline-primary" (click)="ask('submit', v)">{{ 'finance.submit' | t }}</button> }
                  @if (v.status === 'PENDING_APPROVAL') { <button class="btn btn-sm btn-primary" (click)="ask('approve', v)" [disabled]="v.missing.length > 0">{{ 'finance.approve' | t }}</button> }
                  @if (v.status === 'APPROVED') { <button class="btn btn-sm btn-primary" (click)="ask('activate', v)">{{ 'finance.activate' | t }}</button> }
                  @if (v.status === 'DRAFT' || v.status === 'PENDING_APPROVAL' || v.status === 'APPROVED') {
                    <button class="btn btn-sm btn-danger" (click)="ask('reject', v)">{{ 'finance.reject' | t }}</button> }
                }
              </td>
            </tr>
          } @empty { <tr><td colspan="9" class="muted">{{ 'admin.loading' | t }}</td></tr> }
        </tbody>
      </table>
    </section>

    @if (editing(); as v) {
      <section class="panel" id="fin-edit">
        <header class="panel-head"><div><h3>{{ 'finance.editTitle' | t: { v: v.version } }}</h3><p>{{ 'finance.editSub' | t }}</p></div></header>
        <div class="grid grid-3">
          <div class="field"><label for="rc">{{ 'finance.rateFor' | t: { type: ('finance.client' | t) } }}</label>
            <select id="rc" [(ngModel)]="form.transferRateClient"><option [ngValue]="null">—</option>@for (r of rates; track r) { <option [ngValue]="r">{{ r }} %</option> }</select></div>
          <div class="field"><label for="rs">{{ 'finance.rateFor' | t: { type: ('finance.supplier' | t) } }}</label>
            <select id="rs" [(ngModel)]="form.transferRateSupplier"><option [ngValue]="null">—</option>@for (r of rates; track r) { <option [ngValue]="r">{{ r }} %</option> }</select></div>
          <div class="field"><label for="rr">{{ 'admin.rounding' | t }}</label>
            <select id="rr" [(ngModel)]="form.roundingMode"><option [ngValue]="null">—</option>@for (m of roundings; track m) { <option [ngValue]="m">{{ 'finance.round.' + m | t }}</option> }</select></div>
          <div class="field"><label for="bm">{{ 'finance.business' | t }}</label>
            <select id="bm" [(ngModel)]="form.businessTransferMode">@for (m of bizModes; track m) { <option [ngValue]="m">{{ 'finance.bizMode.' + m | t }}</option> }</select></div>
          @if (form.businessTransferMode === 'RATE') {
            <div class="field"><label for="rb">{{ 'finance.rateFor' | t: { type: ('finance.business' | t) } }}</label>
              <select id="rb" [(ngModel)]="form.transferRateBusiness"><option [ngValue]="null">—</option>@for (r of rates; track r) { <option [ngValue]="r">{{ r }} %</option> }</select></div>
          }
        </div>
        <label class="check"><input type="checkbox" [(ngModel)]="form.transferConditionConfirmed">
          <span>{{ 'finance.conditionLabel' | t }}</span></label>
        <div class="field"><label for="nt">{{ 'admin.note' | t }}</label><textarea id="nt" rows="2" maxlength="2000" [(ngModel)]="form.notes"></textarea></div>
        <p class="small muted">{{ 'finance.locked' | t }}</p>
        <div class="kf-row">
          <button class="btn btn-primary" (click)="save()" [disabled]="busy()">{{ 'common.save' | t }}</button>
          <button class="btn btn-outline-primary" (click)="editing.set(null)">{{ 'common.cancel' | t }}</button>
        </div>
      </section>
    }

    <section class="panel">
      <header class="panel-head"><div><h3>{{ 'finance.history' | t }}</h3><p>{{ 'finance.historySub' | t }}</p></div></header>
      <ol class="history">
        @for (e of history(); track e.id) {
          <li><span class="pill" [attr.data-tone]="statusTone(e.toStatus)">v{{ versionNo(e.versionId) }} · {{ 'finance.event.' + e.action | t }}</span>
            <span class="muted small">{{ e.createdAt | dt }}@if (e.actorUserId) { · #{{ e.actorUserId }} }</span>
            @if (e.details) { <div class="small">{{ e.details }}</div> }</li>
        } @empty { <li class="muted">{{ 'common.empty' | t }}</li> }
      </ol>
    </section>

    @if (isSuper) {
      <section class="panel table-wrap">
        <header class="panel-head"><div><h3>{{ 'finance.journal' | t }}</h3><p>{{ 'finance.journalSub' | t }}</p></div></header>
        @if (canReadSp) {
          <form class="lookup" (ngSubmit)="lookup()">
            <div class="field"><label for="uid">{{ 'finance.userId' | t }}</label>
              <input id="uid" name="uid" type="number" min="1" inputmode="numeric" [(ngModel)]="userId"></div>
            <button class="btn btn-outline-primary" type="submit" [disabled]="busy()">{{ 'finance.lookup' | t }}</button>
            @if (filtered()) { <button class="btn btn-outline-primary" type="button" (click)="clearLookup()">{{ 'finance.allOps' | t }}</button> }
            @if (bal(); as b) {
              <div class="bal"><span>SD <b>{{ b.sd | fcfa }}</b></span><span>SP <b>{{ b.sp | fcfa }}</b></span>
                <span class="muted">{{ 'finance.uncovered' | t }} {{ b.uncoveredProviderFees | fcfa }}</span></div>
            }
          </form>
        }
        <table class="adm-table small">
          <thead><tr><th>{{ 'common.date' | t }}</th><th>{{ 'finance.type' | t }}</th><th>{{ 'tx.reference' | t }}</th><th class="num">{{ 'common.amount' | t }}</th>
            <th class="num">SasPay</th><th class="num">{{ 'finance.debited' | t }}</th><th class="num">CP</th><th>SD</th><th>SP</th><th>{{ 'common.status' | t }}</th></tr></thead>
          <tbody>
            @for (o of ops(); track o['id']) {
              <tr><td class="nowrap">{{ str(o['created_at']) | dt }}</td>
                <td>{{ 'finance.op.' + o['operation_type'] | t }}@if (o['scenario']) { · {{ o['scenario'] }} }</td>
                <td><span class="ref">{{ o['reference'] }}</span><div class="muted">#{{ o['user_id'] }}@if (o['counterparty_id']) { → #{{ o['counterparty_id'] }} }</div></td>
                <td class="num">{{ num(o['initial_amount']) | fcfa }}</td>
                <td class="num">{{ o['provider_fee'] !== null ? (num(o['provider_fee']) | fcfa) : '—' }}</td>
                <td class="num">{{ o['debited_amount'] !== null ? (num(o['debited_amount']) | fcfa) : '—' }}</td>
                <td class="num">{{ o['kifaa_commission'] !== null ? (num(o['kifaa_commission']) | fcfa) : '—' }}</td>
                <td class="nowrap">{{ o['sd_before'] ?? '—' }} → {{ o['sd_after'] ?? '—' }}</td>
                <td class="nowrap">{{ o['sp_before'] ?? '—' }} → {{ o['sp_after'] ?? '—' }}</td>
                <td><span class="pill" [attr.data-tone]="statusTone(opTone(o['status']))">{{ o['status'] }}</span></td></tr>
            } @empty { <tr><td colspan="10" class="muted">{{ 'common.empty' | t }}</td></tr> }
          </tbody>
        </table>
      </section>
    }

    <kf-confirm-dialog [open]="!!pending()" [tone]="pending()?.action === 'reject' ? 'danger' : 'primary'"
                       [icon]="pending()?.action === 'reject' ? 'alert' : 'check'" [busy]="busy()"
                       [heading]="('finance.confirm.' + (pending()?.action ?? 'submit')) | t: { v: pending()?.v?.version ?? '' }"
                       [confirmLabel]="('finance.' + (pending()?.action ?? 'submit')) | t"
                       [cancelLabel]="'common.cancel' | t" (confirmed)="run()" (cancelled)="pending.set(null)">
      @if (pending(); as p) {
        <p>{{ ('finance.confirmText.' + p.action) | t }}</p>
        @if (p.action === 'reject') {
          <div class="field"><label for="rj">{{ 'finance.reason' | t }}</label><textarea id="rj" rows="3" maxlength="1000" [(ngModel)]="reason"></textarea></div>
        }
      }
    </kf-confirm-dialog>
  `,
  styles: `
    .band { display: flex; align-items: center; gap: 1rem; flex-wrap: wrap; padding: 1.1rem 1.3rem; margin-bottom: 1.2rem; border-radius: 16px; border: 1px solid var(--line); }
    .band.ok { background: linear-gradient(120deg, var(--brand-50), var(--surface)); }
    .band.ko { background: var(--red-50); border-color: color-mix(in srgb, var(--red-700) 30%, var(--line)); }
    .b-ico { width: 44px; height: 44px; border-radius: 12px; display: grid; place-items: center; background: var(--brand); color: var(--on-brand); flex: none; }
    .ko .b-ico { background: var(--red-700); }
    .band > div:nth-child(2) { flex: 1; min-width: 220px; display: flex; flex-direction: column; }
    .band strong { color: var(--ink-900); }
    .band span { color: var(--ink-600); font-size: .85rem; }
    .b-num { display: flex; flex-direction: column; align-items: flex-end; }
    .b-num strong { font-family: var(--font-display); font-size: 1.5rem; font-weight: 800; }
    .formulas { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 1rem; }
    .formulas article { border: 1px solid var(--line); border-radius: 12px; padding: .9rem 1rem; display: flex; flex-direction: column; gap: .35rem; }
    .formulas h4 { margin: 0 0 .2rem; }
    .formulas code { font-size: .8rem; background: var(--surface-2, var(--brand-50)); padding: .25rem .45rem; border-radius: 6px; white-space: normal; }
    .acts { white-space: normal; min-width: 180px; }
    .acts .btn { margin: .15rem .3rem .15rem 0; }
    tr.sel { background: var(--brand-50); }
    .kf-row { display: flex; flex-wrap: wrap; gap: .6rem; }
    .check { display: flex; gap: .6rem; align-items: flex-start; margin: .6rem 0 1rem; }
    .check input { margin-top: .25rem; }
    .history { list-style: none; padding: 0; margin: 0; display: flex; flex-direction: column; gap: .7rem; }
    .history li { border-left: 3px solid var(--line); padding-left: .8rem; display: flex; flex-direction: column; gap: .2rem; }
    .lookup { display: flex; flex-wrap: wrap; align-items: flex-end; gap: .6rem; margin-bottom: 1rem; }
    .lookup .field { margin: 0; min-width: 140px; flex: 0 1 180px; }
    .bal { display: flex; flex-wrap: wrap; gap: 1rem; align-items: center; padding: .55rem .9rem; border-radius: 10px; background: var(--brand-50); }
    .hint { font-size: .75rem; color: var(--ink-600); margin-top: .25rem; }
  `
})
export class AdminFinancePage {
  readonly statusTone = statusTone;
  private http = inject(HttpClient);
  private i18n = inject(I18nService);
  private session = inject(SessionService);
  readonly isSuper = this.session.user()?.roles.includes('SUPER_ADMIN') ?? false;
  /** p ∈ {5 ; 4 ; 3,5} : aucun autre taux n'est accepté (contrôlé aussi par le serveur). */
  readonly rates = [5, 4, 3.5];
  readonly roundings = ['HALF_UP', 'DOWN', 'UP'];
  readonly bizModes = ['NOT_SET', 'DISABLED', 'RATE'];
  readonly versions = signal<RuleVersion[]>([]);
  readonly history = signal<RuleEvent[]>([]);
  readonly ops = signal<Op[]>([]);
  readonly sa = signal<number | null>(null);
  readonly loaded = signal(false);
  readonly editing = signal<RuleVersion | null>(null);
  readonly pending = signal<{ action: Action; v: RuleVersion } | null>(null);
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);
  readonly info = signal<string | null>(null);
  readonly canReadSp = this.session.hasPermission('FINANCE_REAL_BALANCE_READ');
  readonly bal = signal<{ sd: number; sp: number; uncoveredProviderFees: number } | null>(null);
  readonly filtered = signal(false);
  userId: number | null = null;
  readonly active = computed(() => this.versions().find(v => v.status === 'ACTIVE') ?? null);
  form = this.emptyForm();
  reason = '';
  private readonly base = `${environment.apiBase}/admin/finance`;

  constructor() {
    this.load();
  }

  load(): void {
    this.http.get<RuleVersion[]>(`${this.base}/rules`).subscribe({
      next: v => { this.versions.set(v); this.loaded.set(true); },
      error: e => { this.loaded.set(true); this.error.set(errorMessage(e, this.i18n)); }
    });
    this.http.get<RuleEvent[]>(`${this.base}/rules/history`).subscribe({ next: h => this.history.set(h), error: () => {} });
    if (this.isSuper) {
      this.http.get<{ sa: number }>(`${this.base}/administrative-balance`).subscribe({ next: r => this.sa.set(r.sa), error: () => {} });
      this.http.get<Op[]>(`${this.base}/operations?limit=50`).subscribe({ next: o => this.ops.set(o), error: () => {} });
    }
  }

  /** SD et SP d'un compte (permission dédiée) et journal filtré sur ce compte. */
  lookup(): void {
    const id = Number(this.userId);
    if (!id || id < 1) { return; }
    this.clear();
    this.http.get<{ sd: number; sp: number; uncoveredProviderFees: number }>(`${this.base}/users/${id}/balances`)
      .subscribe({ next: b => this.bal.set(b), error: e => this.error.set(errorMessage(e, this.i18n)) });
    this.http.get<Op[]>(`${this.base}/operations?limit=50&userId=${id}`).subscribe({ next: o => { this.ops.set(o); this.filtered.set(true); }, error: () => {} });
  }

  clearLookup(): void {
    this.bal.set(null);
    this.filtered.set(false);
    this.userId = null;
    this.http.get<Op[]>(`${this.base}/operations?limit=50`).subscribe({ next: o => this.ops.set(o), error: () => {} });
  }

  pct(v: number | null): string {
    return v === null || v === undefined ? '—' : `${Number(v)} %`;
  }

  str(v: string | number | null): string | null {
    return v === null ? null : String(v);
  }

  num(v: string | number | null): number {
    return Number(v ?? 0);
  }

  opTone(status: string | number | null): string {
    const s = String(status);
    return s === 'COMPLETED' || s === 'SETTLED' ? 'COMPLETED' : s === 'REVERSED' || s.includes('MISMATCH') ? 'FAILED' : 'PENDING';
  }

  versionNo(id: number): string {
    return String(this.versions().find(v => v.id === id)?.version ?? '?');
  }

  createDraft(): void {
    this.busy.set(true);
    this.clear();
    this.http.post<RuleVersion>(`${this.base}/rules`, {}).subscribe({
      next: v => { this.busy.set(false); this.info.set(this.i18n.t('finance.draftCreated', { v: v.version })); this.load(); this.edit(v); },
      error: e => { this.busy.set(false); this.error.set(errorMessage(e, this.i18n)); }
    });
  }

  edit(v: RuleVersion): void {
    this.form = {
      transferRateClient: v.transferRateClient !== null ? Number(v.transferRateClient) : null,
      transferRateSupplier: v.transferRateSupplier !== null ? Number(v.transferRateSupplier) : null,
      businessTransferMode: v.businessTransferMode,
      transferRateBusiness: v.transferRateBusiness !== null ? Number(v.transferRateBusiness) : null,
      transferConditionConfirmed: v.transferConditionConfirmed,
      roundingMode: v.roundingMode,
      notes: v.notes ?? ''
    };
    this.editing.set(v);
    setTimeout(() => document.getElementById('fin-edit')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  }

  save(): void {
    const v = this.editing();
    if (!v) { return; }
    this.busy.set(true);
    this.clear();
    const body = { ...this.form, transferRateBusiness: this.form.businessTransferMode === 'RATE' ? this.form.transferRateBusiness : null };
    this.http.put<RuleVersion>(`${this.base}/rules/${v.id}`, body).subscribe({
      next: () => { this.busy.set(false); this.editing.set(null); this.info.set(this.i18n.t('finance.saved')); this.load(); },
      error: e => { this.busy.set(false); this.error.set(errorMessage(e, this.i18n)); }
    });
  }

  ask(action: Action, v: RuleVersion): void {
    this.clear();
    this.reason = '';
    this.pending.set({ action, v });
  }

  run(): void {
    const p = this.pending();
    if (!p) { return; }
    if (p.action === 'reject' && !this.reason.trim()) {
      this.error.set(this.i18n.t('errors.REASON_REQUIRED'));
      return;
    }
    this.busy.set(true);
    const body = p.action === 'reject' ? { reason: this.reason.trim() } : {};
    this.http.post<RuleVersion>(`${this.base}/rules/${p.v.id}/${p.action}`, body).subscribe({
      next: () => { this.busy.set(false); this.pending.set(null); this.info.set(this.i18n.t('finance.done.' + p.action, { v: p.v.version })); this.load(); },
      error: e => { this.busy.set(false); this.pending.set(null); this.error.set(errorMessage(e, this.i18n)); }
    });
  }

  private clear(): void {
    this.error.set(null);
    this.info.set(null);
  }

  private emptyForm() {
    return { transferRateClient: null as number | null, transferRateSupplier: null as number | null, businessTransferMode: 'NOT_SET',
      transferRateBusiness: null as number | null, transferConditionConfirmed: false, roundingMode: null as string | null, notes: '' };
  }
}
