import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { environment } from '../../../environments/environment';
import { I18nService } from '../../core/i18n.service';
import { errorMessage } from '../../core/api';
import { Page } from '../../core/models';
import { DateTimePipe, TranslatePipe } from '../../shared/pipes';
import { IconComponent } from '../../shared/icon';
import { ConfirmDialogComponent } from '../../shared/confirm-dialog';
import { STAFF_ROLES, auditIcon, auditLabel, initialsOf, statusTone } from './admin-ui';

interface StaffUser { id: number; userCode: string; email: string; phone: string; status: string; roles: string[]; createdAt: string;
  loginBlocked: boolean; lastSeenAt: string | null; }
interface SessionRow { id: number; ipAddress: string | null; userAgent: string | null; createdAt: string; lastUsedAt: string | null; revokedAt: string | null; }
interface StaffDetail { user: StaffUser; firstName: string | null; lastName: string | null; sessions: SessionRow[]; }
interface ActivityRow { id: number; action: string; entityType: string | null; entityId: string | null; details: string | null; ipAddress: string | null; createdAt: string; }
interface RoleInfo { code: string; name: string; description: string | null; permissions: string[]; }
type Filter = 'all' | 'actions' | 'views';
type Pending = 'suspend' | 'reactivate' | 'remove' | 'reset' | null;

/** Pages de la console reconnues dans le journal (chemin de l'API → libellé du menu). */
const PAGES: [string, string][] = [
  ['/api/v1/admin/users', 'admin.nav.users'], ['/api/v1/admin/staff', 'admin.nav.users'], ['/api/v1/admin/kyc', 'admin.nav.verifications'],
  ['/api/v1/admin/verifications', 'admin.nav.verifications'], ['/api/v1/admin/transactions', 'admin.nav.transactions'],
  ['/api/v1/admin/disputes', 'admin.nav.disputes'], ['/api/v1/admin/commission-rules', 'admin.nav.rules'], ['/api/v1/admin/fee-rules', 'admin.nav.rules'],
  ['/api/v1/admin/config-changes', 'admin.nav.changes'], ['/api/v1/admin/reconciliation', 'admin.nav.reconciliation'],
  ['/api/v1/admin/payments', 'admin.nav.reconciliation'], ['/api/v1/admin/audit', 'admin.nav.audit'], ['/api/v1/admin/analytics', 'admin.nav.analytics'],
  ['/api/v1/admin/activity', 'admin.nav.activity'], ['/api/v1/admin/leads', 'admin.nav.leads'], ['/api/v1/chat', 'admin.nav.messages']
];

/**
 * Fiche d'un membre du personnel, réservée au super administrateur : tâches confiées (rôles), blocage,
 * retrait définitif de l'accès, appareils connectés et tout ce qu'il a fait ou consulté dans la console.
 */
@Component({
  selector: 'kf-admin-staff-detail',
  imports: [FormsModule, RouterLink, TranslatePipe, DateTimePipe, IconComponent, ConfirmDialogComponent],
  template: `
    <a class="btn btn-outline-primary btn-sm back" routerLink="/admin/users"><kf-icon name="arrowLeft" [size]="15" />{{ 'admin.nav.users' | t }}</a>
    @if (error()) { <div class="alert alert-danger">{{ error() }}</div> }
    @if (notice()) { <div class="alert alert-success">{{ notice() }}</div> }

    @if (d(); as d) {
      <section class="panel head">
        <span class="big-av">{{ initials() }}</span>
        <div class="id">
          <h2>{{ fullName() }}</h2>
          <p class="muted"><span class="mono">{{ d.user.userCode }}</span> · {{ d.user.email }} · {{ d.user.phone }}</p>
          <div class="stack-pills">
            <span class="pill" [attr.data-tone]="tone(d.user.status)">{{ 'admin.userStatus.' + d.user.status | t }}</span>
            @for (r of d.user.roles; track r) { <span class="pill plain">{{ 'admin.role.' + r | t }}</span> }
            @if (d.user.lastSeenAt) { <span class="pill plain"><kf-icon name="clock" [size]="12" />{{ 'admin.staff.lastSeen' | t: { when: (d.user.lastSeenAt | dt) } }}</span> }
          </div>
        </div>
        @if (d.user.status !== 'CLOSED') {
          <div class="acts">
            <a class="btn btn-outline-primary btn-sm" routerLink="/admin/messages" [queryParams]="{ to: d.user.userCode }"><kf-icon name="message" [size]="15" />{{ 'admin.writeTo' | t }}</a>
            <button class="btn btn-outline-primary btn-sm" (click)="ask('reset')"><kf-icon name="key" [size]="15" />{{ 'admin.newPassword' | t }}</button>
            @if (d.user.status === 'ACTIVE') { <button class="btn btn-outline-primary btn-sm danger-txt" (click)="ask('suspend')"><kf-icon name="lock" [size]="15" />{{ 'admin.staff.block' | t }}</button> }
            @else { <button class="btn btn-outline-primary btn-sm" (click)="ask('reactivate')"><kf-icon name="check" [size]="15" />{{ 'admin.staff.unblock' | t }}</button> }
            <button class="btn btn-danger btn-sm" (click)="ask('remove')"><kf-icon name="trash" [size]="15" />{{ 'admin.staff.remove' | t }}</button>
          </div>
        } @else {
          <p class="closed"><kf-icon name="lock" [size]="15" />{{ 'admin.staff.closed' | t }}</p>
        }
      </section>

      <div class="grid">
        <section class="panel">
          <header class="panel-head"><div><h3>{{ 'admin.staff.tasks' | t }}</h3><p>{{ 'admin.staff.tasksSub' | t }}</p></div></header>
          <div class="roles">
            @for (r of roleList; track r) {
              <label class="role" [class.on]="roles().has(r)">
                <input type="checkbox" [checked]="roles().has(r)" (change)="toggleRole(r)" [disabled]="d.user.status === 'CLOSED'" />
                <span><strong>{{ 'admin.role.' + r | t }}</strong>
                  @if (roleInfo()[r]; as info) { <small>{{ info.description }}</small> }</span>
              </label>
            }
          </div>
          <div class="save">
            <small class="muted">{{ 'admin.staff.rolesNote' | t }}</small>
            <button class="btn btn-primary btn-sm" (click)="saveRoles()" [disabled]="busy() || !rolesChanged() || roles().size === 0">{{ 'common.save' | t }}</button>
          </div>
        </section>

        <section class="panel">
          <header class="panel-head"><div><h3>{{ 'admin.staff.sessions' | t }}</h3><p>{{ 'admin.staff.sessionsSub' | t }}</p></div></header>
          <ul class="sessions">
            @for (s of d.sessions; track s.id) {
              <li><kf-icon [name]="device(s.userAgent)" [size]="16" />
                <span><strong>{{ browser(s.userAgent) }}</strong><small class="muted">{{ s.ipAddress }} · {{ (s.lastUsedAt ?? s.createdAt) | dt }}</small></span>
                @if (s.revokedAt) { <span class="pill plain">{{ 'admin.staff.ended' | t }}</span> } @else { <span class="pill" data-tone="green">{{ 'admin.staff.active' | t }}</span> }
              </li>
            } @empty { <li class="muted">{{ 'common.empty' | t }}</li> }
          </ul>
        </section>
      </div>

      <section class="panel">
        <header class="panel-head">
          <div><h3>{{ 'admin.staff.activity' | t }}</h3><p>{{ 'admin.staff.activitySub' | t }}</p></div>
          <div class="seg" role="tablist">
            @for (f of filters; track f) {
              <button type="button" role="tab" [class.on]="filter() === f" [attr.aria-selected]="filter() === f" (click)="setFilter(f)">{{ 'admin.staff.f.' + f | t }}</button>
            }
          </div>
        </header>
        <div class="table-wrap">
          <table class="adm-table">
            <thead><tr><th>{{ 'common.date' | t }}</th><th>{{ 'admin.action' | t }}</th><th>{{ 'admin.details' | t }}</th><th>IP</th></tr></thead>
            <tbody>
              @for (a of activity()?.content ?? []; track a.id) {
                <tr>
                  <td class="small muted nowrap">{{ a.createdAt | dt }}</td>
                  <td><div class="act"><span class="act-ico"><kf-icon [name]="a.action === 'STAFF_VIEW' ? 'eye' : auditIcon(a.action)" [size]="14" /></span>
                    <span><strong class="strong">{{ describe(a) }}</strong><small class="sub code">{{ a.action }}</small></span></div></td>
                  <td class="small details" [attr.title]="a.details">{{ a.details }} @if (a.entityId && a.entityType !== 'API') { <span class="muted">· {{ a.entityType }} {{ a.entityId }}</span> }</td>
                  <td class="small muted nowrap">{{ a.ipAddress }}</td>
                </tr>
              } @empty { <tr><td colspan="4"><div class="empty-state"><kf-icon name="clock" [size]="22" />{{ activity() ? ('admin.staff.noActivity' | t) : ('admin.loading' | t) }}</div></td></tr> }
            </tbody>
          </table>
        </div>
        @if ((activity()?.totalPages ?? 0) > 1) {
          <div class="pager"><span>{{ 'admin.pageOf' | t: { p: (activity()?.page ?? 0) + 1, n: activity()?.totalPages ?? 1 } }}</span>
            <span class="btns">
              <button class="btn btn-outline-primary btn-sm" [disabled]="(activity()?.page ?? 0) === 0" (click)="loadActivity((activity()?.page ?? 0) - 1)" aria-label="‹">‹</button>
              <button class="btn btn-outline-primary btn-sm" [disabled]="(activity()?.page ?? 0) + 1 >= (activity()?.totalPages ?? 0)" (click)="loadActivity((activity()?.page ?? 0) + 1)" aria-label="›">›</button>
            </span></div>
        }
      </section>
    } @else if (!error()) {
      <div class="empty-state">{{ 'admin.loading' | t }}</div>
    }

    <kf-confirm-dialog [open]="pending() !== null" [heading]="('admin.staff.confirm.' + pending()) | t: { name: fullName() }"
                       [confirmLabel]="('admin.staff.do.' + pending()) | t" [cancelLabel]="'common.cancel' | t"
                       [tone]="pending() === 'reactivate' || pending() === 'reset' ? 'primary' : 'danger'"
                       [icon]="pending() === 'remove' ? 'trash' : pending() === 'reset' ? 'key' : 'lock'" [busy]="busy()"
                       [confirmDisabled]="needsReason() && reason.trim().length < 3" (confirmed)="confirm()" (cancelled)="pending.set(null)">
      <p>{{ ('admin.staff.explain.' + pending()) | t }}</p>
      @if (needsReason()) {
        <label class="fld">{{ 'admin.staff.reason' | t }}<textarea rows="2" [(ngModel)]="reason" maxlength="300"></textarea></label>
      }
    </kf-confirm-dialog>
  `,
  styles: `
    .back { margin-bottom: .8rem; }
    .head { display: flex; gap: 1rem; align-items: center; flex-wrap: wrap; }
    .big-av { width: 60px; height: 60px; border-radius: 18px; display: grid; place-items: center; font-weight: 800; font-size: 1.2rem; background: linear-gradient(135deg, #24467f, #07152e); color: #e8cd78; }
    .id { flex: 1; min-width: 240px; }
    .id h2 { margin: 0 0 .15rem; font-size: 1.25rem; }
    .id p { margin: 0 0 .45rem; font-size: .86rem; }
    .acts { display: flex; gap: .4rem; flex-wrap: wrap; }
    .closed { display: flex; gap: .4rem; align-items: center; color: var(--red-600, #dc3545); font-weight: 600; margin: 0; }
    .grid { display: grid; grid-template-columns: 3fr 2fr; gap: 1rem; margin: 1rem 0; }
    @media (max-width: 960px) { .grid { grid-template-columns: 1fr; } }
    .roles { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: .5rem; }
    .role { display: flex; gap: .55rem; align-items: flex-start; padding: .6rem .7rem; border: 1px solid var(--line); border-radius: 12px; cursor: pointer; }
    .role.on { border-color: var(--brand); background: color-mix(in srgb, var(--brand) 6%, transparent); }
    .role span { display: grid; gap: .1rem; }
    .role small { color: var(--ink-500); font-size: .74rem; line-height: 1.3; }
    .save { display: flex; justify-content: space-between; gap: .8rem; align-items: center; margin-top: .8rem; flex-wrap: wrap; }
    .sessions { list-style: none; margin: 0; padding: 0; display: grid; gap: .5rem; }
    .sessions li { display: flex; gap: .6rem; align-items: center; padding: .5rem 0; border-bottom: 1px solid var(--line); }
    .sessions li > span:nth-child(2) { flex: 1; display: grid; font-size: .85rem; }
    .seg { display: inline-flex; gap: .2rem; padding: .2rem; background: var(--bg); border-radius: 10px; }
    .seg button { border: 0; background: none; padding: .35rem .75rem; border-radius: 8px; font-weight: 600; font-size: .8rem; cursor: pointer; color: var(--ink-500); }
    .seg button.on { background: var(--surface); color: inherit; box-shadow: 0 1px 2px rgba(0,0,0,.08); }
    .act { display: flex; align-items: center; gap: .6rem; }
    .act-ico { width: 28px; height: 28px; border-radius: 8px; display: grid; place-items: center; flex: none; background: var(--bg); border: 1px solid var(--line); }
    .code { font-family: ui-monospace, Consolas, monospace; font-size: .66rem !important; }
    .details { max-width: 46ch; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .fld { display: grid; gap: .35rem; font-weight: 600; font-size: .86rem; margin-top: .6rem; }
    .fld textarea { font: inherit; padding: .5rem .7rem; border: 1px solid var(--line); border-radius: 10px; resize: vertical; }
  `
})
export class AdminStaffDetailPage {
  private readonly http = inject(HttpClient);
  private readonly i18n = inject(I18nService);
  private readonly api = `${environment.apiBase}/admin`;

  readonly id = input.required<string>();
  readonly roleList = STAFF_ROLES;
  readonly filters: Filter[] = ['all', 'actions', 'views'];
  readonly auditIcon = auditIcon;
  readonly tone = statusTone;

  readonly d = signal<StaffDetail | null>(null);
  readonly activity = signal<Page<ActivityRow> | null>(null);
  readonly filter = signal<Filter>('all');
  readonly roles = signal<Set<string>>(new Set());
  readonly roleInfo = signal<Record<string, RoleInfo>>({});
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);
  readonly notice = signal<string | null>(null);
  readonly pending = signal<Pending>(null);
  reason = '';

  readonly fullName = computed(() => {
    const d = this.d();
    return [d?.firstName, d?.lastName].filter(Boolean).join(' ') || d?.user.email || '';
  });
  readonly initials = computed(() => initialsOf(this.fullName()));
  readonly rolesChanged = computed(() => {
    const cur = new Set((this.d()?.user.roles ?? []).filter(r => r !== 'USER'));
    const next = this.roles();
    return cur.size !== next.size || [...next].some(r => !cur.has(r));
  });
  readonly needsReason = computed(() => this.pending() === 'suspend' || this.pending() === 'reactivate' || this.pending() === 'remove');

  constructor() {
    effect(() => { this.id(); untracked(() => { this.load(); this.loadActivity(0); }); });
    this.http.get<RoleInfo[]>(`${this.api}/roles`).subscribe({
      next: l => this.roleInfo.set(Object.fromEntries(l.map(r => [r.code, r]))), error: () => {}
    });
  }

  load(): void {
    this.http.get<StaffDetail>(`${this.api}/staff/${this.id()}`).subscribe({
      next: d => { this.d.set(d); this.roles.set(new Set(d.user.roles.filter(r => STAFF_ROLES.includes(r)))); },
      error: e => this.error.set(errorMessage(e, this.i18n))
    });
  }

  loadActivity(page: number): void {
    this.http.get<Page<ActivityRow>>(`${this.api}/staff/${this.id()}/activity?filter=${this.filter()}&page=${page}`).subscribe({
      next: p => this.activity.set(p), error: e => this.error.set(errorMessage(e, this.i18n))
    });
  }

  setFilter(f: Filter): void {
    this.filter.set(f);
    this.activity.set(null);
    this.loadActivity(0);
  }

  toggleRole(r: string): void {
    this.roles.update(s => { const n = new Set(s); if (n.has(r)) { n.delete(r); } else { n.add(r); } return n; });
  }

  saveRoles(): void {
    this.run(this.http.put(`${this.api}/staff/${this.id()}/roles`, { roles: [...this.roles()] }), 'admin.staff.rolesSaved');
  }

  ask(p: Exclude<Pending, null>): void {
    this.reason = '';
    this.pending.set(p);
  }

  confirm(): void {
    const id = this.id();
    switch (this.pending()) {
      case 'suspend': this.run(this.http.put(`${this.api}/users/${id}/status`, { status: 'SUSPENDED', reason: this.reason.trim() }), 'admin.staff.blocked'); break;
      case 'reactivate': this.run(this.http.put(`${this.api}/users/${id}/status`, { status: 'ACTIVE', reason: this.reason.trim() }), 'admin.staff.unblocked'); break;
      case 'remove': this.run(this.http.post(`${this.api}/staff/${id}/remove-access`, { reason: this.reason.trim() }), 'admin.staff.removed'); break;
      case 'reset': this.run(this.http.post(`${this.api}/staff/${id}/reset-password`, {}), 'admin.staff.resetDone'); break;
    }
  }

  private run(obs: ReturnType<HttpClient['post']>, okKey: string): void {
    this.busy.set(true);
    this.error.set(null);
    this.notice.set(null);
    obs.subscribe({
      next: () => { this.busy.set(false); this.pending.set(null); this.notice.set(this.i18n.t(okKey)); this.load(); this.loadActivity(0); },
      error: e => { this.busy.set(false); this.pending.set(null); this.error.set(errorMessage(e, this.i18n)); }
    });
  }

  /** Libellé lisible : page consultée, action dans la console ou entrée métier du journal. */
  describe(a: ActivityRow): string {
    if (a.action === 'STAFF_VIEW' || a.action === 'STAFF_ACTION') {
      const [method, path] = (a.details ?? '').split(' ');
      const page = PAGES.find(([p]) => (path ?? '').startsWith(p));
      const where = page ? this.i18n.t(page[1]) : (path ?? '').split('?')[0];
      if (a.action === 'STAFF_VIEW') { return this.i18n.t('admin.staff.viewed', { page: where }); }
      return this.i18n.t('admin.staff.acted.' + (['POST', 'PUT', 'PATCH', 'DELETE'].includes(method) ? method : 'POST'), { page: where });
    }
    return auditLabel(a.action);
  }

  device(ua: string | null): string {
    return /Mobi|Android|iPhone/i.test(ua ?? '') ? 'smartphone' : /iPad|Tablet/i.test(ua ?? '') ? 'tablet' : 'monitor';
  }

  browser(ua: string | null): string {
    const u = ua ?? '';
    const b = /Edg\//.test(u) ? 'Edge' : /OPR\//.test(u) ? 'Opera' : /Chrome\//.test(u) ? 'Chrome' : /Firefox\//.test(u) ? 'Firefox' : /Safari\//.test(u) ? 'Safari' : '—';
    const os = /Windows/.test(u) ? 'Windows' : /Android/.test(u) ? 'Android' : /iPhone|iPad/.test(u) ? 'iOS' : /Mac OS/.test(u) ? 'macOS' : /Linux/.test(u) ? 'Linux' : '';
    return os ? `${b} · ${os}` : b;
  }
}
