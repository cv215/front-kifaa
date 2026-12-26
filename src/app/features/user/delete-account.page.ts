import { Component, DestroyRef, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { environment } from '../../../environments/environment';
import { SessionService } from '../../core/session.service';
import { I18nService } from '../../core/i18n.service';
import { errorMessage } from '../../core/api';
import { TranslatePipe } from '../../shared/pipes';
import { IconComponent } from '../../shared/icon';

/** Étape 2 de la suppression : saisie du code reçu par e-mail (avec « Renvoyer le code »). */
@Component({
  selector: 'kf-delete-account',
  imports: [ReactiveFormsModule, RouterLink, TranslatePipe, IconComponent],
  template: `
    <section class="card card-body del-card">
      <span class="ico"><kf-icon name="trash" [size]="24" [stroke]="2" /></span>
      <h2>{{ 'deletion.codeTitle' | t }}</h2>
      <p class="muted">
        @if (sentTo()) { {{ 'deletion.codeSentTo' | t: { to: sentTo()! } }} } @else { {{ 'deletion.codeSent' | t }} }
      </p>
      @if (info()) { <div class="alert alert-success" role="status">{{ info() }}</div> }
      @if (error()) { <div class="alert alert-danger" role="alert">{{ error() }}</div> }

      <form [formGroup]="form" (ngSubmit)="confirm()" novalidate>
        <div class="field">
          <label for="del-code">{{ 'auth.code' | t }}</label>
          <input id="del-code" class="otp" inputmode="numeric" maxlength="6" autocomplete="one-time-code" placeholder="••••••" formControlName="code">
        </div>
        <button type="submit" class="btn btn-danger btn-lg submit" [disabled]="form.invalid || busy()">
          {{ 'deletion.finalButton' | t }}
        </button>
        <div class="code-actions">
          <button type="button" class="btn-link" (click)="resend()" [disabled]="cooldown() > 0 || busy()">
            @if (cooldown() > 0) { {{ 'site.auth.resendIn' | t: { s: cooldown() } }} } @else { ↻ {{ 'site.auth.resend' | t }} }
          </button>
          <a routerLink="/app/security" class="btn-link">← {{ 'deletion.keep' | t }}</a>
        </div>
      </form>
      <p class="hint small">{{ 'deletion.codeHint' | t }}</p>
    </section>
  `,
  styles: `
    .del-card { max-width: 520px; margin: 0 auto; }
    .ico { width: 48px; height: 48px; border-radius: 14px; display: grid; place-items: center; margin-bottom: .8rem;
      color: var(--red-700, #dc3545); background: color-mix(in srgb, var(--red-700, #dc3545) 12%, transparent); }
    .submit { width: 100%; justify-content: center; }
    .otp { letter-spacing: .5em; font-size: 1.3rem; text-align: center; }
    .code-actions { display: flex; flex-wrap: wrap; justify-content: space-between; gap: .5rem 1.5rem; margin-top: .8rem; }
    .code-actions .btn-link:disabled { color: var(--ink-400); cursor: default; }
    .hint { margin-top: 1rem; }
  `
})
export class DeleteAccountPage {
  private http = inject(HttpClient);
  private router = inject(Router);
  private session = inject(SessionService);
  private i18n = inject(I18nService);
  readonly form = inject(FormBuilder).nonNullable.group({ code: ['', [Validators.required, Validators.pattern(/^\d{6}$/)]] });
  readonly sentTo = signal<string | null>((history.state as { sentTo?: string } | null)?.sentTo ?? null);
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);
  readonly info = signal<string | null>(null);
  readonly cooldown = signal(0);
  private timer?: ReturnType<typeof setInterval>;

  constructor() {
    inject(DestroyRef).onDestroy(() => clearInterval(this.timer));
    if (this.sentTo()) {
      this.startCooldown(); // code envoyé juste avant d'arriver ici
    }
  }

  confirm(): void {
    this.busy.set(true);
    this.error.set(null);
    this.info.set(null);
    this.http.post<{ scheduledAt: string; graceDays: number }>(`${environment.apiBase}/users/me/deletion/confirm`,
      { code: this.form.controls.code.value }).subscribe({
      next: r => {
        this.busy.set(false);
        clearInterval(this.timer);
        this.session.clear(); // toutes les sessions sont fermées côté serveur
        this.router.navigate(['/account-deleted'], { queryParams: { until: r.scheduledAt } });
      },
      error: e => { this.busy.set(false); this.error.set(errorMessage(e, this.i18n)); }
    });
  }

  /** Nouveau code : l'ancien est annulé côté serveur (5 envois par heure au maximum). */
  resend(): void {
    if (this.cooldown() > 0 || this.busy()) { return; }
    this.busy.set(true);
    this.error.set(null);
    this.info.set(null);
    this.http.post<{ sentTo: string }>(`${environment.apiBase}/users/me/deletion/code`, {}).subscribe({
      next: r => {
        this.busy.set(false);
        this.sentTo.set(r.sentTo);
        this.form.reset();
        this.info.set(this.i18n.t('site.auth.resentDevice'));
        this.startCooldown();
      },
      error: e => { this.busy.set(false); this.error.set(errorMessage(e, this.i18n)); }
    });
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
}

/** Page publique affichée après la confirmation : compte désactivé, récupérable jusqu'à la date indiquée. */
@Component({
  selector: 'kf-account-deleted',
  imports: [RouterLink, TranslatePipe, IconComponent],
  template: `
    <main class="container py-4 gone">
      <section class="card card-body">
        <span class="ico"><kf-icon name="clock" [size]="26" [stroke]="2" /></span>
        <h1>{{ 'deletion.doneTitle' | t }}</h1>
        <p>{{ 'deletion.doneText' | t: { date: until() } }}</p>
        <div class="note">
          <strong>{{ 'deletion.recoverTitle' | t }}</strong>
          <p>{{ 'deletion.recoverText' | t: { date: until() } }}</p>
        </div>
        <div class="kf-row">
          <a routerLink="/" class="btn btn-outline-primary">{{ 'deletion.home' | t }}</a>
          <a routerLink="/login" class="btn btn-primary">{{ 'deletion.recoverButton' | t }}</a>
        </div>
      </section>
    </main>
  `,
  styles: `
    .gone { max-width: 560px; margin: 3rem auto; padding: 0 1rem; }
    .ico { width: 52px; height: 52px; border-radius: 14px; display: grid; place-items: center; margin-bottom: .8rem;
      color: var(--amber-700); background: var(--amber-50); }
    h1 { font-size: 1.5rem; margin: 0 0 .6rem; }
    .note { margin: 1.2rem 0; }
    .note p { margin: .3rem 0 0; }
    .kf-row { display: flex; flex-wrap: wrap; gap: .6rem; }
  `
})
export class AccountDeletedPage {
  private i18n = inject(I18nService);
  private raw = inject(ActivatedRoute).snapshot.queryParamMap.get('until');

  until(): string {
    const d = this.raw ? new Date(this.raw) : null;
    if (!d || isNaN(d.getTime())) { return '—'; }
    return new Intl.DateTimeFormat(this.i18n.lang() === 'fr' ? 'fr-FR' : 'en-GB', { dateStyle: 'long' }).format(d);
  }
}
