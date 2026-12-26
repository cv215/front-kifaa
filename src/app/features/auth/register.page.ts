import { Component, inject, signal } from '@angular/core';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { SessionService } from '../../core/session.service';
import { I18nService } from '../../core/i18n.service';
import { errorMessage } from '../../core/api';
import { TranslatePipe } from '../../shared/pipes';
import { IconComponent } from '../../shared/icon';
import { AuthBrand } from './auth-brand';

/** Numéro camerounais saisi après l'indicatif +237 : 9 chiffres (espaces et « +237 » tolérés). */
function localDigits(v: string): string {
  let d = (v || '').replace(/\D/g, '');
  if (d.startsWith('237') && d.length === 12) { d = d.slice(3); }
  return d;
}
const cmPhone = (c: AbstractControl): ValidationErrors | null => (localDigits(c.value).length === 9 ? null : { phone: true });
/** Nom complet : au moins un prénom et un nom. */
const fullName = (c: AbstractControl): ValidationErrors | null => (/^\s*\S+\s+\S+/.test(c.value || '') ? null : { fullName: true });

/**
 * Inscription (maquette KIFAA). Un seul compte « Particulier » pour acheter et vendre ; « Entreprise » a son propre compte.
 * Les pièces d'identité sont demandées plus tard, à l'étape « Vérification ».
 */
@Component({
  selector: 'kf-register',
  imports: [ReactiveFormsModule, RouterLink, TranslatePipe, IconComponent, AuthBrand],
  template: `
    <div class="kfa-shell">
      <kf-auth-brand mode="register" photo="photos/hero-client.webp" focus="50% 22%" />
      <section class="kfa-pane">
        <header class="kfa-fhead">
          <h1>{{ 'site.auth.regTitle' | t }}</h1>
          <p>{{ 'site.auth.regLead' | t }}</p>
        </header>
        <div class="kfa-body">
          <h2 class="kfa-title" id="acc-title">{{ 'site.auth.accountInfo' | t }}</h2>
          @if (error()) { <div class="alert alert-danger" role="alert"><kf-icon name="alert" [size]="18" />{{ error() }}</div> }

          <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
            <fieldset class="kfa-types" aria-labelledby="acc-title">
              <label class="kfa-type" [class.on]="type() === 'INDIVIDUAL'">
                <input type="radio" formControlName="accountType" value="INDIVIDUAL">
                <kf-icon name="user" [size]="30" [stroke]="1.9" />
                <span><strong>{{ 'site.auth.individual' | t }}</strong><small>{{ 'site.auth.indivSub' | t }}</small></span>
                @if (type() === 'INDIVIDUAL') { <span class="chk" aria-hidden="true"><kf-icon name="tick" [size]="14" [stroke]="3" /></span> }
              </label>
              <label class="kfa-type" [class.on]="type() === 'BUSINESS'">
                <input type="radio" formControlName="accountType" value="BUSINESS">
                <kf-icon name="building" [size]="30" [stroke]="1.9" />
                <span><strong>{{ 'site.auth.business' | t }}</strong><small>{{ 'site.auth.bizSub' | t }}</small></span>
                @if (type() === 'BUSINESS') { <span class="chk" aria-hidden="true"><kf-icon name="tick" [size]="14" [stroke]="3" /></span> }
              </label>
            </fieldset>

            @if (type() === 'BUSINESS') {
              <div class="kfa-field">
                <div class="kfa-input"><kf-icon name="building" [size]="20" />
                  <input formControlName="companyName" autocomplete="organization" [placeholder]="'site.auth.companyPh2' | t" [attr.aria-label]="'site.auth.companyPh2' | t"></div>
              </div>
            }
            <div class="kfa-field">
              <div class="kfa-input"><kf-icon name="user" [size]="20" />
                <input formControlName="fullName" autocomplete="name" [placeholder]="'site.auth.fullNamePh' | t" [attr.aria-label]="'site.auth.fullNamePh' | t"></div>
              @if (bad('fullName')) { <span class="kfa-err">{{ 'site.auth.fullNameErr' | t }}</span> }
            </div>
            <div class="kfa-field">
              <div class="kfa-input"><kf-icon name="message" [size]="20" />
                <input type="email" formControlName="email" autocomplete="email" [placeholder]="'site.auth.emailPh' | t" [attr.aria-label]="'site.auth.emailPh' | t"></div>
              @if (bad('email')) { <span class="kfa-err">{{ 'validation.email' | t }}</span> }
            </div>
            <div class="kfa-field">
              <div class="kfa-input"><kf-icon name="smartphone" [size]="20" />
                <span class="dial"><span class="cm" aria-hidden="true"></span>+237</span>
                <input formControlName="phone" inputmode="tel" autocomplete="tel-national" [placeholder]="'site.auth.phonePh' | t" [attr.aria-label]="'site.auth.phonePh' | t"></div>
              @if (bad('phone')) { <span class="kfa-err">{{ 'validation.phone' | t }}</span> }
            </div>
            <div class="kfa-field">
              <div class="kfa-input"><kf-icon name="lock" [size]="20" />
                <input [type]="showPw() ? 'text' : 'password'" formControlName="password" autocomplete="new-password"
                       [placeholder]="'site.auth.pwPh2' | t" [attr.aria-label]="'site.auth.pwPh2' | t">
                <button type="button" class="eye" (click)="showPw.set(!showPw())" [attr.aria-pressed]="showPw()"
                        [attr.aria-label]="(showPw() ? 'site.auth.hidePw' : 'site.auth.showPw') | t">
                  <kf-icon [name]="showPw() ? 'eye' : 'eyeOff'" [size]="20" /></button>
              </div>
              @if (bad('password')) { <span class="kfa-err">{{ 'site.auth.pwRuleHint' | t }}</span> }
            </div>
            <div class="kfa-field">
              <div class="kfa-input"><kf-icon name="lock" [size]="20" />
                <input [type]="showPw2() ? 'text' : 'password'" formControlName="confirm" autocomplete="new-password"
                       [placeholder]="'site.auth.confirmPh' | t" [attr.aria-label]="'site.auth.confirmPh' | t">
                <button type="button" class="eye" (click)="showPw2.set(!showPw2())" [attr.aria-pressed]="showPw2()"
                        [attr.aria-label]="(showPw2() ? 'site.auth.hidePw' : 'site.auth.showPw') | t">
                  <kf-icon [name]="showPw2() ? 'eye' : 'eyeOff'" [size]="20" /></button>
              </div>
              @if (mismatch()) { <span class="kfa-err">{{ 'site.auth.pwMismatch' | t }}</span> }
            </div>

            @if (showRef()) {
              <div class="kfa-field">
                <div class="kfa-input"><kf-icon name="gift" [size]="20" />
                  <input formControlName="referralCode" [placeholder]="'site.auth.refPh' | t" [attr.aria-label]="'auth.referralCode' | t"></div>
              </div>
            } @else {
              <button type="button" class="kfa-link" (click)="showRef.set(true)">{{ 'site.auth.haveRef' | t }}</button>
            }

            <label class="kfa-check"><input type="checkbox" formControlName="terms">
              <span>{{ 'site.auth.termsA' | t }} <a routerLink="/terms" target="_blank">{{ 'site.auth.termsLink' | t }}</a> {{ 'site.auth.termsB' | t }}
                <a routerLink="/privacy" target="_blank">{{ 'site.auth.privacyLink' | t }}</a> {{ 'site.auth.termsC' | t }}</span></label>

            <button class="btn btn-primary btn-lg w-100" type="submit" [disabled]="!canSubmit() || busy()">
              {{ (busy() ? 'site.auth.creating' : 'site.auth.createBtn') | t }} <kf-icon name="arrowRight" [size]="22" [stroke]="2.2" />
            </button>
          </form>
          <p class="kfa-alt">{{ 'site.auth.haveAccountQ' | t }} <a routerLink="/login">{{ 'site.auth.signIn' | t }}</a></p>
        </div>
      </section>
    </div>
  `
})
export class RegisterPage {
  private session = inject(SessionService);
  private router = inject(Router);
  private i18n = inject(I18nService);
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);
  readonly showPw = signal(false);
  readonly showPw2 = signal(false);
  readonly form = inject(FormBuilder).nonNullable.group({
    accountType: ['INDIVIDUAL' as 'INDIVIDUAL' | 'BUSINESS', Validators.required],
    companyName: ['', Validators.maxLength(200)],
    fullName: ['', [Validators.required, Validators.maxLength(200), fullName]],
    email: ['', [Validators.required, Validators.email]],
    phone: ['', [Validators.required, cmPhone]],
    password: ['', [Validators.required, Validators.pattern(/^(?=.*[A-Za-z])(?=.*\d).{10,128}$/)]],
    confirm: ['', Validators.required],
    referralCode: ['', Validators.maxLength(16)],
    terms: [false, Validators.requiredTrue]
  });
  readonly type = toSignal(this.form.controls.accountType.valueChanges, { initialValue: this.form.controls.accountType.value });
  private readonly values = toSignal(this.form.valueChanges, { initialValue: this.form.getRawValue() });
  /** Code de parrainage : repris d'un lien « /register?ref=CODE », sinon saisi via « J'ai un code de parrainage ». */
  readonly showRef = signal(false);

  constructor() {
    const ref = inject(ActivatedRoute).snapshot.queryParamMap.get('ref');
    if (ref) { this.form.controls.referralCode.setValue(ref.trim().slice(0, 16)); this.showRef.set(true); }
  }

  bad(name: 'fullName' | 'email' | 'phone' | 'password'): boolean {
    const c = this.form.controls[name];
    return c.invalid && c.touched;
  }

  mismatch(): boolean {
    const v = this.values();
    return !!v.confirm && this.form.controls.confirm.touched && v.confirm !== v.password;
  }

  canSubmit(): boolean {
    const v = this.values();
    const companyOk = v.accountType !== 'BUSINESS' || !!(v.companyName ?? '').trim();
    return this.form.valid && v.confirm === v.password && companyOk;
  }

  submit(): void {
    if (!this.canSubmit()) { this.form.markAllAsTouched(); return; }
    this.busy.set(true);
    this.error.set(null);
    const v = this.form.getRawValue();
    const parts = v.fullName.trim().split(/\s+/);
    this.session.register({
      accountType: v.accountType, companyName: v.accountType === 'BUSINESS' ? v.companyName.trim() : null,
      firstName: parts[0], lastName: parts.slice(1).join(' '), phone: '+237' + localDigits(v.phone), email: v.email.trim(),
      country: 'CM', city: '', password: v.password, referralCode: v.referralCode.trim() || null,
      preferredLanguage: this.i18n.lang(), acceptTerms: v.terms
    }).subscribe({
      next: () => this.router.navigateByUrl('/app/security?welcome=1'),
      error: e => { this.busy.set(false); this.error.set(errorMessage(e, this.i18n)); }
    });
  }
}
