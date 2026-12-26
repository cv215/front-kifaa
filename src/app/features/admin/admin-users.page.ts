import { Component, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { environment } from '../../../environments/environment';
import { SessionService } from '../../core/session.service';
import { I18nService } from '../../core/i18n.service';
import { errorMessage } from '../../core/api';
import { Page } from '../../core/models';
import { IconComponent } from '../../shared/icon';
import { DateTimePipe, FcfaPipe, TranslatePipe, fcfa } from '../../shared/pipes';
import { STAFF_ROLES, initialsOf, statusTone } from './admin-ui';

interface AdminUser { id: number; userCode: string; email: string; phone: string; accountType: string; status: string;
  roles: string[]; emailVerified: boolean; phoneVerified: boolean; kycStatus: string; createdAt: string;
  loginBlocked: boolean; lockedUntil: string | null; fullName?: string | null; }
interface Adjustment { reference: string; type: string; userId: number; userCode: string; amount: number; sdBefore: number; sdAfter: number;
  createdAt: string; description: string | null; }
interface AdjustResult { reference: string; type: string; amount: number; availableBefore: number; availableAfter: number; alreadyDone: boolean; }

@Component({
  selector: 'kf-admin-users',
  imports: [FormsModule, RouterLink, TranslatePipe, DateTimePipe, FcfaPipe, IconComponent],
  template: `
    @if (error()) { <div class="alert alert-danger">{{ error() }}</div> }
    @if (created(); as c) {
      <div class="panel created">
        <span class="created-ico"><kf-icon name="check" [size]="20" /></span>
        <div>
          <strong>{{ (c.reset ? 'admin.staffPasswordReset' : 'admin.staffCreated') | t: { email: c.email } }}</strong>
          <p class="sent">{{ 'admin.credentialsSent' | t: { to: c.sentTo } }}</p>
          <small class="muted">{{ 'admin.tempPasswordNote' | t }}</small>
        </div>
      </div>
    }
    @if (adjustDone(); as m) { <div class="alert alert-success adj-done" role="status"><kf-icon name="check" [size]="16" />{{ m }}</div> }

    @if (adj(); as a) {
      <section class="panel adj" aria-labelledby="adj-title">
        <header class="panel-head"><div><h3 id="adj-title">{{ 'admin.adjust.title' | t }}</h3><p>{{ 'admin.adjust.sub' | t }}</p></div></header>
        <div class="adj-who">
          <span class="who-av">{{ initials(a.fullName || a.email) }}</span>
          <span class="who-txt"><strong>{{ a.fullName || a.email }}</strong><small><span class="mono">{{ a.userCode }}</span> · {{ a.email }}</small></span>
          <span class="adj-bal"><small>{{ 'admin.adjust.available' | t }}</small><strong>{{ adjBalance() === null ? '…' : (adjBalance() | fcfa) }}</strong></span>
        </div>
        <div class="adj-dir" role="radiogroup" [attr.aria-label]="'admin.adjust.title' | t">
          <button type="button" role="radio" [attr.aria-checked]="adjDir === 'CREDIT'" [class.on]="adjDir === 'CREDIT'" class="credit" (click)="adjDir = 'CREDIT'">
            <kf-icon name="arrowDownLeft" [size]="16" />{{ 'admin.adjust.credit' | t }}</button>
          <button type="button" role="radio" [attr.aria-checked]="adjDir === 'DEBIT'" [class.on]="adjDir === 'DEBIT'" class="debit" (click)="adjDir = 'DEBIT'">
            <kf-icon name="arrowUpRight" [size]="16" />{{ 'admin.adjust.debit' | t }}</button>
        </div>
        <div class="grid grid-2">
          <div class="field"><label for="adj-amt">{{ 'admin.adjust.amount' | t }}</label>
            <input id="adj-amt" type="number" inputmode="numeric" min="1" step="1" [(ngModel)]="adjAmount" placeholder="1000"></div>
          <div class="field"><label for="adj-why">{{ 'admin.adjust.reason' | t }}</label>
            <input id="adj-why" maxlength="400" [(ngModel)]="adjReason" [placeholder]="'admin.adjust.reasonPh' | t"></div>
        </div>
        @if (adjBalance() !== null && amountOk()) {
          @if (tooMuch()) { <p class="adj-note bad"><kf-icon name="alert" [size]="14" />{{ 'admin.adjust.tooMuch' | t: { v: (adjBalance() | fcfa) } }}</p> }
          @else { <p class="adj-note"><kf-icon name="wallet" [size]="14" />{{ 'admin.adjust.after' | t: { v: (afterBalance() | fcfa) } }}</p> }
        }
        <div class="adj-actions">
          <button class="btn" [class.btn-primary]="adjDir === 'CREDIT'" [class.btn-danger]="adjDir === 'DEBIT'" (click)="submitAdjust(a)"
                  [disabled]="busy() || !amountOk() || !adjReason.trim() || tooMuch() || adjBalance() === null">
            {{ (adjDir === 'CREDIT' ? 'admin.adjust.submitCredit' : 'admin.adjust.submitDebit') | t: { v: amountOk() ? (adjAmount! | fcfa) : '' } }}</button>
          <button class="btn btn-outline-primary" (click)="closeAdjust()">{{ 'admin.adjust.cancel' | t }}</button>
        </div>
      </section>
    }

    <section class="panel">
      <div class="toolbar">
        <label class="search"><kf-icon name="search" [size]="17" /><span class="sr-only">{{ 'admin.search' | t }}</span>
          <input [(ngModel)]="q" [placeholder]="'admin.search' | t" (keyup.enter)="load(0)"></label>
        <button class="btn btn-primary" (click)="load(0)">{{ 'admin.searchBtn' | t }}</button>
        @if (page(); as p) { <span class="count">{{ 'admin.resultCount' | t: { n: p.totalElements } }}</span> }
      </div>
      <div class="table-wrap">
        <table class="adm-table">
          <thead><tr><th>{{ 'admin.col.user' | t }}</th><th>{{ 'admin.col.profile' | t }}</th><th>{{ 'common.status' | t }}</th><th>{{ 'admin.col.since' | t }}</th><th class="actions"><span class="sr-only">Actions</span></th></tr></thead>
          <tbody>
            @for (u of page()?.content ?? []; track u.id) {
              <tr>
                <td><div class="who"><span class="who-av" [class.staff]="u.accountType === 'STAFF'">{{ initials(u.fullName || u.email) }}</span>
                  <span class="who-txt"><strong>{{ u.fullName || u.email }}@if (u.emailVerified) {<span class="ok-mark" [attr.title]="'admin.verified' | t">✓</span>}</strong>
                    <small>@if (u.fullName) { {{ u.email }} · }<span class="mono">{{ u.userCode }}</span> · {{ u.phone }}
                      @for (r of u.roles; track r) { @if (r !== 'USER') { · {{ 'admin.role.' + r | t }} } }</small></span></div></td>
                <td><div class="stack-pills col"><span class="pill plain">{{ 'admin.dash.type.' + u.accountType | t }}</span>
                  @if (u.accountType !== 'STAFF') { <span class="pill" [attr.data-tone]="statusTone(u.kycStatus)">{{ 'kyc.status.' + u.kycStatus | t }}</span> }</div></td>
                <td><div class="stack-pills">
                  <span class="pill" [attr.data-tone]="statusTone(u.status)">{{ 'admin.userStatus.' + u.status | t }}</span>
                  @if (u.loginBlocked) { <span class="pill" data-tone="red">{{ 'admin.loginBlocked' | t }}</span> }
                  @else if (isLocked(u)) { <span class="pill" data-tone="amber">{{ 'admin.loginLocked' | t: { time: (u.lockedUntil | dt) } }}</span> }
                </div></td>
                <td class="muted nowrap">{{ day(u.createdAt) }}</td>
                <td class="actions">
                  @if (isSuper && u.accountType !== 'STAFF' && u.status !== 'CLOSED') {
                    <button class="btn btn-sm btn-primary" (click)="openAdjust(u)"><kf-icon name="wallet" [size]="14" />{{ 'admin.adjust.btn' | t }}</button> }
                  @if (canManage && (u.loginBlocked || isLocked(u))) {
                    <button class="btn btn-sm btn-primary" (click)="unblock(u)">{{ 'admin.unblockLogin' | t }}</button> }
                  @if (canManage && !u.roles.includes('SUPER_ADMIN')) {
                    @if (u.status === 'ACTIVE') { <button class="btn btn-sm btn-outline-primary danger-txt" (click)="setStatus(u, 'SUSPENDED')">{{ 'admin.suspend' | t }}</button> }
                    @else { <button class="btn btn-sm btn-outline-primary" (click)="setStatus(u, 'ACTIVE')">{{ 'admin.reactivate' | t }}</button> } }
                  @if (canWrite(u)) {
                    <a class="btn btn-sm btn-outline-primary" [routerLink]="'/admin/messages'" [queryParams]="{ to: u.userCode }">{{ 'admin.writeTo' | t }}</a> }
                  @if (canCreateStaff && u.accountType === 'STAFF' && !u.roles.includes('SUPER_ADMIN')) {
                    <a class="btn btn-sm btn-primary" [routerLink]="['/admin/staff', u.id]">{{ 'admin.manageStaff' | t }}</a>
                    <button class="btn btn-sm btn-outline-primary" (click)="resetPassword(u)" [disabled]="busy()" [attr.title]="'admin.newPasswordHint' | t">{{ 'admin.newPassword' | t }}</button> }
                </td>
              </tr>
            } @empty {
              <tr><td colspan="5"><div class="empty-state"><kf-icon name="user" [size]="22" />{{ page() ? ('admin.noUser' | t) : ('admin.loading' | t) }}</div></td></tr>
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

    @if (isSuper) {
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
    }

    @if (canCreateStaff) {
      <section class="panel">
        <header class="panel-head"><div><h3>{{ 'admin.createStaff' | t }}</h3><p>{{ 'admin.createStaffSub' | t }}</p></div></header>
        <div class="grid grid-2">
          <div class="field"><label for="se">{{ 'auth.email' | t }}</label><input id="se" type="email" [(ngModel)]="staff.email"></div>
          <div class="field"><label for="sp">{{ 'auth.phone' | t }}</label><input id="sp" [(ngModel)]="staff.phone" placeholder="+237…"></div>
          <div class="field"><label for="sf">{{ 'auth.firstName' | t }}</label><input id="sf" [(ngModel)]="staff.firstName"></div>
          <div class="field"><label for="sl">{{ 'auth.lastName' | t }}</label><input id="sl" [(ngModel)]="staff.lastName"></div>
        </div>
        <p class="lbl">{{ 'admin.roles' | t }}</p>
        <div class="role-pick">
          @for (r of staffRoles; track r) {
            <label class="role-opt" [class.on]="roles.has(r)">
              <input type="checkbox" [checked]="roles.has(r)" (change)="toggle(r)">
              <span class="box" aria-hidden="true"><kf-icon name="check" [size]="13" /></span>
              {{ 'admin.role.' + r | t }}
            </label>
          }
        </div>
        <button class="btn btn-primary" (click)="createStaff()" [disabled]="busy() || !staff.email || !staff.phone || roles.size === 0">
          <kf-icon name="plus" [size]="16" />{{ 'admin.createStaff' | t }}</button>
      </section>
    }
  `,
  styles: `
    .adj { border-color: color-mix(in srgb, var(--brand) 35%, var(--line)); }
    .adj-done { display: flex; align-items: center; gap: .5rem; }
    .adj-who { display: flex; align-items: center; gap: .8rem; padding: .8rem 1rem; border: 1px solid var(--line); border-radius: 12px; background: var(--surface-2, var(--surface)); margin-bottom: 1rem; flex-wrap: wrap; }
    .adj-who .who-txt { display: flex; flex-direction: column; min-width: 0; }
    .adj-who .who-txt small { color: var(--ink-600); }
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
    .stack-pills { display: flex; flex-wrap: wrap; gap: .3rem; }
    .stack-pills.col { flex-direction: column; align-items: flex-start; }
    .danger-txt { color: var(--red-700); }
    .created { display: flex; gap: 1rem; align-items: flex-start; border-color: color-mix(in srgb, var(--brand) 35%, var(--line)); background: var(--brand-50); }
    .created-ico { width: 40px; height: 40px; border-radius: 12px; display: grid; place-items: center; flex: none; background: var(--brand); color: var(--on-brand); }
    .created strong { display: block; color: var(--ink-900); margin-bottom: .5rem; }
    .sent { margin: 0 0 .3rem; color: var(--ink-800); }
    .lbl { font-size: .82rem; font-weight: 600; color: var(--ink-800); margin: .4rem 0 .6rem; }
    .role-pick { display: flex; flex-wrap: wrap; gap: .5rem; margin-bottom: 1.2rem; }
    .role-opt { position: relative; display: inline-flex; align-items: center; gap: .5rem; padding: .5rem .85rem; border-radius: 999px; cursor: pointer;
      border: 1px solid var(--line); background: var(--surface); font-size: .82rem; font-weight: 500; color: var(--ink-800); transition: all .15s; }
    .role-opt:hover { border-color: color-mix(in srgb, var(--brand) 45%, var(--line)); }
    .role-opt input { position: absolute; opacity: 0; pointer-events: none; }
    .role-opt .box { width: 18px; height: 18px; border-radius: 5px; border: 1.5px solid var(--ink-400); display: grid; place-items: center; color: transparent; }
    .role-opt.on { background: var(--brand-50); border-color: var(--brand); color: var(--brand); font-weight: 600; }
    .role-opt.on .box { background: var(--brand); border-color: var(--brand); color: var(--on-brand); }
    .role-opt:has(input:focus-visible) { outline: 3px solid rgba(16, 42, 86, .35); outline-offset: 2px; }
  `
})
export class AdminUsersPage {
  private http = inject(HttpClient);
  private i18n = inject(I18nService);
  private session = inject(SessionService);
  readonly canManage = this.session.hasPermission('USER_MANAGE');
  readonly canCreateStaff = this.session.hasPermission('STAFF_MANAGE');
  /** Crédit / débit manuel d'un compte : Super Admin uniquement (contrôlé aussi côté serveur). */
  readonly isSuper = this.session.user()?.roles.includes('SUPER_ADMIN') ?? false;
  readonly adj = signal<AdminUser | null>(null);
  readonly adjBalance = signal<number | null>(null);
  readonly adjustDone = signal<string | null>(null);
  readonly history = signal<Adjustment[]>([]);
  adjDir: 'CREDIT' | 'DEBIT' = 'CREDIT';
  adjAmount: number | null = null;
  adjReason = '';
  /** Une clé par opération : un double clic ou une connexion coupée ne crédite/débite qu'une fois. */
  private adjKey = '';
  readonly staffRoles = STAFF_ROLES;
  private readonly canSupport = this.session.hasPermission('SUPPORT_CHAT');
  private readonly canAnyone = this.session.hasPermission('CHAT_ANYONE');
  readonly page = signal<Page<AdminUser> | null>(null);
  /** Compte créé (ou nouveau mot de passe) : le mot de passe provisoire part uniquement par e-mail, jamais à l'écran. */
  readonly created = signal<{ email: string; sentTo: string; reset: boolean } | null>(null);
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);
  readonly statusTone = statusTone;
  readonly initials = initialsOf;
  q = '';
  staff = { email: '', phone: '', firstName: '', lastName: '' };
  roles = new Set<string>();

  constructor() {
    this.load(0);
    if (this.isSuper) { this.loadHistory(); }
  }

  amountOk(): boolean {
    return this.adjAmount !== null && Number.isInteger(this.adjAmount) && this.adjAmount > 0;
  }

  tooMuch(): boolean {
    return this.adjDir === 'DEBIT' && this.amountOk() && this.adjBalance() !== null && this.adjAmount! > this.adjBalance()!;
  }

  afterBalance(): number {
    const b = this.adjBalance() ?? 0;
    return this.adjDir === 'CREDIT' ? b + (this.adjAmount ?? 0) : b - (this.adjAmount ?? 0);
  }

  openAdjust(u: AdminUser): void {
    this.adj.set(u);
    this.adjDir = 'CREDIT';
    this.adjAmount = null;
    this.adjReason = '';
    this.adjKey = crypto.randomUUID();
    this.adjustDone.set(null);
    this.error.set(null);
    this.adjBalance.set(null);
    this.http.get<{ available: number }>(`${environment.apiBase}/admin/finance/users/${u.id}/wallet`)
      .subscribe({ next: w => this.adjBalance.set(w.available), error: e => this.error.set(errorMessage(e, this.i18n)) });
    setTimeout(() => document.getElementById('adj-amt')?.focus(), 0);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  closeAdjust(): void {
    this.adj.set(null);
  }

  submitAdjust(u: AdminUser): void {
    if (!this.amountOk() || !this.adjReason.trim()) { return; }
    const lang = this.i18n.lang();
    const who = u.fullName || u.email;
    const v = fcfa(this.adjAmount!, lang);
    if (!confirm(this.i18n.t(this.adjDir === 'CREDIT' ? 'admin.adjust.confirmCredit' : 'admin.adjust.confirmDebit', { v, who }))) { return; }
    this.busy.set(true);
    this.error.set(null);
    this.http.post<AdjustResult>(`${environment.apiBase}/admin/finance/users/${u.id}/adjust`,
      { direction: this.adjDir, amount: this.adjAmount, reason: this.adjReason.trim() }, { headers: { 'Idempotency-Key': this.adjKey } })
      .subscribe({
        next: r => {
          this.busy.set(false);
          this.adjustDone.set(r.alreadyDone ? this.i18n.t('admin.adjust.already')
            : this.i18n.t(r.type === 'ADMIN_CREDIT' ? 'admin.adjust.doneCredit' : 'admin.adjust.doneDebit',
              { who, v: fcfa(r.amount, lang), s: fcfa(r.availableAfter, lang) }));
          this.adj.set(null);
          this.loadHistory();
        },
        error: e => { this.busy.set(false); this.error.set(errorMessage(e, this.i18n)); }
      });
  }

  private loadHistory(): void {
    this.http.get<Adjustment[]>(`${environment.apiBase}/admin/finance/adjustments?limit=30`)
      .subscribe({ next: h => this.history.set(h), error: () => {} });
  }

  load(p: number): void {
    this.http.get<Page<AdminUser>>(`${environment.apiBase}/admin/users?page=${p}&q=${encodeURIComponent(this.q)}`)
      .subscribe({ next: r => this.page.set(r), error: e => this.error.set(errorMessage(e, this.i18n)) });
  }

  /** Écrire : service client vers un client, fournisseur ou entreprise ; super administrateur vers tout compte. */
  canWrite(u: AdminUser): boolean {
    if (u.status === 'CLOSED' || u.id === this.session.user()?.id) { return false; }
    return u.accountType === 'STAFF' ? this.canAnyone : this.canSupport || this.canAnyone;
  }

  toggle(r: string): void {
    if (this.roles.has(r)) { this.roles.delete(r); } else { this.roles.add(r); }
  }

  day(v: string): string {
    return new Intl.DateTimeFormat(this.i18n.lang() === 'fr' ? 'fr-FR' : 'en-GB', { dateStyle: 'medium' }).format(new Date(v));
  }

  isLocked(u: AdminUser): boolean {
    return !!u.lockedUntil && new Date(u.lockedUntil).getTime() > Date.now();
  }

  /** Nouveau mot de passe provisoire envoyé par e-mail (ancien mot de passe et sessions annulés). */
  resetPassword(u: AdminUser): void {
    if (!confirm(this.i18n.t('admin.newPasswordConfirm', { email: u.email }))) { return; }
    this.busy.set(true);
    this.error.set(null);
    this.http.post<{ email: string; sentTo: string }>(`${environment.apiBase}/admin/staff/${u.id}/reset-password`, {}).subscribe({
      next: c => { this.busy.set(false); this.created.set({ ...c, reset: true }); },
      error: e => { this.busy.set(false); this.error.set(errorMessage(e, this.i18n)); }
    });
  }

  /** Service client : débloque un compte bloqué après des échecs de connexion (motif obligatoire, journalisé). */
  unblock(u: AdminUser): void {
    const reason = prompt(this.i18n.t('admin.reasonPrompt'));
    if (!reason) { return; }
    this.http.post(`${environment.apiBase}/admin/users/${u.id}/unblock-login`, { reason })
      .subscribe({ next: () => this.load(this.page()?.page ?? 0), error: e => this.error.set(errorMessage(e, this.i18n)) });
  }

  setStatus(u: AdminUser, status: string): void {
    const reason = prompt(this.i18n.t('admin.reasonPrompt'));
    if (!reason) { return; }
    this.http.put(`${environment.apiBase}/admin/users/${u.id}/status`, { status, reason })
      .subscribe({ next: () => this.load(this.page()?.page ?? 0), error: e => this.error.set(errorMessage(e, this.i18n)) });
  }

  createStaff(): void {
    this.busy.set(true);
    this.error.set(null);
    this.http.post<{ email: string; sentTo: string }>(`${environment.apiBase}/admin/staff`, { ...this.staff, roles: [...this.roles] })
      .subscribe({
        next: c => { this.busy.set(false); this.created.set({ ...c, reset: false }); this.staff = { email: '', phone: '', firstName: '', lastName: '' }; this.roles.clear(); this.load(0); },
        error: e => { this.busy.set(false); this.error.set(errorMessage(e, this.i18n)); }
      });
  }
}
