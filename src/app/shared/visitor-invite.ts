import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { filter, map } from 'rxjs';
import { environment } from '../../environments/environment';
import { VisitTrackerService } from '../core/visit-tracker.service';
import { SessionService } from '../core/session.service';
import { I18nService } from '../core/i18n.service';
import { errorMessage } from '../core/api';
import { TranslatePipe } from './pipes';
import { IconComponent } from './icon';

const DISMISS_KEY = 'kf.invite';
const DISMISS_DAYS = 14;
/** L'invitation n'apparaît qu'à partir de la 2e page vue, ou après 25 s sur le site. */
const MIN_PAGES = 2;
const DELAY_MS = 25000;

/**
 * Site public : bandeau de consentement (cookie propriétaire « kf_consent ») puis, avec l'accord du visiteur,
 * invitation « Recevez les avantages KIFAA » : prénom, e-mail et/ou numéro WhatsApp, chaque canal coché explicitement.
 * Un cookie ne contient jamais d'e-mail ni de numéro : seules les coordonnées saisies volontairement sont enregistrées.
 */
@Component({
  selector: 'kf-visitor-invite',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, RouterLink, TranslatePipe, IconComponent],
  template: `
    @if (showBanner()) {
      <div class="banner" role="region" [attr.aria-label]="'invite.bannerTitle' | t">
        <p><strong>{{ 'invite.bannerTitle' | t }}</strong> {{ 'invite.bannerText' | t }} <a routerLink="/privacy">{{ 'invite.learnMore' | t }}</a></p>
        <div class="b-acts">
          <button type="button" class="btn btn-outline-primary btn-sm" (click)="tracker.setConsent('no')">{{ 'invite.refuse' | t }}</button>
          <button type="button" class="btn btn-primary btn-sm" (click)="tracker.setConsent('yes')">{{ 'invite.accept' | t }}</button>
        </div>
      </div>
    }

    @if (showCard()) {
      <aside class="card" role="dialog" aria-modal="false" [attr.aria-label]="'invite.title' | t">
        <button type="button" class="x" (click)="dismiss()" [attr.aria-label]="'common.close' | t"><kf-icon name="x" [size]="16" /></button>
        @if (done()) {
          <div class="done"><span class="ok"><kf-icon name="check" [size]="22" /></span>
            <strong>{{ 'invite.thanks' | t }}</strong><p>{{ (askedEmail() ? 'invite.checkEmail' : 'invite.thanksText') | t }}</p>
            <a routerLink="/register" class="btn btn-primary btn-sm" (click)="dismiss()">{{ 'site.createAccount' | t }}</a></div>
        } @else {
          <span class="tag"><kf-icon name="gift" [size]="14" />{{ 'invite.tag' | t }}</span>
          <h3>{{ 'invite.title' | t }}</h3>
          <p class="sub">{{ 'invite.sub' | t }}</p>
          <form (ngSubmit)="submit()">
            <input name="fn" [(ngModel)]="firstName" maxlength="100" autocomplete="given-name" [placeholder]="'invite.firstName' | t" [attr.aria-label]="'invite.firstName' | t" />
            <input name="em" type="email" [(ngModel)]="email" maxlength="190" autocomplete="email" [placeholder]="'invite.email' | t" [attr.aria-label]="'invite.email' | t" />
            <label class="chk"><input type="checkbox" name="ce" [(ngModel)]="consentEmail" [disabled]="!email.trim()" /> {{ 'invite.byEmail' | t }}</label>
            <input name="ph" type="tel" [(ngModel)]="phone" maxlength="30" autocomplete="tel" [placeholder]="'invite.phone' | t" [attr.aria-label]="'invite.phone' | t" />
            <label class="chk"><input type="checkbox" name="cw" [(ngModel)]="consentWhatsapp" [disabled]="!phone.trim()" /> {{ 'invite.byWhatsapp' | t }}</label>
            <p class="legal">{{ 'invite.consent' | t }} <a routerLink="/privacy">{{ 'invite.learnMore' | t }}</a></p>
            @if (error()) { <p class="err" role="alert">{{ error() }}</p> }
            <button type="submit" class="btn btn-primary" [disabled]="busy() || !canSubmit()">{{ 'invite.submit' | t }}</button>
            <a routerLink="/register" class="reg" (click)="dismiss()">{{ 'invite.orRegister' | t }}</a>
          </form>
        }
      </aside>
    }
  `,
  styles: [`
    .banner { position: fixed; left: 1rem; right: 1rem; bottom: 1rem; z-index: 60; max-width: 760px; margin: 0 auto; display: flex; gap: 1rem; align-items: center;
      padding: .9rem 1.1rem; border-radius: 16px; background: var(--surface); border: 1px solid var(--line); box-shadow: 0 12px 40px rgba(33, 37, 41, .18); }
    .banner p { margin: 0; font-size: .85rem; line-height: 1.45; flex: 1; }
    .b-acts { display: flex; gap: .4rem; flex: none; }
    @media (max-width: 640px) { .banner { flex-direction: column; align-items: stretch; } .b-acts { justify-content: flex-end; } }
    .card { position: fixed; right: 1.2rem; bottom: 1.2rem; z-index: 60; width: min(360px, calc(100vw - 2rem)); padding: 1.2rem 1.2rem 1rem; border-radius: 18px;
      background: var(--surface); border: 1px solid var(--line); box-shadow: 0 18px 50px rgba(33, 37, 41, .22); animation: up .35s ease-out; }
    @keyframes up { from { transform: translateY(20px); opacity: 0; } to { transform: none; opacity: 1; } }
    @media (prefers-reduced-motion: reduce) { .card { animation: none; } }
    .x { position: absolute; top: .6rem; right: .6rem; border: 0; background: none; cursor: pointer; color: var(--ink-500); padding: .3rem; border-radius: 8px; }
    .tag { display: inline-flex; gap: .3rem; align-items: center; font-size: .72rem; font-weight: 700; color: var(--brand);
      background: color-mix(in srgb, var(--brand) 10%, transparent); padding: .2rem .55rem; border-radius: 999px; }
    h3 { margin: .55rem 0 .25rem; font-size: 1.1rem; }
    .sub { margin: 0 0 .8rem; font-size: .85rem; color: var(--ink-500); }
    form { display: grid; gap: .45rem; }
    form input:not([type=checkbox]) { padding: .55rem .75rem; border: 1px solid var(--line); border-radius: 10px; font: inherit; background: var(--bg); }
    .chk { display: flex; gap: .45rem; align-items: center; font-size: .8rem; margin-bottom: .2rem; }
    .legal { font-size: .72rem; color: var(--ink-500); margin: .2rem 0; line-height: 1.4; }
    .err { font-size: .8rem; color: var(--red-600, #dc3545); margin: 0; }
    .reg { text-align: center; font-size: .8rem; }
    .done { text-align: center; display: grid; gap: .4rem; justify-items: center; padding: .5rem 0; }
    .done p { margin: 0 0 .4rem; font-size: .85rem; color: var(--ink-500); }
    .ok { width: 44px; height: 44px; border-radius: 50%; display: grid; place-items: center; background: #198754; color: #fff; }
  `]
})
export class VisitorInviteComponent {
  readonly tracker = inject(VisitTrackerService);
  private readonly session = inject(SessionService);
  private readonly http = inject(HttpClient);
  private readonly i18n = inject(I18nService);
  private readonly router = inject(Router);
  /** Sur la page Confidentialité, l'invitation ne doit pas masquer les boutons de choix. */
  private readonly onPrivacy = toSignal(this.router.events.pipe(
    filter((e): e is NavigationEnd => e instanceof NavigationEnd), map(e => e.urlAfterRedirects.startsWith('/privacy'))),
    { initialValue: this.router.url.startsWith('/privacy') });

  private readonly waited = signal(false);
  private readonly dismissed = signal(recentlyDismissed());
  readonly done = signal(false);
  /** Un e-mail a été donné : un lien de confirmation y a été envoyé (double opt-in). */
  readonly askedEmail = signal(false);
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);
  firstName = '';
  email = '';
  phone = '';
  consentEmail = false;
  consentWhatsapp = false;

  /** Ni pour les comptes connectés, ni si le navigateur refuse le suivi. */
  private readonly eligible = computed(() => !this.session.isAuthenticated() && !this.tracker.blockedByBrowser());
  readonly showBanner = computed(() => this.eligible() && this.tracker.consent() === null);
  readonly showCard = computed(() => this.eligible() && this.tracker.consent() === 'yes' && !this.dismissed() && !this.onPrivacy()
    && (this.done() || this.tracker.pagesThisVisit() >= MIN_PAGES || this.waited()));

  constructor() {
    const t = setTimeout(() => this.waited.set(true), DELAY_MS);
    inject(DestroyRef).onDestroy(() => clearTimeout(t));
  }

  canSubmit(): boolean {
    return (this.consentEmail && !!this.email.trim()) || (this.consentWhatsapp && !!this.phone.trim());
  }

  submit(): void {
    if (!this.canSubmit() || this.busy()) { return; }
    this.busy.set(true);
    this.error.set(null);
    this.http.post(`${environment.apiBase}/public/leads`, {
      visitorId: this.tracker.currentVisitorId(), firstName: this.firstName.trim() || null,
      email: this.consentEmail ? this.email.trim() : null, phone: this.consentWhatsapp ? withCountryCode(this.phone) : null,
      consentEmail: this.consentEmail, consentWhatsapp: this.consentWhatsapp, language: this.i18n.lang(), path: location.pathname
    }).subscribe({
      next: () => { this.busy.set(false); this.askedEmail.set(this.consentEmail && !!this.email.trim()); this.done.set(true); remember(); },
      error: e => { this.busy.set(false); this.error.set(errorMessage(e, this.i18n)); }
    });
  }

  dismiss(): void {
    this.dismissed.set(true);
    remember();
  }
}

function remember(): void {
  try { localStorage.setItem(DISMISS_KEY, String(Date.now())); } catch { /* ignore */ }
}

function recentlyDismissed(): boolean {
  try {
    const at = Number(localStorage.getItem(DISMISS_KEY) ?? 0);
    return at > 0 && Date.now() - at < DISMISS_DAYS * 86400000;
  } catch {
    return false;
  }
}

/** Numéro camerounais saisi sans indicatif (9 chiffres) : +237 ajouté. Sinon, laissé tel quel (vérifié par l'API). */
function withCountryCode(raw: string): string {
  const digits = raw.replace(/[^0-9+]/g, '');
  return !digits.startsWith('+') && digits.length === 9 ? '+237' + digits : raw.trim();
}
