import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../environments/environment';
import { Balances, Page, TxSummary } from './models';

/** Statuts après lesquels une transaction n'appelle plus d'action. */
export const TERMINAL_STATUSES = ['COMPLETED', 'REFUNDED', 'CANCELLED', 'REFUSED'];
/** Transactions payées dont le bien est en cours d'acheminement / de remise. */
export const DELIVERY_STATUSES = ['FUNDED', 'SHIPPED'];

/**
 * Données de l'espace utilisateur partagées entre le menu (compteurs, notifications) et les pages.
 * Simple cache d'affichage : chaque page reste libre de recharger ses propres données.
 */
@Injectable({ providedIn: 'root' })
export class UserDataService {
  private http = inject(HttpClient);

  readonly txs = signal<TxSummary[]>([]);
  readonly txTotal = signal(0);
  readonly balances = signal<Balances | null>(null);
  readonly loaded = signal(false);
  /** Messages non lus, par identifiant de transaction. */
  readonly unread = signal<Record<number, number>>({});
  readonly unreadTotal = computed(() => Object.values(this.unread()).reduce((a, b) => a + b, 0));

  readonly activeCount = computed(() => this.txs().filter(t => !TERMINAL_STATUSES.includes(t.status)).length);
  readonly deliveryCount = computed(() => this.txs().filter(t => DELIVERY_STATUSES.includes(t.status)).length);
  readonly disputeCount = computed(() => this.txs().filter(t => t.status === 'DISPUTED').length);

  /** Transactions qui attendent une action de ma part, selon mon rôle. */
  readonly actionsNeeded = computed(() => this.txs().filter(t => actionKey(t) !== null));

  private lastRefresh = 0;

  /**
   * Rechargement à la navigation : au plus une fois toutes les 15 s (les pages rechargent elles-mêmes leurs données),
   * pour ne pas relancer trois requêtes à chaque clic dans le menu.
   */
  refreshIfStale(maxAgeMs = 15000): void {
    if (Date.now() - this.lastRefresh >= maxAgeMs) { this.refresh(); }
  }

  refresh(): void {
    this.lastRefresh = Date.now();
    this.http.get<Page<TxSummary>>(`${environment.apiBase}/transactions?size=100`).subscribe({
      next: p => { this.txs.set(p.content); this.txTotal.set(p.totalElements); this.loaded.set(true); },
      error: () => this.loaded.set(true)
    });
    this.http.get<Balances>(`${environment.apiBase}/wallet/balances`).subscribe({
      next: b => this.balances.set(b), error: () => {}
    });
    this.refreshUnread();
  }

  refreshUnread(): void {
    this.http.get<Record<number, number>>(`${environment.apiBase}/messages/unread`).subscribe({
      next: u => this.unread.set(u ?? {}), error: () => {}
    });
  }

  /** Conversation ouverte : plus rien de non lu pour cette transaction. */
  markSeen(txId: number): void {
    if (this.unread()[txId]) {
      const next = { ...this.unread() };
      delete next[txId];
      this.unread.set(next);
    }
  }

  clear(): void {
    this.lastRefresh = 0;
    this.txs.set([]);
    this.txTotal.set(0);
    this.balances.set(null);
    this.loaded.set(false);
    this.unread.set({});
  }
}

/** Clé i18n de l'action attendue de l'utilisateur sur cette transaction, ou null. */
export function actionKey(t: TxSummary): string | null {
  if (t.status === 'PENDING_ACCEPTANCE') { return 'shell.todo.review'; }
  if (t.myRole === 'CLIENT' && t.status === 'AWAITING_PAYMENT') { return 'shell.todo.pay'; }
  if (t.myRole === 'SUPPLIER' && t.status === 'FUNDED') { return 'shell.todo.ship'; }
  if (t.myRole === 'CLIENT' && t.status === 'SHIPPED') { return 'shell.todo.receive'; }
  return null;
}

/** Couleur d'état dans les tableaux : rouge = litige, ambre = action attendue, gris = clôturée sans suite, vert sinon. */
export function statusTone(status: string): 'green' | 'amber' | 'red' | 'gray' {
  if (status === 'DISPUTED') { return 'red'; }
  if (status === 'PENDING_ACCEPTANCE' || status === 'AWAITING_PAYMENT') { return 'amber'; }
  if (TERMINAL_STATUSES.includes(status) && status !== 'COMPLETED') { return 'gray'; }
  return 'green';
}
