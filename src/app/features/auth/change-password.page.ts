import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { SessionService } from '../../core/session.service';
import { I18nService } from '../../core/i18n.service';
import { errorMessage } from '../../core/api';
import { TranslatePipe } from '../../shared/pipes';
import { IconComponent } from '../../shared/icon';
import { RevealToggleComponent } from '../../shared/reveal-toggle';

@Component({
  selector: 'kf-change-password',
  imports: [ReactiveFormsModule, TranslatePipe, IconComponent, RevealToggleComponent],
  template: `
    <div class="card card-body" style="max-width:480px;margin:2rem auto">
      <h1>{{ 'auth.changePasswordTitle' | t }}</h1>
      @if (session.mustChangePassword()) { <div class="alert alert-warning">{{ 'auth.mustChange' | t }}</div> }
      @if (!session.isAuthenticated()) { <div class="alert alert-info">{{ 'auth.loginFirst' | t }}</div> }
      @if (error()) { <div class="alert alert-danger" role="alert">{{ error() }}</div> }
      <form [formGroup]="form" (ngSubmit)="submit()">
        <div class="field"><label for="c">{{ 'auth.currentPassword' | t }}</label>
          <div class="input-icon"><kf-icon name="lock" [size]="18" />
            <input id="c" [type]="show.c ? 'text' : 'password'" formControlName="current" autocomplete="current-password">
            <kf-reveal-toggle [shown]="show.c" (shownChange)="show.c = $event" controls="c" /></div></div>
        <div class="field"><label for="n">{{ 'auth.newPassword' | t }}</label>
          <div class="input-icon"><kf-icon name="key" [size]="18" />
            <input id="n" [type]="show.n ? 'text' : 'password'" formControlName="next" autocomplete="new-password">
            <kf-reveal-toggle [shown]="show.n" (shownChange)="show.n = $event" controls="n" /></div>
          <span class="hint">{{ 'validation.passwordRule' | t }}</span></div>
        <div class="field"><label for="r">{{ 'auth.repeatPassword' | t }}</label>
          <div class="input-icon"><kf-icon name="key" [size]="18" />
            <input id="r" [type]="show.r ? 'text' : 'password'" formControlName="repeat" autocomplete="new-password">
            <kf-reveal-toggle [shown]="show.r" (shownChange)="show.r = $event" controls="r" /></div>
          @if (form.value.repeat && form.value.repeat !== form.value.next) { <span class="field-error">{{ 'validation.mismatch' | t }}</span> }</div>
        <button class="btn btn-primary" type="submit"
                [disabled]="form.invalid || form.value.repeat !== form.value.next || busy() || !session.isAuthenticated()">{{ 'common.save' | t }}</button>
      </form>
    </div>
  `
})
export class ChangePasswordPage {
  readonly session = inject(SessionService);
  private router = inject(Router);
  private i18n = inject(I18nService);
  readonly busy = signal(false);
  readonly show = { c: false, n: false, r: false };
  readonly error = signal<string | null>(null);
  readonly form = inject(FormBuilder).nonNullable.group({
    current: ['', Validators.required],
    next: ['', [Validators.required, Validators.pattern(/^(?=.*[A-Za-z])(?=.*\d).{10,128}$/)]],
    repeat: ['', Validators.required]
  });

  submit(): void {
    this.busy.set(true);
    this.error.set(null);
    this.session.changePassword(this.form.controls.current.value, this.form.controls.next.value).subscribe({
      next: t => this.router.navigateByUrl(t.user.accountType === 'STAFF' ? '/admin' : '/app'),
      error: e => { this.busy.set(false); this.error.set(errorMessage(e, this.i18n)); }
    });
  }
}
