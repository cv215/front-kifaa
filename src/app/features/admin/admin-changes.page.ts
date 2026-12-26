import { Component, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { environment } from '../../../environments/environment';
import { SessionService } from '../../core/session.service';
import { I18nService } from '../../core/i18n.service';
import { errorMessage } from '../../core/api';
import { DateTimePipe, TranslatePipe } from '../../shared/pipes';
import { IconComponent } from '../../shared/icon';
import { statusTone } from './admin-ui';

interface Change { id: number; changeType: string; targetId: number; summary: string; status: string; requestedBy: number;
  requestedAt: string; decidedBy: number | null; decidedAt: string | null; decisionComment: string | null; }

/** Double approbation : le demandeur ne peut jamais approuver sa propre demande (contrôlé par l'API). */
@Component({
  selector: 'kf-admin-changes',
  imports: [FormsModule, TranslatePipe, DateTimePipe, IconComponent],
  template: `
    @if (error()) { <div class="alert alert-danger">{{ error() }}</div> }
    <div class="alert alert-info sod"><kf-icon name="handshake" [size]="18" /><span>{{ 'admin.sodNote' | t }}</span></div>
    <section class="panel">
      <div class="table-wrap">
        <table class="adm-table">
          <thead><tr><th>#</th><th>{{ 'admin.change' | t }}</th><th>{{ 'admin.requestedBy' | t }}</th><th>{{ 'common.status' | t }}</th><th class="actions"><span class="sr-only">Actions</span></th></tr></thead>
          <tbody>
            @for (c of changes(); track c.id) {
              <tr>
                <td class="muted">{{ c.id }}</td>
                <td><strong class="strong">{{ c.summary }}</strong><small class="sub">{{ c.changeType }} · {{ c.requestedAt | dt }}</small></td>
                <td class="nowrap">{{ 'admin.userNo' | t: { id: c.requestedBy } }} @if (c.requestedBy === me) { <span class="pill plain">{{ 'admin.you' | t }}</span> }</td>
                <td><span class="pill" [attr.data-tone]="statusTone(c.status)">{{ 'admin.changeStatus.' + c.status | t }}</span>
                  @if (c.decisionComment) { <small class="sub">{{ c.decisionComment }}</small> }</td>
                <td class="actions">
                  @if (c.status === 'PENDING' && canApprove && c.requestedBy !== me) {
                    <div class="decide">
                      <input [(ngModel)]="comments[c.id]" [placeholder]="'admin.comment' | t" [attr.aria-label]="'admin.comment' | t">
                      <button class="btn btn-sm btn-outline-primary reject" (click)="decide(c, false)" [disabled]="busy()">{{ 'admin.reject' | t }}</button>
                      <button class="btn btn-sm btn-primary" (click)="decide(c, true)" [disabled]="busy()">{{ 'admin.approve' | t }}</button>
                    </div>
                  } @else if (c.status === 'PENDING' && c.requestedBy === me) {
                    <span class="small muted">{{ 'admin.waitingSecond' | t }}</span>
                  }
                </td>
              </tr>
            } @empty { <tr><td colspan="5"><div class="empty-state"><kf-icon name="check" [size]="22" />{{ 'admin.noChange' | t }}</div></td></tr> }
          </tbody>
        </table>
      </div>
    </section>
  `,
  styles: `
    .sod { display: flex; align-items: center; gap: .6rem; }
    .decide { display: inline-flex; align-items: center; gap: .4rem; }
    .decide input { width: 12rem; padding: .45rem .65rem; font-size: .8rem; }
    .reject { color: var(--red-700); }
  `
})
export class AdminChangesPage {
  readonly statusTone = statusTone;
  private http = inject(HttpClient);
  private i18n = inject(I18nService);
  private session = inject(SessionService);
  readonly me = this.session.user()?.id;
  readonly canApprove = this.session.hasPermission('CONFIG_APPROVE');
  readonly changes = signal<Change[]>([]);
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);
  comments: Record<number, string> = {};

  constructor() {
    this.load();
  }

  load(): void {
    this.http.get<Change[]>(`${environment.apiBase}/admin/config-changes`).subscribe({ next: c => this.changes.set(c), error: e => this.error.set(errorMessage(e, this.i18n)) });
  }

  decide(c: Change, approve: boolean): void {
    this.busy.set(true);
    this.error.set(null);
    this.http.post(`${environment.apiBase}/admin/config-changes/${c.id}/decision`, { approve, comment: this.comments[c.id] ?? null }).subscribe({
      next: () => { this.busy.set(false); this.load(); },
      error: e => { this.busy.set(false); this.error.set(errorMessage(e, this.i18n)); }
    });
  }
}
