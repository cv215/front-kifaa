import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { environment } from '../../environments/environment';
import { I18nService } from './i18n.service';
import { Page } from './models';
import { UserDataService } from './user-data.service';
import { fcfa } from '../shared/pipes';

export type OpKind = 'deposit' | 'payout' | 'payment';

/** Message affiché en bas de l'écran, quelle que soit la page ouverte. */
export interface OpToast { id: number; tone: 'success' | 'error' | 'info'; title: string; text: string; link: string | null; }

/** Fin d'une opération suivie : les pages concernées s'y abonnent pour se recharger. */
export interface OpFinished { kind: OpKind; reference: string; status: string; }

interface Watched { kind: OpKind; reference: string; amount: number; since: number; }
interface StatusRow { reference: string; status: string; amount: number; }

const STORE = 'kf-ops';
const TICK_MS = 6000;
const GIVE_UP_MS = 45 * 60_000;
const FINAL = ['CONFIRMED', 'SUCCEEDED', 'FAILED', 'UNKNOWN'];

/**
 * Suit les dépôts, retraits et paiements encore en cours, même quand l'utilisateur change de page, et annonce leur
 * résultat (réussi / échoué / en vérification). Une seule requête par type toutes les 6 s, seulement si l'onglet est
 * visible et qu'une opération est en cours ; la liste survit au rechargement de la page (sessionStorage).
 */
@Injectable({ providedIn: 'root' })
export class OperationWatcher {
  private http = inject(HttpClient);
  private i18n = inject(I18nService);
  private data = inject(UserDataService);

  readonly toasts = signal<OpToast[]>([]);
  readonly finished = signal<OpFinished | null>(null);

  private watched: Watched[] = this.restore();
  private timer: ReturnType<typeof setInterval> | null = null;
  private seq = 0;
  private inFlight = false;

  constructor() { this.ensureTimer(); }

  watch(kind: OpKind, reference: string, amount: number): void {
    if (!reference || this.watched.some(w => w.reference === reference)) { return; }
    this.watched.push({ kind, reference, amount, since: Date.now() });
    this.persist();
    this.ensureTimer();
  }

  /** La page affiche elle-même le suivi de cette opération : pas de second suivi. */
  forget(reference: string): void {
    this.watched = this.watched.filter(w => w.reference !== reference);
    this.persist();
  }

  show(tone: OpToast['tone'], title: string, text: string, link: string | null = null): void {
    const id = ++this.seq;
    this.toasts.update(t => [...t.slice(-2), { id, tone, title, text, link }]);
    setTimeout(() => this.dismiss(id), tone === 'success' ? 8000 : 14000);
  }

  dismiss(id: number): void { this.toasts.update(t => t.filter(x => x.id !== id)); }

  /** Déconnexion : rien ne doit rester d'un compte à l'autre. */
  clear(): void {
    this.watched = [];
    this.persist();
    this.toasts.set([]);
    this.stop();
  }

  /** Annonce le résultat final d'une opération (appelé aussi par les pages qui le constatent elles-mêmes). */
  announce(kind: OpKind, status: string, amount: number, reference: string): void {
    const p = { amount: fcfa(amount, this.i18n.lang()), ref: reference };
    const link = kind === 'deposit' ? '/app/deposit' : kind === 'payout' ? '/app/payouts' : '/app/transactions';
    if (status === 'CONFIRMED' || status === 'SUCCEEDED') {
      this.show('success', this.i18n.t(`ops.${kind}.okTitle`), this.i18n.t(`ops.${kind}.ok`, p), link);
    } else if (status === 'FAILED') {
      this.show('error', this.i18n.t(`ops.${kind}.koTitle`), this.i18n.t(`ops.${kind}.ko`, p), link);
    } else {
      this.show('info', this.i18n.t('ops.checkTitle'), this.i18n.t('ops.check', p), link);
    }
  }

  private ensureTimer(): void {
    if (!this.timer && this.watched.length) { this.timer = setInterval(() => this.tick(), TICK_MS); }
  }

  private stop(): void { if (this.timer) { clearInterval(this.timer); this.timer = null; } }

  private tick(): void {
    if (typeof document !== 'undefined' && document.hidden) { return; }
    if (this.inFlight) { return; }
    const now = Date.now();
    this.watched = this.watched.filter(w => now - w.since < GIVE_UP_MS);
    if (!this.watched.length) { this.persist(); this.stop(); return; }
    const needPayments = this.watched.some(w => w.kind !== 'payout');
    const needPayouts = this.watched.some(w => w.kind === 'payout');
    this.inFlight = true;
    forkJoin({
      payments: needPayments
        ? this.http.get<Page<StatusRow>>(`${environment.apiBase}/payments?size=30`).pipe(catchError(() => of(null))) : of(null),
      payouts: needPayouts
        ? this.http.get<Page<StatusRow>>(`${environment.apiBase}/payouts?size=30`).pipe(catchError(() => of(null))) : of(null)
    }).subscribe(({ payments, payouts }) => {
      this.inFlight = false;
      const rows = [...(payments?.content ?? []), ...(payouts?.content ?? [])];
      let changed = false;
      for (const w of [...this.watched]) {
        const r = rows.find(x => x.reference === w.reference);
        if (r && FINAL.includes(r.status)) {
          this.forget(w.reference);
          this.announce(w.kind, r.status, w.amount, w.reference);
          this.finished.set({ kind: w.kind, reference: w.reference, status: r.status });
          changed = true;
        }
      }
      if (changed) { this.data.refresh(); }
      if (!this.watched.length) { this.stop(); }
    });
  }

  private restore(): Watched[] {
    try {
      const raw = sessionStorage.getItem(STORE);
      const list = raw ? JSON.parse(raw) as Watched[] : [];
      return Array.isArray(list) ? list.filter(w => w && typeof w.reference === 'string') : [];
    } catch { return []; }
  }

  private persist(): void {
    try { sessionStorage.setItem(STORE, JSON.stringify(this.watched)); } catch { /* stockage indisponible */ }
  }
}
