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
import { AuthAside } from './auth-aside';

@Component({
  selector: 'kf-login',
  imports: [ReactiveFormsModule, RouterLink, TranslatePipe, IconComponent, AuthAside, ConfirmDialogComponent],
  template: `
    <div class="auth-grid">
      <kf-auth-aside titleKey="site.auth.loginAsideTitle" photo="photos/auth-login.webp" />

      <div class="auth-col">
        <section class="auth-card">
          <span class="tag">{{ 'site.auth.loginTag' | t }}</span>
          <h1>{{ 'site.auth.loginTitle1' | t }}<br>{{ 'site.auth.loginTitle2' | t }}</h1>
          <p class="lead">{{ (deviceStep() ? 'site.auth.deviceLead' : 'site.auth.loginLead') | t }}</p>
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
            } @else { <div class="alert alert-error" role="alert"><kf-icon name="alert" [size]="18" />{{ error() }}</div> }
          }

          @if (!deviceStep()) {
            <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
              <div class="field">
                <label for="id">{{ 'auth.identifier' | t }}</label>
                <div class="input-icon">
                  <kf-icon name="user" [size]="18" />
                  <input id="id" formControlName="identifier" autocomplete="username" [placeholder]="'site.auth.idPlaceholder' | t">
                </div>
              </div>
              <div class="field">
                <div class="pw-head">
                  <label for="pw">{{ 'auth.password' | t }}</label>
                  <a routerLink="/forgot-password" class="forgot">{{ 'site.auth.forgotLink' | t }}</a>
                </div>
                <div class="input-icon">
                  <kf-icon name="lock" [size]="18" />
                  <input id="pw" [type]="showPw() ? 'text' : 'password'" formControlName="password" autocomplete="current-password"
                         [placeholder]="'site.auth.pwPlaceholder' | t">
                  <button type="button" class="reveal" (click)="showPw.set(!showPw())" [attr.aria-pressed]="showPw()"
                          [attr.aria-label]="(showPw() ? 'site.auth.hidePw' : 'site.auth.showPw') | t">
                    <kf-icon [name]="showPw() ? 'eyeOff' : 'eye'" [size]="18" />
                  </button>
                </div>
              </div>
              <button class="btn btn-primary btn-lg submit" type="submit" [disabled]="form.invalid || busy()">
                {{ (busy() ? 'site.auth.signingIn' : 'auth.login') | t }} <kf-icon name="arrowRight" [size]="18" [stroke]="2.2" />
              </button>
            </form>

            <div class="note device">
              <strong>{{ 'site.auth.newDeviceTitle' | t }}</strong>
              <p>{{ 'site.auth.newDeviceText' | t }}</p>
            </div>
            <p class="switch">{{ 'site.auth.newHere' | t }} <a routerLink="/register" class="link-strong">{{ 'site.createAccount' | t }} →</a></p>
          } @else {
            <form [formGroup]="otpForm" (ngSubmit)="verifyDevice()">
              <div class="note">{{ 'auth.newDevice' | t: { channel: ('auth.via.' + channel()) | t } }}</div>
              <div class="field">
                <label for="otp">{{ 'auth.code' | t }}</label>
                <input id="otp" inputmode="numeric" maxlength="6" formControlName="code" autocomplete="one-time-code" class="otp" placeholder="••••••">
              </div>
              <button class="btn btn-primary btn-lg submit" type="submit" [disabled]="otpForm.invalid || busy()">
                {{ 'common.confirm' | t }} <kf-icon name="arrowRight" [size]="18" [stroke]="2.2" />
              </button>
              <div class="code-actions">
                <button type="button" class="btn-link" (click)="resend()" [disabled]="cooldown() > 0 || busy()">
                  @if (cooldown() > 0) { {{ 'site.auth.resendIn' | t: { s: cooldown() } }} } @else { ↻ {{ 'site.auth.resend' | t }} }
                </button>
                <button type="button" class="btn-link" (click)="backToLogin()">← {{ 'site.auth.otherAccount' | t }}</button>
              </div>
            </form>
          }
        </section>

        <kf-confirm-dialog [open]="!!restoreUntil()" icon="clock" [busy]="busy()"
                           [heading]="'deletion.restoreTitle' | t" [confirmLabel]="'deletion.restoreButton' | t" [cancelLabel]="'common.cancel' | t"
                           (confirmed)="restore()" (cancelled)="restoreUntil.set(null)">
          <p>{{ 'deletion.restoreText' | t: { date: restoreUntil() ?? '' } }}</p>
        </kf-confirm-dialog>

        <section class="help-strip" [attr.aria-label]="'site.assistance' | t">
          <div><strong>{{ 'site.auth.helpErrorTitle' | t }}</strong><p>{{ 'site.auth.helpErrorText' | t }}</p></div>
          <div><strong>{{ 'site.auth.helpLockTitle' | t }}</strong><p>{{ 'site.auth.helpLockText' | t }} <a routerLink="/contact">{{ 'site.assistance' | t }}</a></p></div>
        </section>
      </div>
    </div>
  `,
  styles: `
    .code-actions { display: flex; flex-wrap: wrap; justify-content: space-between; gap: .5rem 1.5rem; margin-top: .4rem; }
    .code-actions .btn-link { display: inline-block; }
    .code-actions .btn-link:disabled { color: var(--ink-400); cursor: default; }
    .pw-head { display: flex; align-items: baseline; justify-content: space-between; gap: 1rem; }
    .forgot { font-size: .82rem; font-weight: 600; color: var(--brand); text-decoration: none; }
    .forgot:hover { text-decoration: underline; }
    .field:focus-within .pw-head label { color: var(--brand); }
    .lock-alert { --lock-c: var(--amber-700); display: flex; gap: .8rem; align-items: flex-start; background: var(--amber-50); color: var(--amber-700);
      border: 1px solid color-mix(in srgb, var(--amber-700) 25%, transparent); }
    .lock-alert.blocked { --lock-c: var(--red-700, #B42318); background: color-mix(in srgb, var(--red-700, #B42318) 9%, var(--surface)); color: var(--red-700, #B42318);
      border-color: color-mix(in srgb, var(--red-700, #B42318) 30%, transparent); }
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
  readonly form = this.fb.group({ identifier: ['', Validators.required], password: ['', Validators.required] });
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
    const { identifier, password } = this.form.getRawValue();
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
