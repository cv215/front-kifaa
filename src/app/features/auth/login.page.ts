import { Component, DestroyRef, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { SessionService } from '../../core/session.service';
import { I18nService } from '../../core/i18n.service';
import { errorCode, errorMessage } from '../../core/api';
import { HttpErrorResponse } from '@angular/common/http';
import { ApiError } from '../../core/models';
import { ConfirmDialogComponent } from '../../shared/confirm-dialog';
import { TranslatePipe } from '../../shared/pipes';
import { TokenResponse } from '../../core/models';
import { IconComponent } from '../../shared/icon';
import { AuthBrand } from './auth-brand';

@Component({
  selector: 'kf-login',
  imports: [ReactiveFormsModule, RouterLink, TranslatePipe, IconComponent, AuthBrand, ConfirmDialogComponent],
  template: `
    <div class="kfa-shell">
      <kf-auth-brand mode="login" photo="photos/page-security.webp" focus="45% 25%" />
      <div class="kfa-left">
        <section class="kfa-pane">
          <header class="kfa-fhead">
            <h1>{{ 'site.auth.kfLogin1' | t }} {{ 'site.auth.kfLogin2' | t }} <em>{{ 'site.auth.kfLogin3' | t }}</em></h1>
            <p>{{ 'site.auth.kfLoginLead' | t }}</p>
          </header>
          <div class="kfa-body">
            @if (info()) { <div class="alert alert-success" role="status"><kf-icon name="tick" [size]="18" />{{ info() }}</div> }
            @if (error()) {
              @if (lockCode()) {
                <div class="alert lock-alert" [class.blocked]="lockCode() === 'ACCOUNT_LOGIN_BLOCKED'" role="alert">
                  <span class="lock-icon"><kf-icon [name]="lockCode() === 'ACCOUNT_LOGIN_BLOCKED' ? 'shield' : 'clock'" [size]="20" /></span>
                  <div>
                    <strong>{{ (lockCode() === 'ACCOUNT_LOGIN_BLOCKED' ? 'site.auth.blockedTitle' : 'site.auth.lockedTitle') | t }}</strong>
                    <p>{{ error() }}</p>
                    @if (lockCode() === 'ACCOUNT_LOGIN_BLOCKED') { <a routerLink="/contact" class="link-strong">{{ 'site.auth.contactSupport' | t }} →</a> }
                  </div>
                </div>
              } @else { <div class="alert alert-danger" role="alert"><kf-icon name="alert" [size]="18" />{{ error() }}</div> }
            }

            @if (!deviceStep()) {
              <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
                <div class="kfa-field">
                  <label for="id" class="kfa-label">{{ 'site.auth.idLabel' | t }}</label>
                  <div class="kfa-input"><kf-icon name="message" [size]="20" />
                    <input id="id" formControlName="identifier" autocomplete="username" [placeholder]="'site.auth.idPh2' | t"></div>
                </div>
                <div class="kfa-field">
                  <label for="pw" class="kfa-label">{{ 'site.auth.pwLabel' | t }}</label>
                  <div class="kfa-input"><kf-icon name="lock" [size]="20" />
                    <input id="pw" [type]="showPw() ? 'text' : 'password'" formControlName="password" autocomplete="current-password"
                           [placeholder]="'site.auth.pwPh3' | t">
                    <button type="button" class="eye" (click)="showPw.set(!showPw())" [attr.aria-pressed]="showPw()"
                            [attr.aria-label]="(showPw() ? 'site.auth.hidePw' : 'site.auth.showPw') | t">
                      <kf-icon [name]="showPw() ? 'eye' : 'eyeOff'" [size]="20" /></button>
                  </div>
                </div>
                <div class="kfa-row">
                  <label class="kfa-check"><input type="checkbox" formControlName="remember"> <span>{{ 'site.auth.remember' | t }}</span></label>
                  <a routerLink="/forgot-password" class="forgot">{{ 'site.auth.forgotLink' | t }}</a>
                </div>
                <button class="btn btn-primary btn-lg w-100" type="submit" [disabled]="form.invalid || busy()">
                  {{ (busy() ? 'site.auth.signingIn' : 'site.auth.signIn') | t }} <kf-icon name="arrowRight" [size]="22" [stroke]="2.2" />
                </button>
              </form>
              <p class="to-reg">{{ 'site.auth.noAccountQ' | t }} <a routerLink="/register">{{ 'site.auth.signUp' | t }}</a></p>
            } @else {
              <p class="lead">{{ 'site.auth.deviceLead' | t }}</p>
              <form [formGroup]="otpForm" (ngSubmit)="verifyDevice()">
                <div class="note">{{ 'auth.newDevice' | t: { channel: ('auth.via.' + channel()) | t } }}</div>
                <div class="kfa-field">
                  <label for="otp" class="kfa-label">{{ 'auth.code' | t }}</label>
                  <div class="kfa-input"><kf-icon name="key" [size]="20" />
                    <input id="otp" inputmode="numeric" maxlength="6" formControlName="code" autocomplete="one-time-code" class="otp" placeholder="••••••"></div>
                </div>
                <button class="btn btn-primary btn-lg w-100" type="submit" [disabled]="otpForm.invalid || busy()">
                  {{ 'common.confirm' | t }} <kf-icon name="arrowRight" [size]="22" [stroke]="2.2" />
                </button>
                <div class="code-actions">
                  <button type="button" class="btn-link" (click)="resend()" [disabled]="cooldown() > 0 || busy()">
                    @if (cooldown() > 0) { {{ 'site.auth.resendIn' | t: { s: cooldown() } }} } @else { ↻ {{ 'site.auth.resend' | t }} }
                  </button>
                  <button type="button" class="btn-link" (click)="backToLogin()">← {{ 'site.auth.otherAccount' | t }}</button>
                </div>
              </form>
            }
          </div>
        </section>
      </div>

      <kf-confirm-dialog [open]="!!restoreUntil()" icon="clock" [busy]="busy()"
                         [heading]="'deletion.restoreTitle' | t" [confirmLabel]="'deletion.restoreButton' | t" [cancelLabel]="'common.cancel' | t"
                         (confirmed)="restore()" (cancelled)="restoreUntil.set(null)">
        <p>{{ 'deletion.restoreText' | t: { date: restoreUntil() ?? '' } }}</p>
      </kf-confirm-dialog>
    </div>
  `,
  styles: `
    .forgot { font-size: .95rem; font-weight: 600; color: #102a56; text-decoration: underline; }
    .to-reg { margin: 1.1rem 0 0; text-align: center; font-size: .95rem; color: #212529; }
    .to-reg a { color: #102a56; font-weight: 700; }
    .promo { display: flex; gap: 1.1rem; align-items: center; padding: 1.2rem 1.4rem; border-radius: 16px; color: var(--ink-900);
      background: linear-gradient(120deg, var(--brand-50), color-mix(in srgb, var(--brand) 14%, var(--surface))); border: 1px solid var(--line); }
    .promo strong { font-family: var(--font-display); font-size: 1.05rem; }
    .promo p { margin: .25rem 0 0; color: var(--ink-600); font-size: .86rem; }
    .promo-ico { position: relative; width: 58px; height: 58px; flex: none; border-radius: 16px; display: grid; place-items: center;
      color: #fff; background: linear-gradient(135deg, #102a56, #102a56); box-shadow: 0 10px 24px -10px #102a56; }
    .promo-ico .lk { position: absolute; right: -4px; bottom: -4px; padding: 3px; border-radius: 7px; background: #e0bf55; color: #212529; }
    .code-actions { display: flex; flex-wrap: wrap; justify-content: space-between; gap: .5rem 1.5rem; margin-top: .4rem; }
    .code-actions .btn-link { display: inline-block; }
    .code-actions .btn-link:disabled { color: var(--ink-400); cursor: default; }
    .pw-head { display: flex; align-items: baseline; justify-content: space-between; gap: 1rem; }
    .forgot { font-size: .82rem; font-weight: 600; color: var(--brand); text-decoration: none; }
    .forgot:hover { text-decoration: underline; }
    .field:focus-within .pw-head label { color: var(--brand); }
    .lock-alert { --lock-c: var(--amber-700); display: flex; gap: .8rem; align-items: flex-start; background: var(--amber-50); color: var(--amber-700);
      border: 1px solid color-mix(in srgb, var(--amber-700) 25%, transparent); }
    .lock-alert.blocked { --lock-c: var(--red-700, #dc3545); background: color-mix(in srgb, var(--red-700, #dc3545) 9%, var(--surface)); color: var(--red-700, #dc3545);
      border-color: color-mix(in srgb, var(--red-700, #dc3545) 30%, transparent); }
    .lock-alert strong { display: block; }
    .lock-alert p { margin: .2rem 0 .4rem; color: var(--ink-700, var(--ink-600)); font-size: .88rem; }
    .lock-icon { width: 36px; height: 36px; flex: none; border-radius: 10px; display: grid; place-items: center; color: #fff; background: var(--lock-c);
      animation: lock-pulse 2.4s ease-out .3s 2; }
    @keyframes lock-pulse { from { box-shadow: 0 0 0 0 color-mix(in srgb, var(--lock-c) 45%, transparent); } to { box-shadow: 0 0 0 12px transparent; } }
    @media (prefers-reduced-motion: reduce) { .lock-icon { animation: none; } }
    .lock-icon kf-icon { color: #fff; }
  `
})
export class LoginPage {
  private session = inject(SessionService);
  private router = inject(Router);
  private i18n = inject(I18nService);
  private fb = inject(FormBuilder).nonNullable;
  readonly form = this.fb.group({ identifier: ['', Validators.required], password: ['', Validators.required], remember: [false] });
  readonly otpForm = this.fb.group({ code: ['', [Validators.required, Validators.pattern(/^\d{6}$/)]] });
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);
  readonly deviceStep = signal(false);
  readonly channel = signal('');
  readonly showPw = signal(false);
  readonly info = signal<string | null>(null);
  /** Secondes avant de pouvoir redemander un code (le serveur limite en plus à 5 envois par heure). */
  readonly cooldown = signal(0);
  private timer?: ReturnType<typeof setInterval>;

  constructor() {
    inject(DestroyRef).onDestroy(() => clearInterval(this.timer));
  }

  /** Compte en cours de suppression : date de suppression définitive (affichée dans la fenêtre de récupération). */
  readonly restoreUntil = signal<string | null>(null);

  /** ACCOUNT_LOCKED (blocage temporaire) ou ACCOUNT_LOGIN_BLOCKED (service client) : affichage dédié. */
  readonly lockCode = signal<string | null>(null);

  submit(restoreAccount = false): void {
    this.busy.set(true);
    this.error.set(null);
    this.info.set(null);
    this.lockCode.set(null);
    const { identifier, password, remember } = this.form.getRawValue();
    this.session.setRemember(!!remember);
    this.session.login(identifier, password, restoreAccount).subscribe({
      next: r => {
        this.busy.set(false);
        if (restoreAccount) {
          this.restoreUntil.set(null);
          this.info.set(this.i18n.t('deletion.restored'));
        }
        if (r.deviceVerificationRequired) {
          this.channel.set(r.verificationChannel ?? '');
          this.deviceStep.set(true);
          this.startCooldown();
        } else if (r.tokens) {
          this.redirect(r.tokens);
        }
      },
      error: e => {
        this.busy.set(false);
        const code = errorCode(e);
        if (code === 'ACCOUNT_DELETION_PENDING') {
          this.restoreUntil.set(this.longDate((e as HttpErrorResponse).error as ApiError | null));
          return;
        }
        this.restoreUntil.set(null);
        this.lockCode.set(code === 'ACCOUNT_LOCKED' || code === 'ACCOUNT_LOGIN_BLOCKED' ? code : null);
        this.error.set(errorMessage(e, this.i18n));
      }
    });
  }

  /** « Récupérer mon compte » : même connexion, avec la demande d'annulation de la suppression. */
  restore(): void {
    this.submit(true);
  }

  private longDate(body: ApiError | null): string {
    const d = new Date(body?.details?.['scheduledAt'] ?? '');
    return isNaN(d.getTime()) ? '—'
      : new Intl.DateTimeFormat(this.i18n.lang() === 'fr' ? 'fr-FR' : 'en-GB', { dateStyle: 'long' }).format(d);
  }

  /**
   * Nouveau code : la connexion est relancée avec les identifiants déjà saisis. Le serveur annule l'ancien code
   * et envoie le nouveau (même canal) ; seul le dernier code reçu est valable.
   */
  resend(): void {
    if (this.cooldown() > 0 || this.busy()) { return; }
    this.busy.set(true);
    this.error.set(null);
    this.info.set(null);
    const { identifier, password } = this.form.getRawValue();
    this.session.login(identifier, password).subscribe({
      next: r => {
        this.busy.set(false);
        if (r.deviceVerificationRequired) {
          this.channel.set(r.verificationChannel ?? this.channel());
          this.otpForm.reset();
          this.info.set(this.i18n.t('site.auth.resentDevice'));
          this.startCooldown();
        } else if (r.tokens) {
          this.redirect(r.tokens);
        }
      },
      error: e => {
        this.busy.set(false);
        const code = errorCode(e);
        if (code === 'ACCOUNT_LOCKED' || code === 'ACCOUNT_LOGIN_BLOCKED') { this.lockCode.set(code); }
        this.error.set(errorMessage(e, this.i18n));
      }
    });
  }

  backToLogin(): void {
    clearInterval(this.timer);
    this.cooldown.set(0);
    this.deviceStep.set(false);
    this.otpForm.reset();
    this.error.set(null);
    this.info.set(null);
  }

  private startCooldown(): void {
    clearInterval(this.timer);
    this.cooldown.set(60);
    this.timer = setInterval(() => {
      const left = this.cooldown() - 1;
      this.cooldown.set(Math.max(0, left));
      if (left <= 0) { clearInterval(this.timer); }
    }, 1000);
  }

  verifyDevice(): void {
    this.busy.set(true);
    this.error.set(null);
    this.info.set(null);
    this.session.verifyDevice(this.form.controls.identifier.value, this.otpForm.controls.code.value).subscribe({
      next: t => { this.busy.set(false); this.redirect(t); },
      error: e => { this.busy.set(false); this.error.set(errorMessage(e, this.i18n)); }
    });
  }

  private redirect(t: TokenResponse): void {
    if (t.mustChangePassword) {
      this.router.navigateByUrl('/change-password');
    } else {
      this.router.navigateByUrl(t.user.accountType === 'STAFF' ? '/admin' : '/app');
    }
  }
}
