import { Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { SessionService } from '../../core/session.service';
import { I18nService } from '../../core/i18n.service';
import { errorMessage } from '../../core/api';
import { TranslatePipe } from '../../shared/pipes';
import { IconComponent } from '../../shared/icon';
import { AuthAside } from './auth-aside';
import { toSignal } from '@angular/core/rxjs-interop';

/**
 * Inscription (étape 1 de l'onboarding). Les pièces (photo du visage, pièce d'identité, documents d'entreprise)
 * sont transmises à l'étape « Vérification d'identité », dans un espace privé et chiffré.
 */
@Component({
  selector: 'kf-register',
  imports: [ReactiveFormsModule, RouterLink, TranslatePipe, IconComponent, AuthAside],
  template: `
    <div class="auth-grid">
      <kf-auth-aside titleKey="site.auth.registerAsideTitle" photo="photos/auth-register.webp" />

      <div class="auth-col">
        <section class="auth-card">
          <ol class="chips steps-chips" [attr.aria-label]="'site.auth.stepsLabel' | t">
            <li class="chip on" aria-current="step">01 {{ 'site.auth.chipAccount' | t }}</li>
            <li class="chip">02 {{ 'site.auth.chipSecurity' | t }}</li>
            <li class="chip">03 {{ 'site.auth.chipIdentity' | t }}</li>
          </ol>
          <span class="tag">{{ 'site.auth.welcomeTag' | t }}</span>
          <h1>{{ 'site.auth.registerTitle' | t }}</h1>
          <p class="lead">{{ 'site.auth.registerLead' | t }}</p>
          @if (error()) { <div class="alert alert-error" role="alert"><kf-icon name="alert" [size]="18" />{{ error() }}</div> }

          <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
            <fieldset class="type-field">
              <legend class="sr-only">{{ 'auth.accountType' | t }}</legend>
              <div class="type-grid">
                <label class="type-card" [class.on]="type() === 'INDIVIDUAL'">
                  <input type="radio" formControlName="accountType" value="INDIVIDUAL">
                  <kf-icon name="user" [size]="22" />
                  <span><strong>{{ 'site.auth.individual' | t }}</strong><small>{{ 'site.auth.individualSub' | t }}</small></span>
                </label>
                <label class="type-card" [class.on]="type() === 'BUSINESS'">
                  <input type="radio" formControlName="accountType" value="BUSINESS">
                  <kf-icon name="building" [size]="22" />
                  <span><strong>{{ 'site.auth.business' | t }}</strong><small>{{ 'site.auth.businessSub' | t }}</small></span>
                </label>
              </div>
            </fieldset>

            @if (type() === 'BUSINESS') {
              <div class="field">
                <label for="company">{{ 'auth.companyName' | t }}</label>
                <input id="company" formControlName="companyName" autocomplete="organization" [placeholder]="'site.auth.companyPh' | t">
              </div>
            }
            <div class="two">
              <div class="field"><label for="fn">{{ 'auth.firstName' | t }}</label>
                <input id="fn" formControlName="firstName" autocomplete="given-name" [placeholder]="'site.auth.firstPh' | t"></div>
              <div class="field"><label for="ln">{{ 'auth.lastName' | t }}</label>
                <input id="ln" formControlName="lastName" autocomplete="family-name" [placeholder]="'site.auth.lastPh' | t"></div>
              <div class="field">
                <label for="co">{{ 'auth.country' | t }}</label>
                <select id="co" formControlName="country"><option value="CM">Cameroun / Cameroon</option></select>
              </div>
              <div class="field"><label for="ci">{{ 'auth.city' | t }}</label>
                <input id="ci" formControlName="city" autocomplete="address-level2" [placeholder]="'site.auth.cityPh' | t"></div>
              <div class="field">
                <label for="ph">{{ 'auth.phone' | t }}</label>
                <input id="ph" formControlName="phone" inputmode="tel" autocomplete="tel" placeholder="+237 6XX XX XX XX">
                @if (invalid('phone')) { <span class="field-error">{{ 'validation.phone' | t }}</span> }
              </div>
              <div class="field">
                <label for="em">{{ 'auth.email' | t }}</label>
                <input id="em" type="email" formControlName="email" autocomplete="email" placeholder="vous@exemple.cm">
                @if (invalid('email')) { <span class="field-error">{{ 'validation.email' | t }}</span> }
              </div>
            </div>

            <div class="field">
              <label for="pw">{{ 'auth.password' | t }}</label>
              <div class="input-icon">
                <kf-icon name="lock" [size]="18" />
                <input id="pw" [type]="showPw() ? 'text' : 'password'" formControlName="password" autocomplete="new-password"
                       [placeholder]="'site.auth.newPwPh' | t" aria-describedby="pw-rules">
                <button type="button" class="reveal" (click)="showPw.set(!showPw())" [attr.aria-pressed]="showPw()"
                        [attr.aria-label]="(showPw() ? 'site.auth.hidePw' : 'site.auth.showPw') | t">
                  <kf-icon [name]="showPw() ? 'eyeOff' : 'eye'" [size]="18" />
                </button>
              </div>
              <ul class="pw-rules" id="pw-rules">
                <li [class.ok]="rules().length"><kf-icon [name]="rules().length ? 'tick' : 'clock'" [size]="14" [stroke]="2.4" />{{ 'site.auth.ruleLength' | t }}</li>
                <li [class.ok]="rules().letter"><kf-icon [name]="rules().letter ? 'tick' : 'clock'" [size]="14" [stroke]="2.4" />{{ 'site.auth.ruleLetter' | t }}</li>
                <li [class.ok]="rules().digit"><kf-icon [name]="rules().digit ? 'tick' : 'clock'" [size]="14" [stroke]="2.4" />{{ 'site.auth.ruleDigit' | t }}</li>
              </ul>
            </div>

            <div class="field">
              <label for="ref">{{ 'auth.referralCode' | t }}</label>
              <input id="ref" formControlName="referralCode" [placeholder]="'site.auth.refPh' | t" aria-describedby="ref-hint">
              <span class="hint" id="ref-hint">{{ 'site.auth.refHint' | t }}</span>
            </div>

            <label class="consent"><input type="checkbox" formControlName="consent"> <span>{{ 'auth.consent' | t }}</span></label>
            <label class="consent"><input type="checkbox" formControlName="terms">
              <span>{{ 'legal.acceptA' | t }} <a routerLink="/terms" target="_blank">{{ 'legal.termsLink' | t }}</a> {{ 'legal.acceptB' | t }}
                <a routerLink="/privacy" target="_blank">{{ 'legal.privacyLink' | t }}</a>.</span></label>
            <button class="btn btn-primary btn-lg submit" type="submit" [disabled]="form.invalid || busy()">
              {{ (busy() ? 'site.auth.creating' : 'auth.createAccount') | t }} <kf-icon name="arrowRight" [size]="18" [stroke]="2.2" />
            </button>
          </form>
          <p class="switch">{{ 'auth.haveAccount' | t }} <a routerLink="/login" class="link-strong">{{ 'nav.login' | t }} →</a></p>
        </section>
      </div>
    </div>
  `,
  styles: `
    .steps-chips { list-style: none; padding: 0; margin: 0 0 1.4rem; }
    .type-field { border: 0; padding: 0; margin: 0 0 1.3rem; }
    .type-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: .8rem; }
    .type-card { position: relative; display: flex; gap: .8rem; align-items: flex-start; padding: 1rem 1.1rem; cursor: pointer;
      border: 1.5px solid var(--line); border-radius: 12px; background: var(--surface); transition: border-color .15s, background .15s; }
    .type-card:hover { border-color: var(--brand); }
    .type-card.on { border-color: var(--brand); background: var(--brand-50); }
    .type-card.on::after { content: ""; position: absolute; top: .8rem; right: .8rem; width: 10px; height: 10px; border-radius: 50%;
      background: var(--brand); box-shadow: 0 0 0 3px var(--surface); }
    .type-card:focus-within { outline: 2px solid var(--brand); outline-offset: 2px; }
    .type-card input { position: absolute; opacity: 0; width: 1px; height: 1px; }
    .type-card kf-icon { color: var(--brand); flex: none; margin-top: .1rem; }
    .type-card span { display: flex; flex-direction: column; gap: .2rem; }
    .type-card strong { font-size: .95rem; color: var(--ink-900); }
    .type-card small { font-size: .78rem; color: var(--ink-600); line-height: 1.45; }
    .two { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0 1rem; }
    .pw-rules { list-style: none; margin: .55rem 0 0; padding: 0; display: flex; flex-wrap: wrap; gap: .4rem 1.1rem; }
    .pw-rules li { display: inline-flex; align-items: center; gap: .35rem; font-size: .78rem; color: var(--ink-600); }
    .pw-rules li.ok { color: var(--brand); font-weight: 500; }
    .consent { display: flex; gap: .65rem; align-items: flex-start; font-size: .85rem; color: var(--ink-600); margin: .3rem 0 1.4rem; cursor: pointer; }
    .consent + .consent { margin-top: -.8rem; }
    .consent a { color: var(--brand); }
    .consent input { width: 18px; height: 18px; margin-top: .1rem; flex: none; accent-color: var(--brand); }
    @media (max-width: 640px) { .two, .type-grid { grid-template-columns: minmax(0, 1fr); } }
  `
})
export class RegisterPage {
  private session = inject(SessionService);
  private router = inject(Router);
  private i18n = inject(I18nService);
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);
  readonly form = inject(FormBuilder).nonNullable.group({
    accountType: ['INDIVIDUAL' as 'INDIVIDUAL' | 'BUSINESS', Validators.required],
    companyName: [''],
    firstName: ['', [Validators.required, Validators.maxLength(100)]],
    lastName: ['', [Validators.required, Validators.maxLength(100)]],
    phone: ['', [Validators.required, Validators.pattern(/^\+?\d{8,15}$/)]],
    email: ['', [Validators.required, Validators.email]],
    country: ['CM', Validators.required],
    city: ['', Validators.required],
    password: ['', [Validators.required, Validators.pattern(/^(?=.*[A-Za-z])(?=.*\d).{10,128}$/)]],
    referralCode: [''],
    consent: [false, Validators.requiredTrue],
    terms: [false, Validators.requiredTrue]
  });

  readonly showPw = signal(false);
  readonly type = toSignal(this.form.controls.accountType.valueChanges, { initialValue: this.form.controls.accountType.value });
  private readonly pw = toSignal(this.form.controls.password.valueChanges, { initialValue: '' });
  /** Critères affichés en direct : exactement ceux du validateur (10 caractères, une lettre, un chiffre). */
  readonly rules = computed(() => {
    const v = this.pw();
    return { length: v.length >= 10, letter: /[A-Za-z]/.test(v), digit: /\d/.test(v) };
  });

  invalid(name: 'phone' | 'email' | 'password'): boolean {
    const c = this.form.controls[name];
    return c.invalid && c.touched;
  }

  submit(): void {
    this.busy.set(true);
    this.error.set(null);
    const v = this.form.getRawValue();
    this.session.register({
      accountType: v.accountType, companyName: v.accountType === 'BUSINESS' ? v.companyName : null,
      firstName: v.firstName, lastName: v.lastName, phone: v.phone, email: v.email, country: v.country, city: v.city,
      password: v.password, referralCode: v.referralCode || null, preferredLanguage: this.i18n.lang(), acceptTerms: v.terms
    }).subscribe({
      next: () => this.router.navigateByUrl('/app/security?welcome=1'),
      error: e => { this.busy.set(false); this.error.set(errorMessage(e, this.i18n)); }
    });
  }
}
