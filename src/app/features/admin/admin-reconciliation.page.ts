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

  constructor() {
    this.http.get<Recon>(`${environment.apiBase}/admin/reconciliation`)
      .subscribe({ next: v => this.r.set(v), error: e => this.error.set(errorMessage(e, this.i18n)) });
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
