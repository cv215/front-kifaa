import { Component, inject, signal } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { interval } from 'rxjs';
import { environment } from '../../../environments/environment';
import { I18nService } from '../../core/i18n.service';
import { SessionService } from '../../core/session.service';
import { errorMessage } from '../../core/api';
import { DateTimePipe, TranslatePipe } from '../../shared/pipes';
import { IconComponent } from '../../shared/icon';
import { initialsOf } from './admin-ui';

interface Count { total: number; clients: number; suppliers: number; businesses: number; }
interface ActiveUser { id: number; userCode: string; name: string; email: string; phone: string; accountType: string; activeMode: string | null;
  kind: 'CLIENT' | 'SUPPLIER' | 'BUSINESS'; lastSeenAt: string; online: boolean; }
interface ActivityResponse { counts: Record<'online' | 'today' | 'week', Count>; users: ActiveUser[]; onlineMinutes: number; }
type Window = 'online' | 'today' | 'week' | 'month';
type Kind = 'ALL' | 'CLIENT' | 'SUPPLIER' | 'BUSINESS';

/** Clients, fournisseurs et entreprises actifs sur KIFAA (permission USER_ACTIVITY_READ), avec accès direct à la messagerie. */
@Component({
  selector: 'kf-admin-activity',
  imports: [FormsModule, RouterLink, TranslatePipe, DateTimePipe, IconComponent],
  template: `
    @if (error()) { <div class="alert alert-danger">{{ error() }}</div> }
    @if (data(); as d) {
      <div class="kpis">
        @for (w of kpiWindows; track w) {
          <button type="button" class="kpi" [class.on]="window() === w" (click)="setWindow(w)">
            <span class="k-label">@if (w === 'online') { <i class="live"></i> }{{ 'admin.activity.w.' + w | t: { m: d.onlineMinutes } }}</span>
            <strong>{{ d.counts[w].total }}</strong>
            <small>{{ 'admin.activity.split' | t: { c: d.counts[w].clients, s: d.counts[w].suppliers, b: d.counts[w].businesses } }}</small>
          </button>
        }
      </div>
    }

    <section class="panel">
      <div class="filters">
        <div class="seg" role="tablist">
          @for (w of windows; track w) {
            <button type="button" role="tab" [class.on]="window() === w" [attr.aria-selected]="window() === w" (click)="setWindow(w)">{{ 'admin.activity.short.' + w | t }}</button>
          }
        </div>
        <div class="seg" role="tablist">
          @for (k of kinds; track k) {
            <button type="button" role="tab" [class.on]="kind() === k" [attr.aria-selected]="kind() === k" (click)="kind.set(k); load()">{{ 'admin.activity.kind.' + k | t }}</button>
          }
        </div>
        <input class="q" type="search" [(ngModel)]="q" (keydown.enter)="load()" [placeholder]="'admin.activity.search' | t" />
      </div>
      <div class="table-wrap">
        <table class="adm-table">
          <thead><tr><th>{{ 'admin.col.user' | t }}</th><th>{{ 'admin.col.profile' | t }}</th><th>{{ 'admin.activity.lastSeen' | t }}</th><th class="actions"><span class="sr-only">Actions</span></th></tr></thead>
          <tbody>
            @for (u of data()?.users ?? []; track u.id) {
              <tr>
                <td><div class="who"><span class="who-av">{{ initials(u.name || u.email) }}@if (u.online) { <i class="dot"></i> }</span>
                  <span class="who-txt"><strong>{{ u.name || u.email }}</strong><small><span class="mono">{{ u.userCode }}</span> · {{ u.email }} · {{ u.phone }}</small></span></div></td>
                <td><span class="pill" [attr.data-tone]="u.kind === 'BUSINESS' ? 'blue' : u.kind === 'SUPPLIER' ? 'amber' : 'green'">{{ 'admin.activity.one.' + u.kind | t }}</span></td>
                <td class="nowrap">@if (u.online) { <span class="pill" data-tone="green">{{ 'chat.online' | t }}</span> } @else { <span class="muted small">{{ u.lastSeenAt | dt }}</span> }</td>
                <td class="actions">
                  @if (canWrite) { <a class="btn btn-sm btn-primary" routerLink="/admin/messages" [queryParams]="{ to: u.userCode }"><kf-icon name="message" [size]="14" />{{ 'admin.writeTo' | t }}</a> }
                </td>
              </tr>
            } @empty {
              <tr><td colspan="4"><div class="empty-state"><kf-icon name="users" [size]="22" />{{ data() ? ('admin.activity.none' | t) : ('admin.loading' | t) }}</div></td></tr>
            }
          </tbody>
        </table>
      </div>
      <p class="note muted small"><kf-icon name="clock" [size]="13" />{{ 'admin.activity.note' | t: { m: data()?.onlineMinutes ?? 3 } }}</p>
    </section>
  `,
  styles: `
    .kpis { display: grid; grid-template-columns: repeat(3, 1fr); gap: .8rem; margin-bottom: 1rem; }
    @media (max-width: 720px) { .kpis { grid-template-columns: 1fr; } }
    .kpi { text-align: left; border: 1px solid var(--line); background: var(--surface); border-radius: 16px; padding: .9rem 1rem; display: grid; gap: .2rem; cursor: pointer; color: inherit; }
    .kpi.on { border-color: var(--brand); box-shadow: 0 0 0 3px color-mix(in srgb, var(--brand) 15%, transparent); }
    .kpi strong { font-size: 1.8rem; line-height: 1.1; }
    .kpi small, .k-label { color: var(--ink-500); font-size: .8rem; display: inline-flex; gap: .35rem; align-items: center; }
    .live { width: 8px; height: 8px; border-radius: 50%; background: #198754; display: inline-block; box-shadow: 0 0 0 3px rgba(25, 135, 84, .2); }
    .filters { display: flex; flex-wrap: wrap; gap: .6rem; align-items: center; margin-bottom: .8rem; }
    .seg { display: inline-flex; gap: .2rem; padding: .2rem; background: var(--bg); border-radius: 10px; }
    .seg button { border: 0; background: none; padding: .35rem .7rem; border-radius: 8px; font-weight: 600; font-size: .8rem; cursor: pointer; color: var(--ink-500); }
    .seg button.on { background: var(--surface); color: inherit; box-shadow: 0 1px 2px rgba(0,0,0,.08); }
    .q { flex: 1; min-width: 200px; padding: .5rem .75rem; border: 1px solid var(--line); border-radius: 10px; font: inherit; }
    .who-av { position: relative; }
    .dot { position: absolute; right: -2px; bottom: -2px; width: 10px; height: 10px; border-radius: 50%; background: #198754; border: 2px solid var(--surface); }
    .note { display: flex; gap: .35rem; align-items: center; margin: .8rem 0 0; }
  `
})
export class AdminActivityPage {
  private readonly http = inject(HttpClient);
  private readonly i18n = inject(I18nService);
  private readonly session = inject(SessionService);

  readonly windows: Window[] = ['online', 'today', 'week', 'month'];
  readonly kpiWindows = ['online', 'today', 'week'] as const;
  readonly kinds: Kind[] = ['ALL', 'CLIENT', 'SUPPLIER', 'BUSINESS'];
  readonly canWrite = this.session.hasPermission('SUPPORT_CHAT') || this.session.hasPermission('CHAT_ANYONE');
  readonly initials = initialsOf;

  readonly window = signal<Window>('today');
  readonly kind = signal<Kind>('ALL');
  readonly data = signal<ActivityResponse | null>(null);
  readonly error = signal<string | null>(null);
  q = '';

  constructor() {
    this.load();
    // « En ligne » change vite : actualisation toutes les 30 s tant que la page est visible.
    interval(30000).pipe(takeUntilDestroyed()).subscribe(() => { if (!document.hidden) { this.load(); } });
  }

  setWindow(w: Window): void {
    this.window.set(w);
    this.load();
  }

  load(): void {
    let p = new HttpParams().set('window', this.window()).set('kind', this.kind());
    if (this.q.trim()) { p = p.set('q', this.q.trim()); }
    this.http.get<ActivityResponse>(`${environment.apiBase}/admin/activity`, { params: p }).subscribe({
      next: d => { this.data.set(d); this.error.set(null); }, error: e => this.error.set(errorMessage(e, this.i18n))
    });
  }
}
