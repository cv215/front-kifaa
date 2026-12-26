import { Component, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { environment } from '../../../environments/environment';
import { I18nService } from '../../core/i18n.service';
import { errorMessage } from '../../core/api';
import { Page } from '../../core/models';
import { IconComponent } from '../../shared/icon';
import { DateTimePipe, FcfaPipe, TranslatePipe, fcfa } from '../../shared/pipes';
import { initialsOf } from './admin-ui';

interface Account { id: number; userCode: string; email: string; phone: string; accountType: string; status: string; fullName?: string | null; }
interface Adjustment { reference: string; type: string; userId: number; userCode: string; amount: number; sdBefore: number; sdAfter: number;
  createdAt: string; description: string | null; }
interface AdjustResult { reference: string; type: string; amount: number; availableBefore: number; availableAfter: number; alreadyDone: boolean; }

/**
 * Crédit / débit manuel du solde d'un compte client : Super Admin uniquement (route protégée par rôle, contrôle serveur).
 * 1. rechercher le compte par nom, e-mail, téléphone ou ID ; 2. saisir montant et motif ; 3. confirmer.
 * Une clé d'idempotence par opération : un double clic ou une connexion coupée ne crédite / débite qu'une fois.
 */
@Component({
  selector: 'kf-admin-adjust',
  imports: [FormsModule, TranslatePipe, DateTimePipe, FcfaPipe, IconComponent],
  template: `
    @if (error()) { <div class="alert alert-danger">{{ error() }}</div> }
    @if (done(); as m) { <div class="alert alert-success adj-done" role="status"><kf-icon name="check" [size]="16" />{{ m }}</div> }

    <section class="panel">
      <header class="panel-head"><div><h3>{{ 'admin.adjust.step1' | t }}</h3><p>{{ 'admin.adjust.sub' | t }}</p></div></header>
      <div class="toolbar">
        <label class="search"><kf-icon name="search" [size]="17" /><span class="sr-only">{{ 'admin.search' | t }}</span>
          <input id="adj-q" [(ngModel)]="q" [placeholder]="'admin.search' | t" (keyup.enter)="search()"></label>
        <button class="btn btn-primary" (click)="search()" [disabled]="!q.trim()">{{ 'admin.searchBtn' | t }}</button>
      </div>
      @if (results(); as r) {
        <ul class="acc-list">
          @for (u of r; track u.id) {
            <li [class.on]="sel()?.id === u.id">
              <span class="who-av">{{ initials(u.fullName || u.email) }}</span>
              <span class="who-txt"><strong>{{ u.fullName || u.email }}</strong>
                <small><span class="mono">{{ u.userCode }}</span> · {{ u.phone }}@if (u.fullName) { · {{ u.email }} }</small></span>
              <button class="btn btn-sm btn-primary" (click)="pick(u)"><kf-icon name="wallet" [size]="14" />{{ 'admin.adjust.btn' | t }}</button>
            </li>
          } @empty {
            <li class="empty"><kf-icon name="user" [size]="18" />{{ 'admin.adjust.noAccount' | t }}</li>
          }
        </ul>
      }
    </section>

    @if (sel(); as a) {
      <section class="panel adj" aria-labelledby="adj-title">
        <header class="panel-head"><div><h3 id="adj-title">{{ 'admin.adjust.title' | t }}</h3></div></header>
        <div class="adj-who">
          <span class="who-av">{{ initials(a.fullName || a.email) }}</span>
          <span class="who-txt"><strong>{{ a.fullName || a.email }}</strong><small><span class="mono">{{ a.userCode }}</span> · {{ a.email }}</small></span>
          <span class="adj-bal"><small>{{ 'admin.adjust.available' | t }}</small><strong>{{ balance() === null ? '…' : (balance() | fcfa) }}</strong></span>
        </div>
        <div class="adj-dir" role="radiogroup" [attr.aria-label]="'admin.adjust.title' | t">
          <button type="button" role="radio" [attr.aria-checked]="dir === 'CREDIT'" [class.on]="dir === 'CREDIT'" class="credit" (click)="dir = 'CREDIT'">
            <kf-icon name="arrowDownLeft" [size]="16" />{{ 'admin.adjust.credit' | t }}</button>
          <button type="button" role="radio" [attr.aria-checked]="dir === 'DEBIT'" [class.on]="dir === 'DEBIT'" class="debit" (click)="dir = 'DEBIT'">
            <kf-icon name="arrowUpRight" [size]="16" />{{ 'admin.adjust.debit' | t }}</button>
        </div>
        <div class="grid grid-2">
          <div class="field"><label for="adj-amt">{{ 'admin.adjust.amount' | t }}</label>
            <input id="adj-amt" type="number" inputmode="numeric" min="1" step="1" [(ngModel)]="amount" placeholder="1000"></div>
          <div class="field"><label for="adj-why">{{ 'admin.adjust.reason' | t }}</label>
            <input id="adj-why" maxlength="400" [(ngModel)]="reason" [placeholder]="'admin.adjust.reasonPh' | t"></div>
        </div>
        @if (balance() !== null && amountOk()) {
          @if (tooMuch()) { <p class="adj-note bad"><kf-icon name="alert" [size]="14" />{{ 'admin.adjust.tooMuch' | t: { v: (balance() | fcfa) } }}</p> }
          @else { <p class="adj-note"><kf-icon name="wallet" [size]="14" />{{ 'admin.adjust.after' | t: { v: (after() | fcfa) } }}</p> }
        }
        <div class="adj-actions">
          <button class="btn" [class.btn-primary]="dir === 'CREDIT'" [class.btn-danger]="dir === 'DEBIT'" (click)="submit(a)"
                  [disabled]="busy() || !amountOk() || !reason.trim() || tooMuch() || balance() === null">
            {{ (dir === 'CREDIT' ? 'admin.adjust.submitCredit' : 'admin.adjust.submitDebit') | t: { v: amountOk() ? (amount! | fcfa) : '' } }}</button>
          <button class="btn btn-outline-primary" (click)="sel.set(null)">{{ 'admin.adjust.cancel' | t }}</button>
        </div>
      </section>
    }

    <section class="panel">
      <header class="panel-head"><div><h3>{{ 'admin.adjust.history' | t }}</h3><p>{{ 'admin.adjust.historySub' | t }}</p></div></header>
      <div class="table-wrap">
        <table class="adm-table">
          <thead><tr><th>{{ 'admin.adjust.colWhen' | t }}</th><th>{{ 'admin.adjust.colAccount' | t }}</th><th>{{ 'admin.adjust.colOp' | t }}</th>
            <th class="num">{{ 'admin.adjust.colAmount' | t }}</th><th class="num">{{ 'admin.adjust.colBalance' | t }}</th><th>{{ 'admin.adjust.colReason' | t }}</th></tr></thead>
          <tbody>
            @for (h of history(); track h.reference) {
              <tr>
                <td class="muted nowrap">{{ h.createdAt | dt }}</td>
                <td><span class="mono">{{ h.userCode }}</span><small class="sub mono">{{ h.reference }}</small></td>
                <td><span class="pill" [attr.data-tone]="h.type === 'ADMIN_CREDIT' ? 'green' : 'red'">{{ 'finance.op.' + h.type | t }}</span></td>
                <td class="num nowrap"><strong>{{ h.type === 'ADMIN_CREDIT' ? '+' : '−' }}{{ h.amount | fcfa }}</strong></td>
                <td class="num nowrap muted">{{ h.sdBefore | fcfa }} → {{ h.sdAfter | fcfa }}</td>
                <td>{{ h.description }}</td>
              </tr>
            } @empty {
              <tr><td colspan="6"><div class="empty-state"><kf-icon name="wallet" [size]="22" />{{ 'admin.adjust.none' | t }}</div></td></tr>
            }
          </tbody>
        </table>
      </div>
    </section>
  `,
  styles: `
    .adj-done { display: flex; align-items: center; gap: .5rem; }
    .acc-list { list-style: none; margin: 1rem 0 0; padding: 0; display: flex; flex-direction: column; gap: .5rem; }
    .acc-list li { display: flex; align-items: center; gap: .8rem; padding: .7rem .9rem; border: 1px solid var(--line); border-radius: 12px; flex-wrap: wrap; }
    .acc-list li.on { border-color: var(--brand); background: var(--brand-50); }
    .acc-list li.empty { color: var(--ink-600); justify-content: center; }
    .acc-list .btn { margin-left: auto; }
    .who-txt { display: flex; flex-direction: column; min-width: 0; }
    .who-txt small { color: var(--ink-600); overflow-wrap: anywhere; }
    .adj { border-color: color-mix(in srgb, var(--brand) 35%, var(--line)); }
    .adj-who { display: flex; align-items: center; gap: .8rem; padding: .8rem 1rem; border: 1px solid var(--line); border-radius: 12px; margin-bottom: 1rem; flex-wrap: wrap; }
    .adj-bal { margin-left: auto; text-align: right; display: flex; flex-direction: column; }
    .adj-bal small { color: var(--ink-600); font-size: .75rem; }
    .adj-bal strong { font-size: 1.15rem; color: var(--ink-900); font-variant-numeric: tabular-nums; }
    .adj-dir { display: inline-flex; gap: .4rem; margin-bottom: 1rem; }
    .adj-dir button { display: inline-flex; align-items: center; gap: .4rem; padding: .5rem 1rem; border-radius: 999px; border: 1px solid var(--line); background: var(--surface); color: var(--ink-800); font-weight: 600; font-size: .85rem; cursor: pointer; }
    .adj-dir button.credit.on { background: var(--green-50, #e9f7ef); border-color: var(--green-700, #1e7b45); color: var(--green-700, #1e7b45); }
    .adj-dir button.debit.on { background: var(--red-50, #fdecec); border-color: var(--red-700, #b42318); color: var(--red-700, #b42318); }
    .adj-dir button:focus-visible { outline: 3px solid rgba(16, 42, 86, .35); outline-offset: 2px; }
    .adj-note { display: flex; align-items: center; gap: .4rem; font-size: .85rem; color: var(--ink-700); margin: .2rem 0 .9rem; }
    .adj-note.bad { color: var(--red-700); }
    .adj-actions { display: flex; gap: .5rem; flex-wrap: wrap; }
    .num { text-align: right; }
    .sub { display: block; font-size: .72rem; color: var(--ink-600); }
  `
})
export class AdminAdjustPage {
  private http = inject(HttpClient);
  private i18n = inject(I18nService);
  readonly initials = initialsOf;
  readonly results = signal<Account[] | null>(null);
  readonly sel = signal<Account | null>(null);
  readonly balance = signal<number | null>(null);
  readonly history = signal<Adjustment[]>([]);
  readonly done = signal<string | null>(null);
  readonly error = signal<string | null>(null);
  readonly busy = signal(false);
  q = '';
  dir: 'CREDIT' | 'DEBIT' = 'CREDIT';
  amount: number | null = null;
  reason = '';
  private key = '';

  constructor() {
    this.loadHistory();
    // Arrivée depuis la liste des utilisateurs : compte présélectionné.
    const code = inject(ActivatedRoute).snapshot.queryParamMap.get('account');
    if (code) { this.q = code; this.search(code); }
  }

  search(autoPick?: string): void {
    const q = this.q.trim();
    if (!q) { return; }
    this.error.set(null);
    this.http.get<Page<Account>>(`${environment.apiBase}/admin/users?page=0&size=20&q=${encodeURIComponent(q)}`).subscribe({
      next: p => {
        const list = p.content.filter(u => u.accountType !== 'STAFF' && u.status !== 'CLOSED');
        this.results.set(list);
        const hit = autoPick ? list.find(u => u.userCode === autoPick) : list.length === 1 ? list[0] : undefined;
        if (hit) { this.pick(hit); }
      },
      error: e => this.error.set(errorMessage(e, this.i18n))
    });
  }

  pick(u: Account): void {
    this.sel.set(u);
    this.dir = 'CREDIT';
    this.amount = null;
    this.reason = '';
    this.key = crypto.randomUUID();
    this.done.set(null);
    this.error.set(null);
    this.balance.set(null);
    this.http.get<{ available: number }>(`${environment.apiBase}/admin/finance/users/${u.id}/wallet`)
      .subscribe({ next: w => this.balance.set(w.available), error: e => this.error.set(errorMessage(e, this.i18n)) });
    setTimeout(() => { const el = document.getElementById('adj-amt'); el?.scrollIntoView({ behavior: 'smooth', block: 'center' }); el?.focus(); }, 50);
  }

  amountOk(): boolean {
    return this.amount !== null && Number.isInteger(this.amount) && this.amount > 0;
  }

  tooMuch(): boolean {
    return this.dir === 'DEBIT' && this.amountOk() && this.balance() !== null && this.amount! > this.balance()!;
  }

  after(): number {
    const b = this.balance() ?? 0;
    return this.dir === 'CREDIT' ? b + (this.amount ?? 0) : b - (this.amount ?? 0);
  }

  submit(u: Account): void {
    if (!this.amountOk() || !this.reason.trim()) { return; }
    const lang = this.i18n.lang();
    const who = u.fullName || u.email;
    if (!confirm(this.i18n.t(this.dir === 'CREDIT' ? 'admin.adjust.confirmCredit' : 'admin.adjust.confirmDebit', { v: fcfa(this.amount!, lang), who }))) { return; }
    this.busy.set(true);
    this.error.set(null);
    this.http.post<AdjustResult>(`${environment.apiBase}/admin/finance/users/${u.id}/adjust`,
      { direction: this.dir, amount: this.amount, reason: this.reason.trim() }, { headers: { 'Idempotency-Key': this.key } })
      .subscribe({
        next: r => {
          this.busy.set(false);
          this.done.set(r.alreadyDone ? this.i18n.t('admin.adjust.already')
            : this.i18n.t(r.type === 'ADMIN_CREDIT' ? 'admin.adjust.doneCredit' : 'admin.adjust.doneDebit',
              { who, v: fcfa(r.amount, lang), s: fcfa(r.availableAfter, lang) }));
          this.sel.set(null);
          this.loadHistory();
          window.scrollTo({ top: 0, behavior: 'smooth' });
        },
        error: e => { this.busy.set(false); this.error.set(errorMessage(e, this.i18n)); }
      });
  }

  private loadHistory(): void {
    this.http.get<Adjustment[]>(`${environment.apiBase}/admin/finance/adjustments?limit=30`)
      .subscribe({ next: h => this.history.set(h), error: () => {} });
  }
}
