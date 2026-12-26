import { Component, computed, inject, input, signal, effect } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router, RouterLink } from '@angular/router';
import { environment } from '../../../environments/environment';
import { I18nService } from '../../core/i18n.service';
import { errorMessage } from '../../core/api';
import { DELIVERY_STATUSES, TERMINAL_STATUSES, UserDataService, statusTone } from '../../core/user-data.service';
import { Page, TxSummary } from '../../core/models';
import { TranslatePipe } from '../../shared/pipes';
import { IconComponent } from '../../shared/icon';
import { AvatarComponent } from '../../shared/avatar';

type Filter = 'all' | 'pending' | 'active' | 'delivery' | 'done' | 'disputes';
const FILTERS: Filter[] = ['all', 'pending', 'active', 'delivery', 'done', 'disputes'];

/**
 * Liste des transactions (maquette Figma « Transactions ») : filtres, recherche, tableau, pagination.
 * Les liens « Livraisons » / « Litiges » du menu ouvrent ?filter=delivery|disputes.
 */
@Component({
  selector: 'kf-transactions',
  imports: [RouterLink, TranslatePipe, IconComponent, AvatarComponent],
  template: `
    <section class="panel">
      <div class="toolbar">
        <nav class="chips" [attr.aria-label]="'shell.filters' | t">
          @for (f of filters; track f) {
            <a [routerLink]="[]" [queryParams]="{ filter: f === 'all' ? null : f }" class="chip" [class.on]="current() === f"
               [attr.aria-current]="current() === f ? 'page' : null">{{ 'shell.filter.' + f | t }}</a>
          }
        </nav>
        <label class="search">
          <kf-icon name="search" [size]="17" />
          <span class="sr-only">{{ 'shell.search' | t }}</span>
          <input type="search" [value]="query()" (input)="query.set($any($event.target).value)" [placeholder]="'shell.search' | t" />
        </label>
      </div>
      @if (error()) { <div class="alert alert-danger">{{ error() }}</div> }

      @if (loaded() && rows().length === 0) {
        <div class="empty-state">
          <kf-icon name="receipt" [size]="22" />
          <strong>{{ (query() ? 'shell.noMatch' : current() === 'all' ? 'tx.none' : 'shell.noneForFilter') | t }}</strong>
          <span>{{ 'shell.emptyTxText' | t }}</span>
          <a routerLink="/app/transactions/new" class="btn btn-primary btn-sm"><kf-icon name="plus" [size]="15" />{{ 'tx.new' | t }}</a>
        </div>
      } @else {
        <div class="table-wrap">
          <table class="adm-table">
            <thead>
              <tr>
                <th>{{ 'shell.operation' | t }}</th><th>{{ 'tx.counterparty' | t }}</th><th>{{ 'tx.myRole' | t }}</th>
                <th class="num">{{ 'shell.agreedAmount' | t }}</th><th>{{ 'shell.journey' | t }}</th><th>{{ 'common.date' | t }}</th>
              </tr>
            </thead>
            <tbody>
              @for (t of rows(); track t.id) {
                <tr class="clickable" (click)="open(t.id)">
                  <td><a [routerLink]="['/app/transactions', t.id]" class="op" (click)="$event.stopPropagation()">
                    <span class="op-ico"><kf-icon name="handshake" [size]="17" />
                      @if (data.unread()[t.id]; as n) { <span class="unread" [attr.title]="'msg.unreadIn' | t: { n: n }">{{ n }}</span> }</span>
                    <span><strong>{{ t.title || ('tx.types.' + t.type | t) }}</strong><small class="sub">{{ t.reference }}</small></span></a></td>
                  <td><div class="who"><kf-avatar class="who-av" [class.staff]="t.myRole === 'SUPPLIER'" [code]="t.counterpartyCode" [name]="t.counterpartyName" [photo]="t.counterpartyPhoto" [letters]="1" />
                    <span class="who-txt"><strong>{{ t.counterpartyName }}</strong><small class="mono">{{ t.counterpartyCode }}</small></span></div></td>
                  <td><span class="pill plain role" [class.sup]="t.myRole === 'SUPPLIER'">{{ 'tx.roles.' + t.myRole | t }}</span></td>
                  <td class="num strong nowrap">{{ amount(t.amount) }} FCFA</td>
                  <td><span class="pill" [attr.data-tone]="tone(t.status)">{{ 'shell.statusShort.' + t.status | t }}</span></td>
                  <td class="muted nowrap">{{ date(t.createdAt) }}</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
        @if (current() === 'all' && !query() && (page()?.totalPages ?? 0) > 1) {
          <nav class="pager" aria-label="Pagination">
            <span>{{ pageNo() + 1 }} / {{ page()?.totalPages }}</span>
            <span class="btns">
              <button class="btn btn-outline-primary btn-sm" [disabled]="pageNo() === 0" (click)="load(pageNo() - 1)">{{ 'shell.prev' | t }}</button>
              <button class="btn btn-outline-primary btn-sm" [disabled]="pageNo() + 1 >= (page()?.totalPages ?? 0)" (click)="load(pageNo() + 1)">{{ 'shell.next' | t }}</button>
            </span>
          </nav>
        }
      }
    </section>
  `,
  styles: `
    :host { display: block; }
    .chips { display: flex; flex-wrap: wrap; gap: .4rem; flex: 1; }
    .chip { display: inline-flex; align-items: center; padding: .45rem .85rem; border-radius: 999px; border: 1px solid var(--line); background: var(--surface);
      font-size: .8rem; font-weight: 500; color: var(--ink-600); text-decoration: none; transition: all .15s; }
    .chip:hover { color: var(--ink-900); border-color: #a9b8d6; }
    .chip.on { background: var(--ink-900); border-color: var(--ink-900); color: var(--surface); font-weight: 600; }
    .search { position: relative; flex: 0 1 300px; min-width: 220px; }
    .search kf-icon { position: absolute; left: .8rem; top: 50%; translate: 0 -50%; color: var(--ink-400); pointer-events: none; }
    .search input { padding-left: 2.4rem; background: var(--bg); }
    .search input:focus { background: var(--surface); }
    .clickable { cursor: pointer; }
    .op { display: flex; align-items: center; gap: .7rem; text-decoration: none; color: var(--ink-900); }
    .op strong { display: block; font-weight: 600; }
    .unread { position: absolute; top: -6px; right: -6px; min-width: 18px; height: 18px; padding: 0 4px; border-radius: 999px; display: grid; place-items: center;
      font-size: .66rem; font-weight: 800; color: #fff; background: var(--brand); box-shadow: 0 0 0 2px var(--surface); }
    .op-ico { position: relative; width: 36px; height: 36px; border-radius: 10px; display: grid; place-items: center; flex: none; background: var(--bg); color: var(--ink-600); border: 1px solid var(--line); }
    tr:hover .op-ico { color: var(--brand); border-color: color-mix(in srgb, var(--brand) 35%, var(--line)); }
    .role { background: var(--brand-50); color: var(--brand); }
    .role.sup { background: var(--blue-50); color: var(--blue-700); }
  `
})
export class TransactionsPage {
  private http = inject(HttpClient);
  private i18n = inject(I18nService);
  private router = inject(Router);
  readonly data = inject(UserDataService);
  readonly filters = FILTERS;
  readonly tone = statusTone;

  /** Paramètre de requête ?filter=… (liaison des entrées de route). */
  readonly filter = input<string | undefined>();
  readonly current = computed<Filter>(() => FILTERS.includes(this.filter() as Filter) ? this.filter() as Filter : 'all');
  readonly query = signal('');

  readonly page = signal<Page<TxSummary> | null>(null);
  readonly pageNo = signal(0);
  readonly loaded = signal(false);
  readonly error = signal<string | null>(null);

  readonly rows = computed(() => {
    const all = this.page()?.content ?? [];
    const q = this.query().trim().toLowerCase();
    const byFilter = all.filter(t => {
      switch (this.current()) {
        case 'pending': return t.status === 'PENDING_ACCEPTANCE';
        case 'active': return !TERMINAL_STATUSES.includes(t.status) && t.status !== 'PENDING_ACCEPTANCE' && t.status !== 'DISPUTED';
        case 'delivery': return DELIVERY_STATUSES.includes(t.status);
        case 'done': return TERMINAL_STATUSES.includes(t.status);
        case 'disputes': return t.status === 'DISPUTED';
        default: return true;
      }
    });
    if (!q) { return byFilter; }
    return byFilter.filter(t => [t.reference, t.counterpartyName, t.counterpartyCode, t.title ?? '']
      .some(v => v.toLowerCase().includes(q)));
  });

  constructor() {
    effect(() => { this.current(); this.load(0); });
  }

  /** Vue « toutes » : pagination serveur (20). Vues filtrées : les 100 plus récentes, filtrées ici (comme la recherche). */
  load(p: number): void {
    const size = this.current() === 'all' ? 20 : 100;
    this.pageNo.set(p);
    this.http.get<Page<TxSummary>>(`${environment.apiBase}/transactions?page=${p}&size=${size}`).subscribe({
      next: r => { this.page.set(r); this.loaded.set(true); },
      error: e => { this.error.set(errorMessage(e, this.i18n)); this.loaded.set(true); }
    });
  }

  open(id: number): void {
    this.router.navigate(['/app/transactions', id]);
  }

  initial(name: string | null | undefined): string {
    return (name ?? '?').trim().charAt(0).toUpperCase() || '?';
  }

  private locale(): string { return this.i18n.lang() === 'fr' ? 'fr-FR' : 'en-GB'; }
  amount(v: number): string { return new Intl.NumberFormat(this.locale(), { maximumFractionDigits: 0 }).format(v); }
  date(v: string): string { return new Intl.DateTimeFormat(this.locale(), { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(v)); }
}
