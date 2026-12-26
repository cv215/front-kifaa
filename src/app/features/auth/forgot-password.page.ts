import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { SessionService } from '../../core/session.service';
import { I18nService } from '../../core/i18n.service';
import { errorMessage } from '../../core/api';
import { TranslatePipe } from '../../shared/pipes';
import { AuthBrand } from './auth-brand';

type Step = 'request' | 'code' | 'done';

/** Délai avant de pouvoir redemander un code (le serveur limite aussi à 5 codes par heure). */
const RESEND_SECONDS = 60;

/**
 * Mot de passe oublié, en trois étapes :
 *  1. e-mail ou téléphone → un code à 6 chiffres est envoyé (réponse identique que le compte existe ou non) ;
 *  2. code + nouveau mot de passe (mêmes règles qu'à l'inscription) ;
 *  3. confirmation : toutes les sessions ont été fermées, retour à la connexion.
 */
@Component({
  selector: 'kf-forgot-password',
  imports: [ReactiveFormsModule, RouterLink, TranslatePipe, AuthBrand],
  template: `
    <div class="kfa-shell">
      <kf-auth-brand mode="forgot" photo="photos/kf-auth-forgot.webp" focus="50% 30%" />
      <div class="kfa-left">
        <section class="kfa-pane">
          <!-- Étapes : barre de progression Bootstrap + 3 repères -->
          <div class="fp-steps mb-4" [attr.aria-label]="'site.auth.stepsLabel' | t">
            <div class="progress fp-progress" role="progressbar" [attr.aria-valuenow]="stepIndex() * 50" aria-valuemin="0" aria-valuemax="100">
              <div class="progress-bar" [style.width.%]="stepIndex() * 50"></div>
            </div>
            <ol class="list-unstyled d-flex justify-content-between mb-0">
              @for (s of stepList; track s.key; let i = $index) {
                <li class="fp-step" [class.on]="i === stepIndex()" [class.passed]="i < stepIndex()" [attr.aria-current]="i === stepIndex() ? 'step' : null">
                  <span class="fp-dot"><i class="bi" [class]="'bi bi-' + (i < stepIndex() ? 'check-lg' : s.bi)" aria-hidden="true"></i></span>
                  <span class="fp-lbl">{{ s.label | t }}</span>
                </li>
              }
            </ol>
          </div>

          @switch (step()) {
            @case ('request') {
              <div class="fp-pane">
                <span class="fp-badge mb-3"><i class="bi bi-key-fill" aria-hidden="true"></i></span>
                <h1 class="fp-title">{{ 'site.auth.forgotTitle' | t }}</h1>
                <p class="text-body-secondary mb-4">{{ 'site.auth.forgotLead' | t }}</p>
                @if (error()) {
                  <div class="alert alert-danger d-flex align-items-start gap-2" role="alert"><i class="bi bi-exclamation-triangle-fill" aria-hidden="true"></i><span>{{ error() }}</span></div>
                }
                <form [formGroup]="idForm" (ngSubmit)="send()" novalidate>
                  <label for="fp-id" class="form-label fw-semibold">{{ 'auth.identifier' | t }}</label>
                  <div class="input-group input-group-lg mb-4">
                    <span class="input-group-text"><i class="bi bi-person-fill" aria-hidden="true"></i></span>
                    <input id="fp-id" class="form-control" formControlName="identifier" autocomplete="username" [placeholder]="'site.auth.idPlaceholder' | t">
                  </div>
                  <button class="btn btn-primary btn-lg w-100" type="submit" [disabled]="idForm.invalid || busy()">
                    @if (busy()) { <span class="spinner-border spinner-border-sm" aria-hidden="true"></span> } @else { <i class="bi bi-send-fill" aria-hidden="true"></i> }
                    {{ (busy() ? 'site.auth.forgotSending' : 'site.auth.forgotSend') | t }}
                  </button>
                </form>
                <p class="kfa-alt">{{ 'site.auth.rememberPw' | t }} <a routerLink="/login">{{ 'site.auth.backLogin' | t }}</a></p>
              </div>
            }

            @case ('code') {
              <div class="fp-pane">
                <h1 class="fp-title">{{ 'site.auth.codeTitle' | t }}</h1>
                <div class="alert fp-sent d-flex align-items-start gap-3 mb-4" role="status">
                  <span class="fp-sent-ico"><i class="bi" [class]="channel() === 'SMS' ? 'bi bi-phone-fill' : 'bi bi-envelope-paper-fill'" aria-hidden="true"></i></span>
                  <span class="text-break">{{ ('site.auth.codeSent' + channel()) | t: { id: idForm.controls.identifier.value } }}</span>
                </div>
                @if (error()) {
                  <div class="alert alert-danger d-flex align-items-start gap-2" role="alert"><i class="bi bi-exclamation-triangle-fill" aria-hidden="true"></i><span>{{ error() }}</span></div>
                }
                @if (info()) {
                  <div class="alert alert-success d-flex align-items-start gap-2" role="status"><i class="bi bi-check-circle-fill" aria-hidden="true"></i><span>{{ info() }}</span></div>
                }

                <form [formGroup]="resetForm" (ngSubmit)="reset()" novalidate>
                  <label for="fp-code" class="form-label fw-semibold">{{ 'site.auth.codeLabel' | t }}</label>
                  <input id="fp-code" class="form-control form-control-lg fp-otp mb-4" inputmode="numeric" maxlength="6" autocomplete="one-time-code"
                         placeholder="••••••" formControlName="code">

                  <label for="fp-pw" class="form-label fw-semibold">{{ 'site.auth.newPwLabel' | t }}</label>
                  <div class="input-group input-group-lg">
                    <span class="input-group-text"><i class="bi bi-lock-fill" aria-hidden="true"></i></span>
                    <input id="fp-pw" class="form-control" [type]="showPw() ? 'text' : 'password'" formControlName="password" autocomplete="new-password"
                           [placeholder]="'site.auth.newPwPh' | t" aria-describedby="fp-rules">
                    <button type="button" class="btn btn-outline-secondary fp-eye" (click)="showPw.set(!showPw())" [attr.aria-pressed]="showPw()"
                            [attr.aria-label]="(showPw() ? 'site.auth.hidePw' : 'site.auth.showPw') | t">
                      <i class="bi" [class]="showPw() ? 'bi bi-eye-slash-fill' : 'bi bi-eye-fill'" aria-hidden="true"></i>
                    </button>
                  </div>
                  <div class="progress fp-strength mt-2" role="progressbar" [attr.aria-valuenow]="score()" aria-valuemin="0" aria-valuemax="3" aria-label="Robustesse">
                    <div class="progress-bar" [class.bg-danger]="score() === 1" [class.bg-warning]="score() === 2" [class.bg-success]="score() === 3"
                         [style.width.%]="score() / 3 * 100"></div>
                  </div>
                  <ul class="list-unstyled fp-rules mt-2 mb-4" id="fp-rules">
                    <li [class.ok]="rules().length"><i class="bi" [class]="rules().length ? 'bi bi-check-circle-fill' : 'bi bi-circle'" aria-hidden="true"></i>{{ 'site.auth.ruleLength' | t }}</li>
                    <li [class.ok]="rules().letter"><i class="bi" [class]="rules().letter ? 'bi bi-check-circle-fill' : 'bi bi-circle'" aria-hidden="true"></i>{{ 'site.auth.ruleLetter' | t }}</li>
                    <li [class.ok]="rules().digit"><i class="bi" [class]="rules().digit ? 'bi bi-check-circle-fill' : 'bi bi-circle'" aria-hidden="true"></i>{{ 'site.auth.ruleDigit' | t }}</li>
                  </ul>

                  <label for="fp-confirm" class="form-label fw-semibold">{{ 'site.auth.confirmPwLabel' | t }}</label>
                  <div class="input-group input-group-lg has-validation mb-4">
                    <span class="input-group-text"><i class="bi bi-shield-lock-fill" aria-hidden="true"></i></span>
                    <input id="fp-confirm" class="form-control" [class.is-invalid]="mismatch()" [type]="showPw() ? 'text' : 'password'" formControlName="confirm"
                           autocomplete="new-password" [placeholder]="'site.auth.confirmPwPh' | t" [attr.aria-invalid]="mismatch()">
                    @if (mismatch()) { <div class="invalid-feedback">{{ 'site.auth.pwMismatch' | t }}</div> }
                  </div>

                  <button class="btn btn-primary btn-lg w-100" type="submit" [disabled]="resetForm.invalid || mismatch() || busy()">
                    @if (busy()) { <span class="spinner-border spinner-border-sm" aria-hidden="true"></span> } @else { <i class="bi bi-arrow-repeat" aria-hidden="true"></i> }
                    {{ (busy() ? 'site.auth.resetting' : 'site.auth.resetCta') | t }}
                  </button>
                </form>

                <div class="d-flex flex-wrap justify-content-between gap-2 mt-3">
                  <button type="button" class="btn btn-sm btn-light fp-act" (click)="resend()" [disabled]="cooldown() > 0 || busy()">
                    <i class="bi bi-arrow-clockwise" aria-hidden="true"></i>
                    @if (cooldown() > 0) { {{ 'site.auth.resendIn' | t: { s: cooldown() } }} } @else { {{ 'site.auth.resend' | t }} }
                  </button>
                  <button type="button" class="btn btn-sm btn-light fp-act" (click)="restart()"><i class="bi bi-arrow-left" aria-hidden="true"></i>{{ 'site.auth.changeId' | t }}</button>
                </div>

                <div class="alert fp-tip d-flex gap-3 align-items-start mt-4 mb-0" role="note">
                  <i class="bi bi-shield-fill-exclamation fs-4" aria-hidden="true"></i>
                  <div><strong>{{ 'site.auth.codeTipTitle' | t }}</strong><p class="mb-0 small">{{ 'site.auth.codeTipText' | t }}</p></div>
                </div>
              </div>
            }

            @case ('done') {
              <div class="fp-pane text-center py-3">
                <span class="fp-done mb-4"><i class="bi bi-check-lg" aria-hidden="true"></i></span>
                <h1 class="fp-title">{{ 'site.auth.doneTitle' | t }}</h1>
                <p class="text-body-secondary mx-auto mb-4 fp-done-text">{{ 'site.auth.doneText' | t }}</p>
                <a routerLink="/login" class="btn btn-primary btn-lg px-5"><i class="bi bi-box-arrow-in-right" aria-hidden="true"></i>{{ 'site.auth.backLogin' | t }}</a>
              </div>
            }
          }

          <a routerLink="/contact" class="fp-help mt-4">
            <span class="fp-help-ico"><i class="bi bi-headset" aria-hidden="true"></i></span>
            <span class="flex-grow-1"><strong class="d-block">{{ 'site.auth.needHelp' | t }}</strong><small class="text-body-secondary">{{ 'site.auth.contactUs' | t }}</small></span>
            <i class="bi bi-chevron-right" aria-hidden="true"></i>
          </a>
        </section>
      </div>
    </div>
  `,
  styles: `
    /* Étapes */
    .fp-steps { position: relative; }
    .fp-progress { position: absolute; left: 22px; right: 22px; top: 21px; height: 4px; background: #e9ecef; }
    .fp-progress .progress-bar { background: linear-gradient(90deg, #102a56, #d4af37); transition: width .4s ease; }
    .fp-step { position: relative; z-index: 1; display: flex; flex-direction: column; align-items: center; gap: .4rem; width: 90px; text-align: center; }
    .fp-step:first-child { align-items: flex-start; text-align: left; }
    .fp-step:last-child { align-items: flex-end; text-align: right; }
    .fp-dot { width: 44px; height: 44px; border-radius: 50%; display: grid; place-items: center; font-size: 1.1rem;
      color: #6c757d; background: #fff; border: 2px solid #dee2e6; transition: all .3s; }
    .fp-step.on .fp-dot { color: #d4af37; background: linear-gradient(135deg, #24467f, #07152e); border-color: transparent;
      box-shadow: 0 0 0 5px rgba(16, 42, 86, .12), 0 10px 20px -10px rgba(16, 42, 86, .8); }
    .fp-step.passed .fp-dot { color: #fff; background: #102a56; border-color: #102a56; }
    .fp-lbl { font-size: .78rem; font-weight: 600; color: #6c757d; }
    .fp-step.on .fp-lbl, .fp-step.passed .fp-lbl { color: #102a56; }

    /* Contenu */
    .fp-pane { animation: fp-in .35s ease both; }
    @keyframes fp-in { from { opacity: 0; transform: translateY(8px); } }
    .fp-badge { width: 64px; height: 64px; border-radius: 18px; display: grid; place-items: center; font-size: 1.8rem; color: #d4af37;
      background: linear-gradient(135deg, #24467f, #07152e); box-shadow: 0 14px 28px -14px rgba(16, 42, 86, .9); }
    .fp-title { margin: 0 0 .5rem; font-family: var(--font-display); font-size: clamp(1.6rem, 2.4vw, 2rem); font-weight: 900; letter-spacing: -.02em; color: #212529; }
    .input-group-text { min-width: 52px; justify-content: center; color: #102a56; background: #f3f6fb; }
    .fp-eye { border-color: var(--bs-border-color); }
    .fp-otp { text-align: center; font-family: var(--font-display); font-size: 1.8rem; font-weight: 800; letter-spacing: .6em; padding-left: 1.2em; }
    .fp-strength { height: 6px; }
    .fp-rules { display: flex; flex-wrap: wrap; gap: .35rem 1.1rem; font-size: .82rem; color: #6c757d; }
    .fp-rules li { display: inline-flex; align-items: center; gap: .35rem; }
    .fp-rules li.ok { color: #198754; font-weight: 600; }
    .fp-sent { color: #102a56; background: #e2e8f3; border: 1px solid #bcc8de; border-radius: 14px; }
    .fp-sent-ico { width: 40px; height: 40px; flex: none; border-radius: 12px; display: grid; place-items: center; font-size: 1.15rem; color: #d4af37; background: #102a56; }
    .fp-act { display: inline-flex; align-items: center; gap: .35rem; font-weight: 600; color: #102a56; }
    .fp-tip { color: #4d3d10; background: #f8f0d8; border: 1px solid #ecd99a; border-radius: 14px; }
    .fp-tip .bi { color: #a8862a; }
    .fp-done { width: 96px; height: 96px; margin: 0 auto; border-radius: 50%; display: grid; place-items: center; font-size: 3rem; color: #fff;
      background: linear-gradient(135deg, #20a36b, #198754); box-shadow: 0 0 0 10px rgba(25, 135, 84, .12), 0 20px 40px -18px rgba(25, 135, 84, .8); }
    .fp-done-text { max-width: 44ch; }
    .fp-help { display: flex; align-items: center; gap: .9rem; padding: .9rem 1.1rem; border-radius: 14px; text-decoration: none; color: #212529;
      background: #f8f9fa; border: 1px solid #e9ecef; transition: border-color .2s, background .2s; }
    .fp-help:hover { background: #fff; border-color: #bcc8de; }
    .fp-help-ico { width: 42px; height: 42px; flex: none; border-radius: 12px; display: grid; place-items: center; font-size: 1.2rem; color: #d4af37; background: #102a56; }
    @media (max-width: 400px) {
      .fp-step { width: 72px; }
      .fp-otp { font-size: 1.4rem; letter-spacing: .45em; }
    }
    @media (prefers-reduced-motion: reduce) { .fp-pane { animation: none; } .fp-dot, .fp-progress .progress-bar { transition: none; } }
  `
})
export class ForgotPasswordPage {
  private session = inject(SessionService);
  private i18n = inject(I18nService);
  private fb = inject(FormBuilder).nonNullable;
  private timer?: ReturnType<typeof setInterval>;

  readonly step = signal<Step>('request');
  readonly stepList = [
    { key: 'request', bi: 'envelope-fill', label: 'site.auth.chipRequest' },
    { key: 'code', bi: 'shield-lock-fill', label: 'site.auth.chipCode' },
    { key: 'done', bi: 'check-circle-fill', label: 'site.auth.chipDone' }
  ];
  readonly stepIndex = computed(() => ({ request: 0, code: 1, done: 2 })[this.step()]);
  readonly channel = signal<'EMAIL' | 'SMS'>('EMAIL');
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);
  readonly info = signal<string | null>(null);
  readonly showPw = signal(false);
  readonly cooldown = signal(0);

  readonly idForm = this.fb.group({ identifier: ['', [Validators.required, Validators.maxLength(190)]] });
  readonly resetForm = this.fb.group({
    code: ['', [Validators.required, Validators.pattern(/^\d{6}$/)]],
    password: ['', [Validators.required, Validators.pattern(/^(?=.*[A-Za-z])(?=.*\d).{10,128}$/)]],
    confirm: ['', Validators.required]
  });

  private readonly values = toSignal(this.resetForm.valueChanges, { initialValue: this.resetForm.getRawValue() });
  /** Critères affichés en direct : exactement ceux du serveur (10 caractères, une lettre, un chiffre). */
  readonly rules = computed(() => {
    const v = this.values().password ?? '';
    return { length: v.length >= 10, letter: /[A-Za-z]/.test(v), digit: /\d/.test(v) };
  });
  /** Robustesse affichée (0 à 3) : nombre de règles du serveur respectées. */
  readonly score = computed(() => { const r = this.rules(); return Number(r.length) + Number(r.letter) + Number(r.digit); });
  readonly mismatch = computed(() => {
    const { password, confirm } = this.values();
    return !!confirm && confirm !== password;
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => clearInterval(this.timer));
  }

  send(): void {
    this.request(() => {
      this.resetForm.reset();
      this.go('code');
    });
  }

  resend(): void {
    this.request(() => this.info.set(this.i18n.t('site.auth.resent')));
  }

  restart(): void {
    clearInterval(this.timer);
    this.cooldown.set(0);
    this.error.set(null);
    this.info.set(null);
    this.go('request');
  }

  reset(): void {
    const { code, password } = this.resetForm.getRawValue();
    this.busy.set(true);
    this.error.set(null);
    this.info.set(null);
    this.session.resetPassword(this.idForm.controls.identifier.value.trim(), code, password).subscribe({
      next: () => { this.busy.set(false); clearInterval(this.timer); this.go('done'); },
      error: e => { this.busy.set(false); this.error.set(errorMessage(e, this.i18n)); }
    });
  }

  private request(onSent: () => void): void {
    this.busy.set(true);
    this.error.set(null);
    this.info.set(null);
    this.session.forgotPassword(this.idForm.controls.identifier.value.trim()).subscribe({
      next: r => {
        this.busy.set(false);
        this.channel.set(r.channel === 'SMS' ? 'SMS' : 'EMAIL');
        this.startCooldown();
        onSent();
      },
      error: e => { this.busy.set(false); this.error.set(errorMessage(e, this.i18n)); }
    });
  }

  /** Change d'étape et remonte en haut du formulaire (utile sur téléphone, où l'étape 2 est longue). */
  private go(step: Step): void {
    this.step.set(step);
    const smooth = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
    // après le rendu de la nouvelle étape, sinon le changement de hauteur interrompt le défilement
    requestAnimationFrame(() => window.scrollTo({ top: 0, behavior: smooth }));
  }

  private startCooldown(): void {
    clearInterval(this.timer);
    this.cooldown.set(RESEND_SECONDS);
    this.timer = setInterval(() => {
      const left = this.cooldown() - 1;
      this.cooldown.set(Math.max(0, left));
      if (left <= 0) { clearInterval(this.timer); }
    }, 1000);
  }
}
