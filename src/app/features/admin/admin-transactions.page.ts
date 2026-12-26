import { Component, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environments/environment';
import { I18nService } from '../../core/i18n.service';
import { errorMessage } from '../../core/api';
import { Page, TxSummary } from '../../core/models';
import { IconComponent } from '../../shared/icon';
import { DateTimePipe, FcfaPipe, TranslatePipe } from '../../shared/pipes';
import { statusTone } from './admin-ui';
import { DeliveryProofsComponent } from '../user/delivery-proofs';
import { DeliveryArrivalComponent } from '../user/delivery-arrival';

/** Toutes les transactions, des plus récentes aux plus anciennes (lecture seule). Le filtre de statut porte sur la page affichée. */
@Component({
  selector: 'kf-admin-transactions',
  imports: [TranslatePipe, FcfaPipe, DateTimePipe, IconComponent, DeliveryProofsComponent, DeliveryArrivalComponent],
  template: `
    @if (error()) { <div class="alert alert-danger">{{ error() }}</div> }
    <section class="panel">
      <div class="toolbar">
        <div class="chips" role="group" [attr.aria-label]="'common.status' | t">
          <button type="button" class="chip" [class.on]="tone() === null" (click)="tone.set(null)">{{ 'admin.all' | t }}</button>
          @for (f of filters; track f.tone) {
            <button type="button" class="chip" [class.on]="tone() === f.tone" (click)="tone.set(f.tone)"><span class="sw" [attr.data-tone]="f.tone"></span>{{ 'admin.dash.phase.' + f.key | t }}</button>
          }
        </div>
        @if (page(); as p) { <span class="count">{{ 'admin.resultCount' | t: { n: p.totalElements } }}</span> }
      </div>
      <div class="table-wrap">
        <table class="adm-table">
          <thead><tr><th>{{ 'tx.reference' | t }}</th><th>{{ 'tx.type' | t }}</th><th class="num">{{ 'common.amount' | t }}</th>
            <th>{{ 'common.status' | t }}</th><th>{{ 'common.date' | t }}</th><th><span class="sr-only">{{ 'proof.gallery' | t }}</span></th></tr></thead>
          <tbody>
            @for (t of rows(); track t.id) {
              <tr><td><span class="ref">{{ t.reference }}</span>@if (t.title) { <small class="sub">{{ t.title }}</small> }</td>
                <td>{{ 'tx.types.' + t.type | t }}</td><td class="num strong">{{ t.amount | fcfa }}</td>
                <td><span class="pill" [attr.data-tone]="statusTone(t.status)">{{ 'tx.status.' + t.status | t }}</span></td>
                <td class="muted nowrap">{{ t.createdAt | dt }}</td>
                <td><button type="button" class="btn btn-outline-primary btn-sm pr" (click)="toggle(t.id)" [attr.aria-expanded]="open() === t.id">
                  <kf-icon name="image" [size]="15" />{{ (open() === t.id ? 'admin.hideProofs' : 'admin.showProofs') | t }}</button></td></tr>
              @if (open() === t.id) {
                <tr class="proof-row"><td colspan="6"><kf-delivery-arrival [txId]="t.id" [staff]="true" /><kf-delivery-proofs [txId]="t.id" /></td></tr>
              }
            } @empty {
              <tr><td colspan="6"><div class="empty-state"><kf-icon name="receipt" [size]="22" />{{ page() ? ('admin.dash.noTx' | t) : ('admin.loading' | t) }}</div></td></tr>
            }
          </tbody>
        </table>
      </div>
      @if ((page()?.totalPages ?? 0) > 1) {
        <div class="pager"><span>{{ 'admin.pageOf' | t: { p: (page()?.page ?? 0) + 1, n: page()?.totalPages ?? 1 } }}</span>
          <span class="btns">
            <button class="btn btn-outline-primary btn-sm" [disabled]="(page()?.page ?? 0) === 0" (click)="load((page()?.page ?? 0) - 1)" aria-label="‹">‹</button>
            <button class="btn btn-outline-primary btn-sm" [disabled]="(page()?.page ?? 0) + 1 >= (page()?.totalPages ?? 0)" (click)="load((page()?.page ?? 0) + 1)" aria-label="›">›</button>
          </span></div>
      }
    </section>
  `,
  styles: `
    .pr { display: inline-flex; align-items: center; gap: .35rem; white-space: nowrap; }
    .proof-row td { background: var(--bg); padding: 1rem; }
    .sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }
    .chips { display: flex; flex-wrap: wrap; gap: .4rem; flex: 1; }
    .chip { display: inline-flex; align-items: center; gap: .4rem; padding: .42rem .8rem; border-radius: 999px; border: 1px solid var(--line);
      background: var(--surface); font: inherit; font-size: .78rem; font-weight: 500; color: var(--ink-600); cursor: pointer; }
    .chip:hover { color: var(--ink-900); border-color: #a9b8d6; }
    .chip.on { background: var(--ink-900); border-color: var(--ink-900); color: var(--surface); }
    .sw { width: 8px; height: 8px; border-radius: 50%; }
    .sw[data-tone="amber"] { background: #d4af37; } .sw[data-tone="blue"] { background: #102a56; } .sw[data-tone="red"] { background: #dc3545; }
    .sw[data-tone="green"] { background: var(--brand); } .sw[data-tone="gray"] { background: var(--ink-400); }
  `
})
export class AdminTransactionsPage {
  private http = inject(HttpClient);
  private i18n = inject(I18nService);
  readonly page = signal<Page<TxSummary> | null>(null);
  readonly error = signal<string | null>(null);
  readonly tone = signal<string | null>(null);
  readonly statusTone = statusTone;
  readonly open = signal<number | null>(null);
  toggle(id: number): void { this.open.set(this.open() === id ? null : id); }
  readonly filters = [
    { key: 'waiting', tone: 'amber' }, { key: 'held', tone: 'blue' }, { key: 'disputed', tone: 'red' },
    { key: 'done', tone: 'green' }, { key: 'closed', tone: 'gray' }
  ];
  readonly rows = computed(() => (this.page()?.content ?? []).filter(t => !this.tone() || statusTone(t.status) === this.tone()));

  constructor() {
    this.load(0);
  }

  load(p: number): void {
    this.http.get<Page<TxSummary>>(`${environment.apiBase}/admin/transactions?page=${p}`)
      .subscribe({ next: r => this.page.set(r), error: e => this.error.set(errorMessage(e, this.i18n)) });
  }
}
