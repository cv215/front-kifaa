import { Component, computed, inject, signal } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { environment } from '../../../environments/environment';
import { I18nService } from '../../core/i18n.service';
import { errorMessage } from '../../core/api';
import { DateTimePipe, TranslatePipe } from '../../shared/pipes';
import { IconComponent } from '../../shared/icon';
import { ConfirmDialogComponent } from '../../shared/confirm-dialog';

interface Lead { id: number; firstName: string | null; email: string | null; phone: string | null; consentEmail: boolean; consentWhatsapp: boolean;
  consentedAt: string; language: string | null; sourcePath: string | null; optedOutAt: string | null; lastContactedAt: string | null;
  contactCount: number; createdAt: string; pageViews: number; lastVisitAt: string | null; registered: boolean;
  emailConfirmedAt: string | null; emailConfirmSentAt: string | null; }
interface LeadCounts { total: number; active: number; opted_out: number; to_confirm: number; registered: number; anonymousVisitors30d: number; }
type Filter = 'toContact' | 'toConfirm' | 'registered' | 'optedOut' | 'all';

/**
 * Prospects : visiteurs non inscrits qui ont laissé leur e-mail ou leur numéro WhatsApp avec leur accord explicite.
 * Relance par e-mail uniquement après confirmation de l'adresse par la personne (double opt-in ; lien de désinscription ajouté automatiquement) ou par WhatsApp (lien wa.me ouvert par l'agent).
 */
@Component({
  selector: 'kf-admin-leads',
  imports: [FormsModule, TranslatePipe, DateTimePipe, IconComponent, ConfirmDialogComponent],
  template: `
    @if (error()) { <div class="alert alert-danger">{{ error() }}</div> }
    @if (notice()) { <div class="alert alert-success">{{ notice() }}</div> }
    <div class="alert alert-info"><kf-icon name="lock" [size]="16" /><span>{{ 'admin.leads.privacy' | t }}</span></div>

    @if (counts(); as c) {
      <div class="kpis">
        <div class="kpi"><span>{{ 'admin.leads.k.visitors' | t }}</span><strong>{{ c.anonymousVisitors30d }}</strong><small>{{ 'admin.leads.k.visitorsSub' | t }}</small></div>
        <div class="kpi"><span>{{ 'admin.leads.k.active' | t }}</span><strong>{{ c.active }}</strong><small>{{ 'admin.leads.k.activeSub' | t: { n: c.total } }}</small></div>
        <div class="kpi"><span>{{ 'admin.leads.k.registered' | t }}</span><strong>{{ c.registered }}</strong><small>{{ 'admin.leads.k.registeredSub' | t }}</small></div>
        <div class="kpi"><span>{{ 'admin.leads.k.toConfirm' | t }}</span><strong>{{ c.to_confirm }}</strong><small>{{ 'admin.leads.k.toConfirmSub' | t }}</small></div>
        <div class="kpi"><span>{{ 'admin.leads.k.optedOut' | t }}</span><strong>{{ c.opted_out }}</strong><small>{{ 'admin.leads.k.optedOutSub' | t }}</small></div>
      </div>
    }

    <section class="panel">
      <div class="filters">
        <div class="seg" role="tablist">
          @for (f of filters; track f) {
            <button type="button" role="tab" [class.on]="filter() === f" [attr.aria-selected]="filter() === f" (click)="setFilter(f)">{{ 'admin.leads.f.' + f | t }}</button>
          }
        </div>
        <input class="q" type="search" [(ngModel)]="q" (keydown.enter)="load()" [placeholder]="'admin.leads.search' | t" />
        <button class="btn btn-primary btn-sm" (click)="composeOpen.set(true)" [disabled]="!selectedEmailable()">
          <kf-icon name="send" [size]="14" />{{ 'admin.leads.emailN' | t: { n: selectedEmailable() } }}</button>
      </div>
      <div class="table-wrap">
        <table class="adm-table">
          <thead><tr>
            <th class="chk"><input type="checkbox" [checked]="allSelected()" (change)="toggleAll()" [attr.aria-label]="'admin.leads.selectAll' | t" /></th>
            <th>{{ 'admin.leads.col.contact' | t }}</th><th>{{ 'admin.leads.col.consent' | t }}</th><th>{{ 'admin.leads.col.visits' | t }}</th>
            <th>{{ 'admin.leads.col.followUp' | t }}</th><th class="actions"><span class="sr-only">Actions</span></th></tr></thead>
          <tbody>
            @for (l of leads(); track l.id) {
              <tr>
                <td class="chk"><input type="checkbox" [checked]="selected().has(l.id)" (change)="toggle(l.id)" [attr.aria-label]="l.email ?? l.phone" /></td>
                <td><div class="who-txt"><strong>{{ l.firstName || ('admin.leads.noName' | t) }}</strong>
                  <small>{{ l.email }}@if (l.email && l.phone) { · }{{ l.phone }}</small>
                  <small class="muted">{{ 'admin.leads.since' | t: { date: (l.createdAt | dt) } }}@if (l.sourcePath) { · {{ l.sourcePath }} }</small></div></td>
                <td><div class="stack-pills col">
                  @if (l.consentEmail && l.emailConfirmedAt) { <span class="pill" data-tone="green" [attr.title]="'admin.leads.confirmedOn' | t: { date: (l.emailConfirmedAt | dt) }">✓ {{ 'admin.leads.email' | t }}</span> }
                  @else if (l.consentEmail) { <span class="pill" data-tone="amber" [attr.title]="'admin.leads.toConfirmHint' | t">{{ 'admin.leads.emailToConfirm' | t }}</span> }
                  @if (l.consentWhatsapp) { <span class="pill" data-tone="green">✓ WhatsApp</span> }
                </div></td>
                <td class="small nowrap">{{ 'admin.leads.pages' | t: { n: l.pageViews } }}@if (l.lastVisitAt) { <br><span class="muted">{{ l.lastVisitAt | dt }}</span> }</td>
                <td class="small">
                  @if (l.registered) { <span class="pill" data-tone="blue">{{ 'admin.leads.registered' | t }}</span> }
                  @else if (l.optedOutAt) { <span class="pill" data-tone="red">{{ 'admin.leads.optedOut' | t }}</span> }
                  @else if (l.contactCount) { {{ 'admin.leads.contacted' | t: { n: l.contactCount } }}<br><span class="muted">{{ l.lastContactedAt | dt }}</span> }
                  @else { <span class="pill" data-tone="amber">{{ 'admin.leads.toContact' | t }}</span> }
                </td>
                <td class="actions">
                  @if (l.consentWhatsapp && l.phone && !l.optedOutAt && !l.registered) {
                    <button class="btn btn-sm btn-outline-primary" (click)="openWhatsapp(l)"><kf-icon name="message" [size]="14" />WhatsApp</button> }
                  @if (l.consentEmail && l.email && !l.emailConfirmedAt && !l.registered) {
                    <button class="btn btn-sm btn-outline-primary" (click)="resendConfirmation(l)" [disabled]="busy()" [attr.title]="'admin.leads.resendHint' | t">
                      <kf-icon name="send" [size]="14" />{{ 'admin.leads.resend' | t }}</button> }
                  @if (!l.optedOutAt) { <button class="btn btn-sm btn-outline-primary" (click)="ask('optOut', l)">{{ 'admin.leads.optOutBtn' | t }}</button> }
                  <button class="btn btn-sm btn-outline-primary danger-txt" (click)="ask('delete', l)" [attr.aria-label]="'admin.leads.delete' | t"><kf-icon name="trash" [size]="14" /></button>
                </td>
              </tr>
            } @empty {
              <tr><td colspan="6"><div class="empty-state"><kf-icon name="users" [size]="22" />{{ loaded() ? ('admin.leads.none' | t) : ('admin.loading' | t) }}</div></td></tr>
            }
          </tbody>
        </table>
      </div>
    </section>

    <kf-confirm-dialog [open]="composeOpen()" [heading]="'admin.leads.composeTitle' | t: { n: selectedEmailable() }" [confirmLabel]="'admin.leads.send' | t"
                       [cancelLabel]="'common.cancel' | t" icon="send" [busy]="busy()" [confirmDisabled]="!subject.trim() || !body.trim()"
                       (confirmed)="sendEmail()" (cancelled)="composeOpen.set(false)">
      <label class="fld">{{ 'admin.leads.subject' | t }}<input [(ngModel)]="subject" maxlength="200" /></label>
      <label class="fld">{{ 'admin.leads.body' | t }}<textarea rows="7" [(ngModel)]="body" maxlength="5000"></textarea></label>
      <p class="hint">{{ 'admin.leads.composeHint' | t }}</p>
    </kf-confirm-dialog>

    <kf-confirm-dialog [open]="!!waLead()" [heading]="'admin.leads.waTitle' | t: { name: waLead()?.firstName || waLead()?.phone || '' }"
                       [confirmLabel]="'admin.leads.waOpen' | t" [cancelLabel]="'common.cancel' | t" icon="message" [busy]="busy()"
                       [confirmDisabled]="!waText.trim()" (confirmed)="sendWhatsapp()" (cancelled)="waLead.set(null)">
      <label class="fld">{{ 'admin.leads.body' | t }}<textarea rows="5" [(ngModel)]="waText" maxlength="1500"></textarea></label>
      <p class="hint">{{ 'admin.leads.waHint' | t }}</p>
    </kf-confirm-dialog>

    <kf-confirm-dialog [open]="!!pending()" [heading]="('admin.leads.confirm.' + pending()?.what) | t" [confirmLabel]="'common.confirm' | t"
                       [cancelLabel]="'common.cancel' | t" tone="danger" icon="alert" [busy]="busy()" (confirmed)="confirm()" (cancelled)="pending.set(null)">
      <p>{{ ('admin.leads.explain.' + pending()?.what) | t: { who: pending()?.lead?.email || pending()?.lead?.phone || '' } }}</p>
    </kf-confirm-dialog>
  `,
  styles: `
    .alert-info { display: flex; gap: .5rem; align-items: flex-start; }
    .kpis { display: grid; grid-template-columns: repeat(5, 1fr); gap: .8rem; margin: 1rem 0; }
    @media (max-width: 1200px) { .kpis { grid-template-columns: repeat(3, 1fr); } }
    td.actions { white-space: normal; min-width: 210px; }
    td.actions .btn { margin: .15rem 0 .15rem .3rem; }
    @media (max-width: 900px) { .kpis { grid-template-columns: repeat(2, 1fr); } }
    .kpi { border: 1px solid var(--line); background: var(--surface); border-radius: 16px; padding: .9rem 1rem; display: grid; gap: .15rem; }
    .kpi span, .kpi small { color: var(--ink-500); font-size: .8rem; }
    .kpi strong { font-size: 1.7rem; line-height: 1.1; }
    .filters { display: flex; flex-wrap: wrap; gap: .6rem; align-items: center; margin-bottom: .8rem; }
    .seg { display: inline-flex; gap: .2rem; padding: .2rem; background: var(--bg); border-radius: 10px; }
    .seg button { border: 0; background: none; padding: .35rem .7rem; border-radius: 8px; font-weight: 600; font-size: .8rem; cursor: pointer; color: var(--ink-500); }
    .seg button.on { background: var(--surface); color: inherit; box-shadow: 0 1px 2px rgba(0,0,0,.08); }
    .q { flex: 1; min-width: 200px; padding: .5rem .75rem; border: 1px solid var(--line); border-radius: 10px; font: inherit; }
    .chk { width: 36px; }
    .who-txt { display: grid; gap: .1rem; }
    .who-txt small { font-size: .78rem; }
    .fld { display: grid; gap: .35rem; font-weight: 600; font-size: .86rem; margin-bottom: .7rem; }
    .fld input, .fld textarea { font: inherit; font-weight: 400; padding: .55rem .75rem; border: 1px solid var(--line); border-radius: 10px; resize: vertical; }
    .hint { font-size: .78rem; color: var(--ink-500); margin: 0; }
  `
})
export class AdminLeadsPage {
  private readonly http = inject(HttpClient);
  private readonly i18n = inject(I18nService);
  private readonly api = `${environment.apiBase}/admin/leads`;

  readonly filters: Filter[] = ['toContact', 'toConfirm', 'registered', 'optedOut', 'all'];
  readonly filter = signal<Filter>('toContact');
  readonly leads = signal<Lead[]>([]);
  readonly counts = signal<LeadCounts | null>(null);
  readonly loaded = signal(false);
  readonly selected = signal<Set<number>>(new Set());
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);
  readonly notice = signal<string | null>(null);
  readonly composeOpen = signal(false);
  readonly waLead = signal<Lead | null>(null);
  readonly pending = signal<{ what: 'optOut' | 'delete'; lead: Lead } | null>(null);
  q = '';
  subject = '';
  body = '';
  waText = '';

  /** Seuls les prospects joignables par e-mail (accord, pas désinscrits, pas encore inscrits) recevront le message. */
  readonly selectedEmailable = computed(() => this.leads().filter(l => this.selected().has(l.id) && this.emailable(l)).length);
  readonly allSelected = computed(() => this.leads().length > 0 && this.leads().every(l => this.selected().has(l.id)));

  constructor() {
    this.subject = this.i18n.t('admin.leads.defaultSubject');
    this.body = this.i18n.t('admin.leads.defaultBody');
    this.load();
  }

  private emailable(l: Lead): boolean {
    return l.consentEmail && !!l.email && !!l.emailConfirmedAt && !l.optedOutAt && !l.registered;
  }

  setFilter(f: Filter): void {
    this.filter.set(f);
    this.selected.set(new Set());
    this.load();
  }

  load(): void {
    let p = new HttpParams().set('filter', this.filter());
    if (this.q.trim()) { p = p.set('q', this.q.trim()); }
    this.http.get<{ counts: LeadCounts; leads: Lead[] }>(this.api, { params: p }).subscribe({
      next: r => { this.leads.set(r.leads); this.counts.set(r.counts); this.loaded.set(true); },
      error: e => { this.loaded.set(true); this.error.set(errorMessage(e, this.i18n)); }
    });
  }

  toggle(id: number): void {
    this.selected.update(s => { const n = new Set(s); if (n.has(id)) { n.delete(id); } else { n.add(id); } return n; });
  }

  toggleAll(): void {
    this.selected.set(this.allSelected() ? new Set() : new Set(this.leads().map(l => l.id)));
  }

  sendEmail(): void {
    const ids = this.leads().filter(l => this.selected().has(l.id) && this.emailable(l)).map(l => l.id);
    this.busy.set(true);
    this.error.set(null);
    this.http.post<{ sent: number; skipped: number }>(`${this.api}/email`, { ids, subject: this.subject.trim(), body: this.body.trim() }).subscribe({
      next: r => {
        this.busy.set(false); this.composeOpen.set(false); this.selected.set(new Set());
        this.notice.set(this.i18n.t('admin.leads.sentResult', { sent: r.sent, skipped: r.skipped })); this.load();
      },
      error: e => { this.busy.set(false); this.composeOpen.set(false); this.error.set(errorMessage(e, this.i18n)); }
    });
  }

  openWhatsapp(l: Lead): void {
    this.waText = this.i18n.t('admin.leads.defaultWhatsapp');
    this.waLead.set(l);
  }

  /** Le lien wa.me ouvre WhatsApp avec le message prérempli : l'agent l'envoie lui-même depuis son WhatsApp. */
  sendWhatsapp(): void {
    const l = this.waLead();
    if (!l) { return; }
    // Fenêtre ouverte tout de suite (sinon bloquée par le navigateur), adresse fixée à la réponse de l'API.
    const win = window.open('', '_blank');
    this.busy.set(true);
    this.http.post<{ url: string }>(`${this.api}/${l.id}/whatsapp`, { message: this.waText.trim() }).subscribe({
      next: r => {
        this.busy.set(false); this.waLead.set(null);
        if (win) { win.opener = null; win.location.href = r.url; } else { window.location.href = r.url; }
        this.load();
      },
      error: e => { win?.close(); this.busy.set(false); this.waLead.set(null); this.error.set(errorMessage(e, this.i18n)); }
    });
  }

  /** Renvoie le lien de confirmation de l'adresse (au plus une fois par 24 h, 3 envois au total). */
  resendConfirmation(l: Lead): void {
    this.busy.set(true);
    this.error.set(null);
    this.notice.set(null);
    this.http.post(`${this.api}/${l.id}/confirm-email`, {}).subscribe({
      next: () => { this.busy.set(false); this.notice.set(this.i18n.t('admin.leads.resent', { email: l.email ?? '' })); this.load(); },
      error: e => { this.busy.set(false); this.error.set(errorMessage(e, this.i18n)); }
    });
  }

  ask(what: 'optOut' | 'delete', lead: Lead): void {
    this.pending.set({ what, lead });
  }

  confirm(): void {
    const p = this.pending();
    if (!p) { return; }
    this.busy.set(true);
    const obs = p.what === 'delete' ? this.http.delete(`${this.api}/${p.lead.id}`) : this.http.post(`${this.api}/${p.lead.id}/opt-out`, {});
    obs.subscribe({
      next: () => { this.busy.set(false); this.pending.set(null); this.load(); },
      error: e => { this.busy.set(false); this.pending.set(null); this.error.set(errorMessage(e, this.i18n)); }
    });
  }
}
