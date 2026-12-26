import { Component, inject, signal } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { SessionService } from '../../core/session.service';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environments/environment';
import { I18nService } from '../../core/i18n.service';
import { errorMessage } from '../../core/api';
import { DateTimePipe, FcfaPipe, TranslatePipe } from '../../shared/pipes';
import { IconComponent } from '../../shared/icon';
import { statusTone } from './admin-ui';

interface ReconPayment { reference: string; status: string; amount: number; provider: string; createdAt: string; purpose?: string; userId?: number; failureReason?: string | null }
interface Candidate { reference: string; userId: number; purpose: string; status: string; createdAt: string }
interface Unmatched { id: string; reference: string | null; amount: number; phone: string | null; type: string | null; createdAt: string | null; candidates: Candidate[] }
interface Recon { ledgerGlobalImbalance: number; paymentsPendingOrUnknown: ReconPayment[]; paymentsRecentlyFailed?: ReconPayment[]; }

@Component({
  selector: 'kf-admin-reconciliation',
  imports: [TranslatePipe, FcfaPipe, DateTimePipe, IconComponent, NgTemplateOutlet],
  template: `
    @if (error()) { <div class="alert alert-danger">{{ error() }}</div> }
    @if (r(); as r) {
      <section class="status-band" [class.bad]="r.ledgerGlobalImbalance !== 0">
        <span class="sb-ico"><kf-icon [name]="r.ledgerGlobalImbalance === 0 ? 'shield' : 'alert'" [size]="24" /></span>
        <div><strong>{{ (r.ledgerGlobalImbalance === 0 ? 'admin.console.ledgerOk' : 'admin.console.ledgerKo') | t }}</strong>
          <span>{{ (r.ledgerGlobalImbalance === 0 ? 'admin.balanced' : 'admin.imbalance') | t: { v: r.ledgerGlobalImbalance } }}</span></div>
        <div class="sb-num"><strong>{{ r.paymentsPendingOrUnknown.length }}</strong><span>{{ 'admin.toReconcile' | t }}</span></div>
      </section>
      <section class="panel">
        <header class="panel-head"><div><h3>{{ 'admin.toReconcile' | t }}</h3><p>{{ 'admin.noBlindRetry' | t }}</p></div></header>
        <div class="table-wrap">
          <table class="adm-table">
            <thead><tr><th>{{ 'tx.reference' | t }}</th><th>{{ 'admin.provider' | t }}</th><th class="num">{{ 'common.amount' | t }}</th><th>{{ 'common.status' | t }}</th><th>{{ 'common.date' | t }}</th>@if (canReverify) { <th></th> }</tr></thead>
            <tbody>
              @for (p of r.paymentsPendingOrUnknown; track p.reference) {
                <tr><td><span class="ref">{{ p.reference }}</span></td><td>{{ p.provider }}</td><td class="num strong">{{ p.amount | fcfa }}</td>
                  <td><span class="pill" [attr.data-tone]="statusTone(p.status)">{{ 'payment.status.' + p.status | t }}</span></td><td class="muted nowrap">{{ p.createdAt | dt }}</td>
                  @if (canReverify) { <td><ng-container *ngTemplateOutlet="rv; context: { $implicit: p }" /></td> }</tr>
              } @empty { <tr><td colspan="6"><div class="empty-state"><kf-icon name="check" [size]="22" />{{ 'admin.nothingToReconcile' | t }}</div></td></tr> }
            </tbody>
          </table>
        </div>
      </section>
      @if (r.paymentsRecentlyFailed?.length) {
        <section class="panel mt-3">
          <header class="panel-head"><div><h3>{{ 'admin.recon.failedTitle' | t }}</h3><p>{{ 'admin.recon.failedSub' | t }}</p></div></header>
          <div class="table-wrap">
            <table class="adm-table">
              <thead><tr><th>{{ 'tx.reference' | t }}</th><th class="num">{{ 'common.amount' | t }}</th><th>{{ 'admin.recon.reason' | t }}</th><th>{{ 'common.date' | t }}</th>@if (canReverify) { <th></th> }</tr></thead>
              <tbody>
                @for (p of r.paymentsRecentlyFailed; track p.reference) {
                  <tr><td><span class="ref">{{ p.reference }}</span></td><td class="num strong">{{ p.amount | fcfa }}</td>
                    <td class="muted">{{ p.failureReason || '—' }}</td><td class="muted nowrap">{{ p.createdAt | dt }}</td>
                    @if (canReverify) { <td><ng-container *ngTemplateOutlet="rv; context: { $implicit: p }" /></td> }</tr>
                }
              </tbody>
            </table>
          </div>
        </section>
      }
      @if (canReverify) {
        <section class="panel mt-3">
          <header class="panel-head"><div><h3>{{ 'admin.recon.unmatchedTitle' | t }}</h3><p>{{ 'admin.recon.unmatchedSub' | t }}</p></div></header>
          @if (unmatched(); as list) {
            <div class="table-wrap">
              <table class="adm-table">
                <thead><tr><th>{{ 'admin.recon.saspayTx' | t }}</th><th class="num">{{ 'common.amount' | t }}</th><th>{{ 'admin.recon.payer' | t }}</th><th>{{ 'common.date' | t }}</th><th>{{ 'admin.recon.attachTo' | t }}</th></tr></thead>
                <tbody>
                  @for (u of list; track u.id) {
                    <tr><td><span class="ref">{{ u.reference || u.id }}</span><div class="muted small">{{ u.id }}</div></td>
                      <td class="num strong">{{ u.amount | fcfa }}</td><td class="muted">{{ u.phone || '—' }}</td>
                      <td class="muted nowrap">{{ u.createdAt ? (u.createdAt | dt) : '—' }}</td>
                      <td>
                        @if (attached()[u.id]; as done) { <span class="pill" data-tone="green">{{ 'admin.recon.credited' | t }} · {{ done }}</span> }
                        @else if (u.candidates.length) {
                          <div class="d-flex gap-2 flex-wrap align-items-center">
                            <select class="form-select form-select-sm w-auto" #sel>
                              @for (c of u.candidates; track c.reference) { <option [value]="c.reference">{{ c.reference }} · #{{ c.userId }} · {{ 'payment.status.' + c.status | t }} · {{ c.createdAt | dt }}</option> }
                            </select>
                            <button type="button" class="btn btn-sm btn-primary nowrap" [disabled]="busy() === u.id" (click)="attach(sel.value, u.id)">
                              @if (busy() === u.id) { <span class="spinner-border spinner-border-sm me-1"></span> }{{ 'admin.recon.attach' | t }}</button>
                          </div>
                        } @else { <span class="muted small">{{ 'admin.recon.noCandidate' | t }}</span> }
                      </td></tr>
                  } @empty { <tr><td colspan="5"><div class="empty-state"><kf-icon name="check" [size]="22" />{{ 'admin.recon.allMatched' | t }}</div></td></tr> }
                </tbody>
              </table>
            </div>
          } @else { <div class="empty-state">{{ 'admin.loading' | t }}</div> }
          <form class="manual" (submit)="$event.preventDefault(); attach(mRef.value.trim(), mId.value.trim())">
            <strong>{{ 'admin.recon.manual' | t }}</strong>
            <input #mRef class="form-control form-control-sm" [placeholder]="'admin.recon.paymentRef' | t" required maxlength="40" />
            <input #mId class="form-control form-control-sm" [placeholder]="'admin.recon.saspayId' | t" required maxlength="64" />
            <button class="btn btn-sm btn-outline-primary nowrap" [disabled]="!!busy()">{{ 'admin.recon.attach' | t }}</button>
          </form>
        </section>
      }
      <ng-template #rv let-p>
        @if (results()[p.reference]; as res) {
          <span class="pill" [attr.data-tone]="statusTone(res)">{{ 'payment.status.' + res | t }}</span>
        } @else {
          <button type="button" class="btn btn-sm btn-outline-primary nowrap" [disabled]="busy() === p.reference" (click)="reverify(p.reference)">
            @if (busy() === p.reference) { <span class="spinner-border spinner-border-sm me-1"></span> }
            {{ 'admin.recon.reverify' | t }}
          </button>
        }
      </ng-template>
    } @else if (!error()) { <section class="panel"><div class="empty-state">{{ 'admin.loading' | t }}</div></section> }
  `,
  styles: `
    .status-band { display: flex; align-items: center; gap: 1rem; flex-wrap: wrap; padding: 1.2rem 1.4rem; margin-bottom: 1.2rem; border-radius: 16px;
      background: linear-gradient(120deg, var(--brand-50), color-mix(in srgb, var(--brand-50) 40%, var(--surface))); border: 1px solid color-mix(in srgb, var(--brand) 25%, var(--line)); }
    .status-band.bad { background: var(--red-50); border-color: color-mix(in srgb, var(--red-700) 30%, var(--line)); }
    .sb-ico { width: 48px; height: 48px; border-radius: 14px; display: grid; place-items: center; background: var(--brand); color: var(--on-brand); flex: none; }
    .bad .sb-ico { background: var(--red-700); }
    .status-band > div:nth-child(2) { flex: 1; min-width: 200px; display: flex; flex-direction: column; }
    .status-band strong { color: var(--ink-900); font-size: 1rem; }
    .status-band span { color: var(--ink-600); font-size: .84rem; }
    .sb-num { display: flex; flex-direction: column; align-items: flex-end; }
    .manual { display: flex; gap: .5rem; flex-wrap: wrap; align-items: center; padding: 1rem 1.2rem; border-top: 1px solid var(--line); }
    .manual input { max-width: 260px; }
    .small { font-size: .74rem; }
    .sb-num strong { font-family: var(--font-display); font-size: 1.8rem; font-weight: 800; line-height: 1; }
  `
})
export class AdminReconciliationPage {
  readonly statusTone = statusTone;
  readonly r = signal<Recon | null>(null);
  readonly error = signal<string | null>(null);
  readonly busy = signal<string | null>(null);
  readonly results = signal<Record<string, string>>({});
  private readonly http = inject(HttpClient);
  private readonly i18n = inject(I18nService);
  private readonly roles = inject(SessionService).user()?.roles ?? [];
  /** Revérification chez le prestataire : réservée au Super Admin et aux administrateurs (contrôle aussi côté serveur). */
  readonly canReverify = this.roles.includes('SUPER_ADMIN') || this.roles.includes('ADMIN');

  readonly unmatched = signal<Unmatched[] | null>(null);
  readonly attached = signal<Record<string, string>>({});

  constructor() {
    this.http.get<Recon>(`${environment.apiBase}/admin/reconciliation`)
      .subscribe({ next: v => this.r.set(v), error: e => this.error.set(errorMessage(e, this.i18n)) });
    if (this.canReverify) {
      this.http.get<Unmatched[]>(`${environment.apiBase}/admin/reconciliation/saspay-unmatched`)
        .subscribe({ next: v => this.unmatched.set(v), error: e => { this.unmatched.set([]); this.error.set(errorMessage(e, this.i18n)); } });
    }
  }

  /** Rattache une transaction SasPay réussie à un paiement KIFAA : le serveur la relit chez SasPay avant de créditer. */
  attach(reference: string, saspayTransactionId: string): void {
    if (!reference || !saspayTransactionId) { return; }
    this.busy.set(saspayTransactionId);
    this.error.set(null);
    this.http.post<{ reference: string; status: string }>(
      `${environment.apiBase}/admin/reconciliation/payments/${encodeURIComponent(reference)}/attach`, { saspayTransactionId })
      .subscribe({
        next: v => {
          this.busy.set(null);
          this.attached.update(m => ({ ...m, [saspayTransactionId]: v.reference }));
          this.results.update(m => ({ ...m, [v.reference]: v.status }));
        },
        error: e => { this.busy.set(null); this.error.set(errorMessage(e, this.i18n)); }
      });
  }

  reverify(reference: string): void {
    this.busy.set(reference);
    this.error.set(null);
    this.http.post<{ status: string }>(`${environment.apiBase}/admin/reconciliation/payments/${encodeURIComponent(reference)}/reverify`, {})
      .subscribe({
        next: v => { this.busy.set(null); this.results.update(m => ({ ...m, [reference]: v.status })); },
        error: e => { this.busy.set(null); this.error.set(errorMessage(e, this.i18n)); }
      });
  }
}
