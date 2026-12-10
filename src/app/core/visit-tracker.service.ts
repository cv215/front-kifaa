import { Injectable, inject, signal } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs';
import { environment } from '../../environments/environment';
import { SessionService } from './session.service';

const KEY = 'kf.visitor';
/** Choix du visiteur sur le bandeau (cookie propriétaire, 6 mois) : 'yes' | 'no'. */
const CONSENT_COOKIE = 'kf_consent';
const CONSENT_DAYS = 180;

export type VisitConsent = 'yes' | 'no' | null;

/**
 * Mesure d'audience anonyme : une page vue par navigation.
 * - identifiant aléatoire propre au navigateur (aucune donnée personnelle), haché côté serveur ;
 * - console d'administration et personnel exclus ;
 * - uniquement après un « Accepter » sur le bandeau : sans réponse ou après un refus, rien n'est envoyé ni stocké ;
 * - respecte « Do Not Track » / « Global Privacy Control » ;
 * - n'émet jamais d'erreur visible : la mesure ne doit pas gêner la navigation.
 */
@Injectable({ providedIn: 'root' })
export class VisitTrackerService {
  private readonly router = inject(Router);
  private readonly session = inject(SessionService);
  private started = false;
  private firstHit = true;
  /** Choix exprimé sur le bandeau (mesure d'audience et invitation à recevoir les avantages KIFAA). */
  readonly consent = signal<VisitConsent>(readConsent());
  /** Pages publiques vues pendant cette visite (pour ne proposer l'invitation qu'aux visiteurs intéressés). */
  readonly pagesThisVisit = signal(0);

  start(): void {
    if (this.started || typeof window === 'undefined' || this.optedOut()) { return; }
    this.started = true;
    this.router.events.pipe(filter((e): e is NavigationEnd => e instanceof NavigationEnd))
      .subscribe(e => this.send(e.urlAfterRedirects));
  }

  private send(url: string): void {
    const path = url.split(/[?#]/)[0] || '/';
    this.pagesThisVisit.update(n => n + 1);
    if (path.startsWith('/admin') || this.session.isStaff() || this.consent() !== 'yes') { return; }
    const id = this.visitorId();
    if (!id) { return; }
    const ref = this.firstHit ? externalReferrer() : null;
    this.firstHit = false;
    const body = JSON.stringify({
      visitorId: id, path, referrer: ref, language: navigator.language ?? null,
      device: deviceOf(window.innerWidth), authenticated: this.session.isAuthenticated()
    });
    try {
      fetch(`${environment.apiBase}/public/visits`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, keepalive: true })
        .catch(() => undefined);
    } catch { /* mesure facultative */ }
  }

  /** Enregistre le choix (cookie). Un refus arrête aussitôt la mesure et efface l'identifiant de visite. */
  setConsent(v: 'yes' | 'no'): void {
    this.consent.set(v);
    try {
      document.cookie = `${CONSENT_COOKIE}=${v}; Max-Age=${CONSENT_DAYS * 86400}; Path=/; SameSite=Lax${location.protocol === 'https:' ? '; Secure' : ''}`;
      if (v === 'no') { localStorage.removeItem(KEY); }
    } catch { /* stockage indisponible */ }
  }

  /** « Gérer les cookies » : le choix est oublié et le bandeau réapparaît. */
  resetConsent(): void {
    this.consent.set(null);
    try {
      document.cookie = `${CONSENT_COOKIE}=; Max-Age=0; Path=/; SameSite=Lax`;
    } catch { /* stockage indisponible */ }
  }

  /** Mesure désactivée par le navigateur (Do Not Track / GPC). */
  blockedByBrowser(): boolean {
    return typeof navigator !== 'undefined' && this.optedOut();
  }

  /** Identifiant de visite anonyme, pour relier un prospect à ses visites (seulement avec son accord). */
  currentVisitorId(): string | null {
    return this.consent() !== 'yes' || this.optedOut() ? null : this.visitorId();
  }

  private visitorId(): string | null {
    try {
      let id = localStorage.getItem(KEY);
      if (!id) {
        id = crypto.randomUUID();
        localStorage.setItem(KEY, id);
      }
      return id;
    } catch {
      return null;
    }
  }

  private optedOut(): boolean {
    const n = navigator as Navigator & { globalPrivacyControl?: boolean };
    return n.doNotTrack === '1' || n.globalPrivacyControl === true;
  }
}

function externalReferrer(): string | null {
  try {
    const r = document.referrer;
    return r && new URL(r).host !== location.host ? r : null;
  } catch {
    return null;
  }
}

function deviceOf(width: number): 'MOBILE' | 'TABLET' | 'DESKTOP' {
  return width < 768 ? 'MOBILE' : width < 1100 ? 'TABLET' : 'DESKTOP';
}

function readConsent(): VisitConsent {
  try {
    const m = document.cookie.match(/(?:^|;\s*)kf_consent=(yes|no)/);
    return m ? (m[1] as 'yes' | 'no') : null;
  } catch {
    return null;
  }
}
