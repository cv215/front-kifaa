import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { SessionService } from '../../core/session.service';
import { I18nService } from '../../core/i18n.service';
import { errorMessage } from '../../core/api';
import { TranslatePipe } from '../../shared/pipes';
import { IconComponent } from '../../shared/icon';
import { AuthAside } from './auth-aside';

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
  imports: [ReactiveFormsModule, RouterLink, TranslatePipe, IconComponent, AuthAside],
  template: `
    <div class="auth-grid">
      <kf-auth-aside titleKey="site.auth.forgotAsideTitle" photo="photos/auth-login.webp" />

      <div class="auth-col">
        <section class="auth-card">
          <ol class="chips steps-chips" [attr.aria-label]="'site.auth.stepsLabel' | t">
            <li class="chip" [class.on]="step() === 'request'" [class.passed]="step() !== 'request'"
                [attr.aria-current]="step() === 'request' ? 'step' : null">01 {{ 'site.auth.chipRequest' | t }}</li>
            <li class="chip" [class.on]="step() === 'code'" [class.passed]="step() === 'done'"
                [attr.aria-current]="step() === 'code' ? 'step' : null">02 {{ 'site.auth.chipCode' | t }}</li>
            <li class="chip" [class.on]="step() === 'done'" [attr.aria-current]="step() === 'done' ? 'step' : null">03 {{ 'site.auth.chipDone' | t }}</li>
          </ol>

          @switch (step()) {
            @case ('request') {
              <div class="pane">
                <span class="tag">{{ 'site.auth.forgotTag' | t }}</span>
                <h1>{{ 'site.auth.forgotTitle' | t }}</h1>
                <p class="lead">{{ 'site.auth.forgotLead' | t }}</p>
                @if (error()) { <div class="alert alert-error" role="alert"><kf-icon name="alert" [size]="18" />{{ error() }}</div> }
                <form [formGroup]="idForm" (ngSubmit)="send()" novalidate>
                  <div class="field">
                    <label for="fp-id">{{ 'auth.identifier' | t }}</label>
                    <div class="input-icon">
                      <kf-icon name="user" [size]="18" />
                      <input id="fp-id" formControlName="identifier" autocomplete="username" [placeholder]="'site.auth.idPlaceholder' | t">
                    </div>
                  </div>
                  <button class="btn btn-primary btn-lg submit" type="submit" [disabled]="idForm.invalid || busy()">
                    {{ (busy() ? 'site.auth.forgotSending' : 'site.auth.forgotSend') | t }} <kf-icon name="send" [size]="18" [stroke]="2.2" />
                  </button>
                </form>
                <p class="switch">{{ 'site.auth.rememberPw' | t }} <a routerLink="/login" class="link-strong">{{ 'site.auth.backLogin' | t }} →</a></p>
              </div>
            }

            @case ('code') {
              <div class="pane">
                <span class="tag">{{ 'site.auth.forgotTag' | t }}</span>
                <h1>{{ 'site.auth.codeTitle' | t }}</h1>
                <div class="sent">
                  <span class="sent-icon"><kf-icon [name]="channel() === 'SMS' ? 'smartphone' : 'message'" [size]="20" /></span>
                  <p>{{ ('site.auth.codeSent' + channel()) | t: { id: idForm.controls.identifier.value } }}</p>
                </div>
                @if (error()) { <div class="alert alert-error" role="alert"><kf-icon name="alert" [size]="18" />{{ error() }}</div> }
                @if (info()) { <div class="alert alert-success" role="status"><kf-icon name="tick" [size]="18" />{{ info() }}</div> }

                <form [formGroup]="resetForm" (ngSubmit)="reset()" novalidate>
                  <div class="field">
                    <label for="fp-code">{{ 'site.auth.codeLabel' | t }}</label>
                    <input id="fp-code" class="otp" inputmode="numeric" maxlength="6" autocomplete="one-time-code" placeholder="••••••"
                           formControlName="code">
                  </div>

                  <div class="field">
                    <label for="fp-pw">{{ 'site.auth.newPwLabel' | t }}</label>
                    <div class="input-icon">
                      <kf-icon name="lock" [size]="18" />
                      <input id="fp-pw" [type]="showPw() ? 'text' : 'password'" formControlName="password" autocomplete="new-password"
                             [placeholder]="'site.auth.newPwPh' | t" aria-describedby="fp-rules">
                      <button type="button" class="reveal" (click)="showPw.set(!showPw())" [attr.aria-pressed]="showPw()"
                              [attr.aria-label]="(showPw() ? 'site.auth.hidePw' : 'site.auth.showPw') | t">
                        <kf-icon [name]="showPw() ? 'eyeOff' : 'eye'" [size]="18" />
                      </button>
                    </div>
                    <ul class="pw-rules" id="fp-rules">
                      <li [class.ok]="rules().length"><kf-icon [name]="rules().length ? 'tick' : 'clock'" [size]="14" [stroke]="2.4" />{{ 'site.auth.ruleLength' | t }}</li>
                      <li [class.ok]="rules().letter"><kf-icon [name]="rules().letter ? 'tick' : 'clock'" [size]="14" [stroke]="2.4" />{{ 'site.auth.ruleLetter' | t }}</li>
                      <li [class.ok]="rules().digit"><kf-icon [name]="rules().digit ? 'tick' : 'clock'" [size]="14" [stroke]="2.4" />{{ 'site.auth.ruleDigit' | t }}</li>
                    </ul>
                  </div>

                  <div class="field">
                    <label for="fp-confirm">{{ 'site.auth.confirmPwLabel' | t }}</label>
                    <div class="input-icon">
                      <kf-icon name="lock" [size]="18" />
                      <input id="fp-confirm" [type]="showPw() ? 'text' : 'password'" formControlName="confirm" autocomplete="new-password"
                             [placeholder]="'site.auth.confirmPwPh' | t" [attr.aria-invalid]="mismatch()">
                    </div>
                    @if (mismatch()) { <span class="field-error">{{ 'site.auth.pwMismatch' | t }}</span> }
                  </div>

                  <button class="btn btn-primary btn-lg submit" type="submit" [disabled]="resetForm.invalid || mismatch() || busy()">
                    {{ (busy() ? 'site.auth.resetting' : 'site.auth.resetCta') | t }} <kf-icon name="arrowRight" [size]="18" [stroke]="2.2" />
                  </button>
                </form>

                <div class="code-actions">
                  <button type="button" class="btn-link" (click)="resend()" [disabled]="cooldown() > 0 || busy()">
                    @if (cooldown() > 0) { {{ 'site.auth.resendIn' | t: { s: cooldown() } }} } @else { ↻ {{ 'site.auth.resend' | t }} }
                  </button>
                  <button type="button" class="btn-link" (click)="restart()">← {{ 'site.auth.changeId' | t }}</button>
                </div>

                <div class="note note-amber tip">
                  <kf-icon name="shield" [size]="18" />
                  <div><strong>{{ 'site.auth.codeTipTitle' | t }}</strong><p>{{ 'site.auth.codeTipText' | t }}</p></div>
                </div>
              </div>
            }

            @case ('done') {
              <div class="pane done">
                <svg class="seal" viewBox="0 0 96 96" aria-hidden="true">
                  <circle class="seal-ring" cx="48" cy="48" r="42" />
                  <path class="seal-tick" d="M30 49 l12 12 l24 -26" />
                </svg>
                <h1>{{ 'site.auth.doneTitle' | t }}</h1>
                <p class="lead">{{ 'site.auth.doneText' | t }}</p>
                <a routerLink="/login" class="btn btn-primary btn-lg submit">{{ 'site.auth.backLogin' | t }} <kf-icon name="arrowRight" [size]="18" [stroke]="2.2" /></a>
              </div>
            }
          }
        </section>
      </div>
    </div>
  `,
  styles: `
    .steps-chips { list-style: none; padding: 0; margin: 0 0 1.4rem; }
    .pane { animation: fp-in .55s var(--ease-out) both; }
    @keyframes fp-in { from { opacity: 0; transform: translateX(18px); filter: blur(4px); } }
    .chip.passed { background: var(--brand-50); color: var(--brand); }
    .sent { display: flex; gap: .8rem; align-items: flex-start; margin: 0 0 1.5rem; padding: .9rem 1rem; border-radius: 12px;
      background: color-mix(in srgb, var(--brand) 8%, var(--surface)); border: 1px solid color-mix(in srgb, var(--brand) 22%, var(--line)); }
    .sent p { margin: 0; color: var(--ink-700, var(--ink-600)); font-size: .92rem; line-height: 1.55; word-break: break-word; }
    .sent-icon { width: 38px; height: 38px; flex: none; border-radius: 10px; display: grid; place-items: center; background: var(--brand); color: var(--on-brand);
      animation: fp-ping 2.4s ease-out .6s 2; }
    @keyframes fp-ping { 0% { box-shadow: 0 0 0 0 color-mix(in srgb, var(--brand) 45%, transparent); } 100% { box-shadow: 0 0 0 14px transparent; } }
    .pw-rules { list-style: none; margin: .55rem 0 0; padding: 0; display: flex; flex-wrap: wrap; gap: .4rem 1.1rem; }
    .pw-rules li { display: inline-flex; align-items: center; gap: .35rem; font-size: .78rem; color: var(--ink-600); }
    .pw-rules li.ok { color: var(--brand); font-weight: 500; }
    .code-actions { display: flex; flex-wrap: wrap; justify-content: space-between; gap: .5rem 1.5rem; }
    .code-actions .btn-link { display: inline-block; }
    .code-actions .btn-link:disabled { color: var(--ink-400); cursor: default; }
    .tip { display: flex; gap: .7rem; align-items: flex-start; margin: 1.6rem 0 0; }
    .tip kf-icon { flex: none; margin-top: .1rem; }
    .tip p { margin: .2rem 0 0; font-size: .85rem; }
    .done { text-align: center; display: flex; flex-direction: column; align-items: center; padding: .6rem 0; }
    .done .lead { max-width: 46ch; }
    .seal { width: 96px; height: 96px; margin-bottom: .4rem; }
    .seal-ring { fill: color-mix(in srgb, var(--brand) 12%, transparent); stroke: var(--brand); stroke-width: 3; stroke-dasharray: 264; stroke-dashoffset: 264;
      transform: rotate(-90deg); transform-origin: center; animation: fp-draw .9s var(--ease-out) .15s forwards; }
    .seal-tick { fill: none; stroke: var(--brand); stroke-width: 5; stroke-linecap: round; stroke-linejoin: round; stroke-dasharray: 60; stroke-dashoffset: 60;
      animation: fp-draw .5s var(--ease-out) .9s forwards; }
    @keyframes fp-draw { to { stroke-dashoffset: 0; } }
    @media (prefers-reduced-motion: reduce) {
      .pane, .sent-icon { animation: none; }
      .seal-ring, .seal-tick { animation: none; stroke-dashoffset: 0; }
    }
  `
})
export class ForgotPasswordPage {
  private session = inject(SessionService);
  private i18n = inject(I18nService);
  private fb = inject(FormBuilder).nonNullable;
  private timer?: ReturnType<typeof setInterval>;

  readonly step = signal<Step>('request');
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
