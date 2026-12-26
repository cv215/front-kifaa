import { Component, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { environment } from '../../../environments/environment';
import { I18nService } from '../../core/i18n.service';
import { errorMessage } from '../../core/api';
import { Page, VerificationView } from '../../core/models';
import { IconComponent } from '../../shared/icon';
import { BackButtonComponent } from '../../shared/back-button';
import { DateTimePipe, TranslatePipe } from '../../shared/pipes';

/** File d'attente KYC/KYB : consultation des pièces (journalisée) et décision motivée. */
@Component({
  selector: 'kf-admin-verifications',
  imports: [FormsModule, TranslatePipe, DateTimePipe, IconComponent, BackButtonComponent],
  template: `
    @if (error()) { <div class="alert alert-danger">{{ error() }}</div> }
    <div class="split" [class.has-sel]="!!selected()">
      <section class="panel list">
        <header class="panel-head"><div><h3>{{ 'admin.pendingKyc' | t }}</h3>
          <p>{{ 'admin.resultCount' | t: { n: page()?.totalElements ?? 0 } }}</p></div></header>
        <div class="items">
          @for (v of page()?.content ?? []; track v.id) {
            <button type="button" class="item" [class.on]="selected()?.id === v.id" (click)="select(v)">
              <span class="item-ico" [class.biz]="v.profileType === 'BUSINESS'"><kf-icon [name]="v.profileType === 'BUSINESS' ? 'building' : v.profileType === 'SUPPLIER' ? 'store' : 'user'" [size]="17" /></span>
              <span class="item-txt"><strong>{{ 'kyc.profile.' + v.profileType | t }}</strong>
                <small>{{ 'admin.caseNo' | t: { id: v.id } }} · {{ v.submittedAt | dt }}</small></span>
              <kf-icon name="chevronRight" [size]="16" class="go" />
            </button>
          } @empty {
            <div class="empty-state"><kf-icon name="check" [size]="22" />{{ page() ? ('admin.noKyc' | t) : ('admin.loading' | t) }}</div>
          }
        </div>
      </section>

      <section class="panel detail">
        @if (selected(); as v) {
          <kf-back class="to-list" [custom]="true" label="admin.backToList" (back)="selected.set(null)" />
          <header class="panel-head"><div><h3>{{ 'kyc.profile.' + v.profileType | t }}</h3>
            <p>{{ 'admin.caseNo' | t: { id: v.id } }} · {{ 'admin.userNo' | t: { id: v.userId } }} · {{ v.submittedAt | dt }}</p></div>
            <span class="pill" data-tone="amber">{{ 'kyc.status.PENDING' | t }}</span></header>
          <p class="lbl">{{ 'admin.documents' | t }}</p>
          <div class="docs">
            @for (d of v.documents; track d.id) {
              <button type="button" class="doc" (click)="open(d.id)">
                <span class="doc-ico"><kf-icon name="idCard" [size]="18" /></span>
                <span class="doc-txt">{{ 'kyc.doc.' + d.documentType | t }}</span>
                <span class="doc-open"><kf-icon name="eye" [size]="15" />{{ 'common.view' | t }}</span>
              </button>
            }
          </div>
          <p class="hint log"><kf-icon name="lock" [size]="14" />{{ 'admin.docAccessLogged' | t }}</p>
          <div class="field"><label for="rr">{{ 'admin.rejectReason' | t }}</label><textarea id="rr" rows="3" [(ngModel)]="reason"></textarea></div>
          <div class="decide">
            <button class="btn btn-outline-primary reject" (click)="decide(v, false)" [disabled]="busy() || !reason">{{ 'admin.reject' | t }}</button>
            <button class="btn btn-primary" (click)="decide(v, true)" [disabled]="busy()"><kf-icon name="check" [size]="16" />{{ 'admin.approve' | t }}</button>
          </div>
        } @else {
          <div class="empty-state tall"><kf-icon name="idCard" [size]="22" /><strong>{{ 'admin.pickCase' | t }}</strong><span>{{ 'admin.pickCaseText' | t }}</span></div>
        }
      </section>
    </div>
  `,
  styles: `
    .split { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.35fr); gap: 1.2rem; align-items: start; }
    .split > .panel { margin: 0; }
    .items { display: flex; flex-direction: column; gap: .45rem; }
    .item { display: flex; align-items: center; gap: .8rem; width: 100%; text-align: left; font: inherit; padding: .75rem .8rem; border-radius: 12px; cursor: pointer;
      background: var(--surface); border: 1px solid var(--line); color: var(--ink-900); transition: border-color .15s, background .15s; }
    .item:hover { border-color: color-mix(in srgb, var(--brand) 40%, var(--line)); }
    .item.on { border-color: var(--brand); background: var(--brand-50); box-shadow: inset 3px 0 0 var(--brand); }
    .item-ico { width: 38px; height: 38px; border-radius: 11px; display: grid; place-items: center; flex: none; background: var(--brand-50); color: var(--brand); }
    .item-ico.biz { background: var(--blue-50); color: var(--blue-700); }
    .item-txt { display: flex; flex-direction: column; flex: 1; min-width: 0; }
    .item-txt strong { font-size: .87rem; font-weight: 600; }
    .item-txt small { font-size: .75rem; color: var(--ink-600); }
    .go { color: var(--ink-400); }
    .detail { position: sticky; top: 84px; }
    .lbl { font-size: .74rem; font-weight: 700; text-transform: uppercase; letter-spacing: .06em; color: var(--ink-600); margin: 0 0 .6rem; }
    .docs { display: grid; grid-template-columns: repeat(auto-fill, minmax(210px, 1fr)); gap: .6rem; margin-bottom: .9rem; }
    .doc { display: flex; align-items: center; gap: .7rem; padding: .75rem; border-radius: 12px; border: 1px solid var(--line); background: var(--bg);
      font: inherit; text-align: left; cursor: pointer; color: var(--ink-900); transition: border-color .15s, background .15s; }
    .doc:hover { border-color: var(--brand); background: var(--surface); }
    .doc-ico { width: 34px; height: 34px; border-radius: 9px; display: grid; place-items: center; background: var(--surface); color: var(--ink-600); flex: none; }
    .doc-txt { flex: 1; font-size: .82rem; font-weight: 500; line-height: 1.3; }
    .doc-open { display: inline-flex; align-items: center; gap: .25rem; font-size: .74rem; font-weight: 600; color: var(--brand); }
    .log { display: flex; align-items: center; gap: .4rem; margin-bottom: 1rem; }
    .decide { display: flex; justify-content: flex-end; gap: .6rem; flex-wrap: wrap; }
    .reject { color: var(--red-700); }
    .reject:hover:not(:disabled) { border-color: var(--red-700); background: var(--red-50); }
    .tall { min-height: 320px; }
    .tall strong { color: var(--ink-900); font-size: .95rem; }
    .to-list { display: none; margin-bottom: .8rem; }
    @media (max-width: 980px) {
      .split { grid-template-columns: minmax(0, 1fr); } .detail { position: static; }
      .split.has-sel .list { display: none; }
      .split:not(.has-sel) .detail { display: none; }
      .to-list { display: inline-flex; }
    }
  `
})
export class AdminVerificationsPage {
  private http = inject(HttpClient);
  private i18n = inject(I18nService);
  readonly page = signal<Page<VerificationView> | null>(null);
  readonly selected = signal<VerificationView | null>(null);
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);
  reason = '';

  constructor() {
    this.load();
  }

  load(): void {
    this.http.get<Page<VerificationView>>(`${environment.apiBase}/admin/verifications`)
      .subscribe({ next: p => this.page.set(p), error: e => this.error.set(errorMessage(e, this.i18n)) });
  }

  select(v: VerificationView): void {
    this.selected.set(v);
    this.reason = '';
    if (window.matchMedia('(max-width: 980px)').matches) { setTimeout(() => window.scrollTo({ top: 0, behavior: 'smooth' }), 30); }
  }

  open(docId: number): void {
    this.http.get(`${environment.apiBase}/verifications/documents/${docId}`, { responseType: 'blob' }).subscribe({
      next: b => { const url = URL.createObjectURL(b); window.open(url, '_blank', 'noopener'); setTimeout(() => URL.revokeObjectURL(url), 60000); },
      error: e => this.error.set(errorMessage(e, this.i18n))
    });
  }

  decide(v: VerificationView, approve: boolean): void {
    this.busy.set(true);
    this.error.set(null);
    this.http.post(`${environment.apiBase}/admin/verifications/${v.id}/decision`, { approve, reason: this.reason || null }).subscribe({
      next: () => { this.busy.set(false); this.selected.set(null); this.reason = ''; this.load(); },
      error: e => { this.busy.set(false); this.error.set(errorMessage(e, this.i18n)); }
    });
  }
}
