import { Component, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environments/environment';
import { I18nService } from '../../core/i18n.service';
import { errorMessage } from '../../core/api';
import { Page } from '../../core/models';
import { DateTimePipe, TranslatePipe } from '../../shared/pipes';
import { IconComponent } from '../../shared/icon';
import { auditIcon, auditLabel } from './admin-ui';

interface AuditRow { id: number; actorUserId: number | null; action: string; entityType: string | null; entityId: string | null;
  details: string | null; ipAddress: string | null; createdAt: string; }

@Component({
  selector: 'kf-admin-audit',
  imports: [TranslatePipe, DateTimePipe, IconComponent],
  template: `
    <div class="alert alert-info imm"><kf-icon name="lock" [size]="18" /><span>{{ 'admin.auditImmutable' | t }}</span></div>
    @if (error()) { <div class="alert alert-danger">{{ error() }}</div> }
    <section class="panel">
      <div class="table-wrap">
        <table class="adm-table">
          <thead><tr><th>{{ 'admin.action' | t }}</th><th>{{ 'admin.actor' | t }}</th><th>{{ 'admin.entity' | t }}</th><th>{{ 'admin.details' | t }}</th><th>IP</th><th>{{ 'common.date' | t }}</th></tr></thead>
          <tbody>
            @for (a of page()?.content ?? []; track a.id) {
              <tr>
                <td><div class="act"><span class="act-ico"><kf-icon [name]="auditIcon(a.action)" [size]="15" /></span>
                  <span><strong class="strong">{{ auditLabel(a.action) }}</strong><small class="sub code">{{ a.action }}</small></span></div></td>
                <td class="nowrap">@if (a.actorUserId) { {{ 'admin.userNo' | t: { id: a.actorUserId } }} } @else { <span class="pill plain">{{ 'admin.dash.bySystem' | t }}</span> }</td>
                <td class="small nowrap">{{ a.entityType }} <span class="muted">{{ a.entityId }}</span></td>
                <td class="small details" [attr.title]="a.details">{{ a.details }}</td>
                <td class="small muted nowrap">{{ a.ipAddress }}</td>
                <td class="small muted nowrap">{{ a.createdAt | dt }}</td>
              </tr>
            } @empty { <tr><td colspan="6"><div class="empty-state"><kf-icon name="clock" [size]="22" />{{ page() ? ('common.empty' | t) : ('admin.loading' | t) }}</div></td></tr> }
          </tbody>
        </table>
      </div>
      <div class="pager"><span>{{ 'admin.pageOf' | t: { p: (page()?.page ?? 0) + 1, n: page()?.totalPages || 1 } }}</span>
        <span class="btns">
          <button class="btn btn-outline-primary btn-sm" [disabled]="(page()?.page ?? 0) === 0" (click)="load((page()?.page ?? 0) - 1)" aria-label="‹">‹</button>
          <button class="btn btn-outline-primary btn-sm" [disabled]="(page()?.page ?? 0) + 1 >= (page()?.totalPages ?? 0)" (click)="load((page()?.page ?? 0) + 1)" aria-label="›">›</button>
        </span></div>
    </section>
  `,
  styles: `
    .imm { display: flex; align-items: center; gap: .6rem; }
    .act { display: flex; align-items: center; gap: .65rem; }
    .act-ico { width: 30px; height: 30px; border-radius: 9px; display: grid; place-items: center; flex: none; background: var(--bg); color: var(--ink-600); border: 1px solid var(--line); }
    .code { font-family: ui-monospace, "Cascadia Code", Consolas, monospace; font-size: .68rem !important; }
    .details { max-width: 32ch; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  `
})
export class AdminAuditPage {
  readonly auditIcon = auditIcon;
  readonly auditLabel = auditLabel;
  private http = inject(HttpClient);
  private i18n = inject(I18nService);
  readonly page = signal<Page<AuditRow> | null>(null);
  readonly error = signal<string | null>(null);

  constructor() {
    this.load(0);
  }

  load(p: number): void {
    this.http.get<Page<AuditRow>>(`${environment.apiBase}/admin/audit-logs?page=${p}`)
      .subscribe({ next: r => this.page.set(r), error: e => this.error.set(errorMessage(e, this.i18n)) });
  }
}
