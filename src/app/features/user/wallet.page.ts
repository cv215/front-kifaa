import { Component, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { I18nService } from '../../core/i18n.service';
import { errorMessage } from '../../core/api';
import { Balances, HistoryLine, Page, PaymentView } from '../../core/models';
import { RouterLink } from '@angular/router';
import { DateTimePipe, FcfaPipe, TranslatePipe } from '../../shared/pipes';
import { IconComponent } from '../../shared/icon';
import { PayLogoComponent } from '../../shared/pay-method';

/** Portefeuille : sous-soldes dérivés du grand livre, historique, dépôts. */
@Component({
  selector: 'kf-wallet',
  imports: [RouterLink, TranslatePipe, FcfaPipe, DateTimePipe, IconComponent, PayLogoComponent],
  template: `
    @if (error()) { <div class="alert alert-danger" role="alert">{{ error() }}</div> }
    @if (info()) { <div class="alert alert-success">{{ info() }}</div> }
    @if (b(); as b) {
      <section class="balances">
        <div class="bal main">
          <span class="bal-ico"><kf-icon name="wallet" [size]="20" /></span>
          <span class="bal-lbl">{{ 'wallet.available' | t }}</span>
          <strong class="bal-val">{{ b.available | fcfa }}</strong>
          <span class="bal-foot">{{ 'shell.balanceHelp' | t }}</span>
          <div class="bal-actions">
            <a routerLink="/app/deposit" class="btn btn-sm on-dark"><kf-icon name="arrowDownLeft" [size]="15" />{{ 'wallet.deposit' | t }}</a>
            <a routerLink="/app/payouts" class="btn btn-sm on-dark"><kf-icon name="arrowUpRight" [size]="15" />{{ 'shell.withdraw' | t }}</a>
            <a routerLink="/app/transfer" class="btn btn-sm on-dark"><kf-icon name="send" [size]="14" />{{ 'shell.quickTransfer' | t }}</a>
          </div>
        </div>
        <div class="bal"><span class="bal-ico" data-tone="blue"><kf-icon name="lock" [size]="18" /></span>
          <span class="bal-lbl">{{ 'wallet.blocked' | t }}</span><strong class="bal-val">{{ b.blocked | fcfa }}</strong>
          <span class="bal-foot">{{ 'shell.blockedFoot' | t }}</span></div>
        <div class="bal"><span class="bal-ico" data-tone="amber"><kf-icon name="clock" [size]="18" /></span>
          <span class="bal-lbl">{{ 'wallet.pendingPayout' | t }}</span><strong class="bal-val">{{ b.pendingPayout | fcfa }}</strong>
          <span class="bal-foot">{{ 'shell.payoutFoot' | t }}</span></div>
        <div class="bal"><span class="bal-ico" data-tone="green"><kf-icon name="gift" [size]="18" /></span>
          <span class="bal-lbl">{{ 'wallet.referral' | t }}</span><strong class="bal-val">{{ b.referral | fcfa }}</strong>
          <span class="bal-foot">{{ 'wallet.sales' | t }} : {{ b.salesRevenue | fcfa }}</span></div>
      </section>
      <p class="hint ledger"><kf-icon name="layers" [size]="14" />{{ 'wallet.ledgerNote' | t }}</p>
    }

    <div class="two">
      <section class="panel deposit-cta">
        <header class="panel-head"><div><h3>{{ 'wallet.deposit' | t }}</h3><p>{{ 'shell.depositSub' | t }}</p></div>
          <span class="head-ico"><kf-icon name="arrowDownLeft" [size]="20" /></span></header>
        <ul class="cta-methods">
          @for (m of methods(); track m) {
            <li><kf-pay-logo [method]="m" [size]="34" /><span>{{ 'payment.methods.' + m | t }}</span></li>
          }
        </ul>
        <a routerLink="/app/deposit" class="btn btn-primary full"><kf-icon name="plus" [size]="15" />{{ 'deposit.cta' | t }}</a>
      </section>

      <section class="panel">
        <header class="panel-head"><div><h3>{{ 'wallet.deposits' | t }}</h3></div></header>
        @for (p of deposits(); track p.reference) {
          <div class="dep">
            <kf-pay-logo [method]="p.method" [size]="36" />
            <span class="dep-txt"><strong>+{{ p.amount | fcfa }}</strong>
              <small>{{ 'payment.methods.' + p.method | t }} · {{ p.createdAt | dt }}</small><small class="mono">{{ p.reference }}</small></span>
            <span class="pill" [attr.data-tone]="payTone(p.status)">{{ 'payment.status.' + p.status | t }}</span>
          </div>
        } @empty {
          <div class="empty-state"><kf-icon name="wallet" [size]="22" /><span>{{ 'shell.noDeposit' | t }}</span></div>
        }
      </section>
    </div>

    <section class="panel">
      <header class="panel-head"><div><h3>{{ 'wallet.history' | t }}</h3><p>{{ 'shell.historySub' | t }}</p></div></header>
      @if (history().length === 0) {
        <div class="empty-state"><kf-icon name="clock" [size]="22" /><span>{{ 'common.empty' | t }}</span></div>
      } @else {
        <div class="table-wrap">
          <table class="adm-table">
            <thead><tr><th>{{ 'wallet.operation' | t }}</th><th>{{ 'wallet.subBalance' | t }}</th><th>{{ 'common.date' | t }}</th><th class="num">{{ 'common.amount' | t }}</th></tr></thead>
            <tbody>
              @for (h of history(); track h.entryId) {
                <tr>
                  <td><div class="op"><span class="op-ico" [class.in]="h.direction === 'CREDIT'"><kf-icon [name]="h.direction === 'CREDIT' ? 'arrowDownLeft' : 'arrowUpRight'" [size]="16" /></span>
                    <span><strong>{{ 'wallet.journal.' + h.journalType | t }}</strong><small class="sub mono">{{ h.relatedReference ?? h.journalReference }}</small></span></div></td>
                  <td><span class="pill plain">{{ 'wallet.accounts.' + h.account | t }}</span></td>
                  <td class="muted nowrap">{{ h.createdAt | dt }}</td>
                  <td class="num nowrap amt" [class.in]="h.direction === 'CREDIT'">{{ h.direction === 'CREDIT' ? '+' : '−' }}{{ h.amount | fcfa }}</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }
    </section>
  `,
  styles: `
    :host { display: block; }
    .balances { display: grid; grid-template-columns: minmax(0, 1.4fr) repeat(3, minmax(0, 1fr)); gap: 1rem; margin-bottom: .7rem; }
    .bal { position: relative; display: flex; flex-direction: column; gap: .3rem; padding: 1.1rem 1.15rem; border-radius: 16px; background: var(--surface);
      border: 1px solid var(--line); box-shadow: 0 12px 32px -24px rgba(33, 37, 41, .25); min-width: 0; }
    .bal-ico { width: 36px; height: 36px; border-radius: 11px; display: grid; place-items: center; margin-bottom: .4rem; }
    .bal-ico[data-tone="blue"] { background: var(--blue-50); color: var(--blue-700); }
    .bal-ico[data-tone="amber"] { background: var(--amber-50); color: var(--amber-700); }
    .bal-ico[data-tone="green"] { background: var(--brand-50); color: var(--brand); }
    .bal-lbl { font-size: .8rem; font-weight: 600; color: var(--ink-600); }
    .bal-val { font-family: var(--font-display); font-size: 1.35rem; font-weight: 800; letter-spacing: -.02em; color: var(--ink-900); font-variant-numeric: tabular-nums; }
    .bal-foot { font-size: .74rem; color: var(--ink-600); }
    .bal.main { color: #fff; border-color: transparent; overflow: hidden;
      background: radial-gradient(90% 140% at 100% 0%, rgba(125, 147, 189, .3), transparent 55%), linear-gradient(135deg, #102a56, #0b1f42 60%, #07152e); }
    .bal.main .bal-ico { background: rgba(125, 147, 189, .18); color: #a9b8d6; }
    .bal.main .bal-lbl, .bal.main .bal-foot { color: #a9b8d6; }
    .bal.main .bal-val { color: #fff; font-size: 1.9rem; }
    .bal-actions { display: flex; gap: .5rem; margin-top: .7rem; flex-wrap: wrap; }
    .on-dark { background: rgba(255, 255, 255, .1); color: #fff; border: 1px solid rgba(255, 255, 255, .16); }
    .on-dark:hover { background: rgba(255, 255, 255, .17); }
    .ledger { display: flex; align-items: center; gap: .4rem; margin: 0 0 1.2rem; }
    .two { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 1.2rem; }
    .two > .panel { margin-bottom: 1.2rem; }
    .head-ico { width: 40px; height: 40px; border-radius: 12px; display: grid; place-items: center; background: var(--brand-50); color: var(--brand); }
    .amount-input { position: relative; }
    .amount-input input { padding-right: 4rem; font-family: var(--font-display); font-weight: 800; font-size: 1.4rem; height: 56px; }
    .amount-input input::-webkit-outer-spin-button, .amount-input input::-webkit-inner-spin-button { -webkit-appearance: none; margin: 0; }
    .amount-input input { -moz-appearance: textfield; appearance: textfield; }
    .amount-input span { position: absolute; right: .9rem; top: 50%; translate: 0 -50%; font-size: .78rem; font-weight: 700; color: var(--ink-600); }
    .full { width: 100%; margin-top: 1rem; }
    .cta-methods { list-style: none; margin: .2rem 0 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 180px), 1fr)); gap: .6rem; }
    .cta-methods li { display: flex; align-items: center; gap: .6rem; padding: .55rem .7rem; border: 1px solid var(--line); border-radius: 12px; background: var(--bg); font-size: .85rem; font-weight: 600; color: var(--ink-800, var(--ink-900)); }
    .step { display: flex; align-items: center; gap: .5rem; margin: 1rem 0 .55rem; font-size: .8rem; font-weight: 700; color: var(--ink-700);
      text-transform: uppercase; letter-spacing: .05em; }
    .step:first-of-type { margin-top: .3rem; }
    .step span { width: 22px; height: 22px; border-radius: 50%; display: grid; place-items: center; font-size: .72rem; background: var(--brand); color: #fff; }
    .phone { position: relative; }
    .phone kf-pay-logo { position: absolute; left: .7rem; top: 50%; translate: 0 -50%; }
    .phone input { padding-left: 2.9rem; margin-bottom: .3rem; font-variant-numeric: tabular-nums; }
    .chips { display: flex; flex-wrap: wrap; gap: .4rem; margin-top: .55rem; }
    .chip { padding: .38rem .75rem; border-radius: 999px; border: 1px solid var(--line); background: var(--bg); color: var(--ink-700);
      font: inherit; font-size: .8rem; font-weight: 600; cursor: pointer; }
    .chip:hover { border-color: var(--brand); color: var(--brand); }
    .chip.on { background: var(--brand); border-color: var(--brand); color: #fff; }
    .receipt { margin-top: 1rem; padding: .9rem 1rem; border-radius: 14px; background: var(--bg); border: 1px dashed var(--line); }
    .r-head { display: flex; align-items: center; gap: .6rem; padding-bottom: .55rem; margin-bottom: .3rem; border-bottom: 1px solid var(--line); font-size: .86rem; color: var(--ink-700); }
    .trust { display: flex; gap: .45rem; align-items: flex-start; margin: 1rem 0 0; font-size: .78rem; color: var(--ink-600); }
    .trust kf-icon { color: var(--brand); flex: none; margin-top: .1rem; }
    .dep { display: flex; align-items: center; gap: .75rem; flex-wrap: wrap; padding: .7rem 0; border-bottom: 1px solid var(--line); }
    .dep:last-child { border-bottom: 0; }
    .dep-ico { width: 34px; height: 34px; border-radius: 10px; display: grid; place-items: center; background: var(--brand-50); color: var(--brand); flex: none; }
    .dep-txt { display: flex; flex-direction: column; flex: 1; min-width: 0; }
    .dep-txt strong { font-family: var(--font-display); font-size: .95rem; }
    .dep-txt small { font-size: .74rem; color: var(--ink-600); }
    .dep-txt strong { color: var(--brand); }
    .op { display: flex; align-items: center; gap: .7rem; }
    .op strong { display: block; font-weight: 600; color: var(--ink-900); }
    .op-ico { width: 34px; height: 34px; border-radius: 50%; display: grid; place-items: center; flex: none; background: var(--blue-50); color: var(--series-out); }
    .op-ico.in { background: var(--brand-50); color: var(--brand); }
    .amt { font-family: var(--font-display); font-weight: 700; color: var(--ink-900); }
    .amt.in { color: var(--brand); }
    @media (max-width: 1100px) { .balances { grid-template-columns: repeat(2, minmax(0, 1fr)); } .bal.main { grid-column: 1 / -1; } }
    @media (max-width: 860px) { .two { grid-template-columns: minmax(0, 1fr); } }
    @media (max-width: 520px) { .balances { grid-template-columns: minmax(0, 1fr); } }
  `
})
export class WalletPage {
  private http = inject(HttpClient);
  private i18n = inject(I18nService);
  readonly b = signal<Balances | null>(null);
  readonly history = signal<HistoryLine[]>([]);
  readonly deposits = signal<PaymentView[]>([]);
  /** Moyens présentés sur la carte « Déposer » (même liste que la page de dépôt). */
  readonly methods = signal<string[]>(['MTN_MOMO', 'ORANGE_MONEY', 'CARD']);
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);
  readonly info = signal<string | null>(null);

  constructor() {
    this.load();
  }

  payTone(status: string): string {
    return status === 'CONFIRMED' || status === 'SUCCEEDED' ? 'green' : status === 'PENDING' ? 'amber' : status === 'FAILED' || status === 'UNKNOWN' ? 'red' : 'gray';
  }

  load(): void {
    this.http.get<Balances>(`${environment.apiBase}/wallet/balances`).subscribe({ next: b => this.b.set(b), error: e => this.error.set(errorMessage(e, this.i18n)) });
    this.http.get<Page<HistoryLine>>(`${environment.apiBase}/wallet/history?size=50`).subscribe({ next: p => this.history.set(p.content), error: () => {} });
    this.http.get<Page<PaymentView>>(`${environment.apiBase}/payments?size=20`).subscribe({
      next: p => this.deposits.set(p.content.filter(x => x.purpose === 'DEPOSIT')), error: () => {}
    });
  }

  private run<T>(obs: Observable<T>, ok: (v: T) => void): void {
    this.busy.set(true);
    this.error.set(null);
    this.info.set(null);
    obs.subscribe({
      next: v => { this.busy.set(false); ok(v); this.load(); },
      error: e => { this.busy.set(false); this.error.set(errorMessage(e, this.i18n)); }
    });
  }
}
