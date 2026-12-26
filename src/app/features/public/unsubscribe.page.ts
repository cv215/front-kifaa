import { Component, inject, input, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { RouterLink } from '@angular/router';
import { environment } from '../../../environments/environment';
import { TranslatePipe } from '../../shared/pipes';
import { IconComponent } from '../../shared/icon';

/** Lien « Se désinscrire » des e-mails KIFAA : confirmation en un clic, puis plus aucune relance. */
@Component({
  selector: 'kf-unsubscribe',
  imports: [RouterLink, TranslatePipe, IconComponent],
  template: `
    <section class="box">
      @switch (state()) {
        @case ('done') {
          <span class="ico ok"><kf-icon name="check" [size]="26" /></span>
          <h1>{{ 'unsub.doneTitle' | t }}</h1><p>{{ 'unsub.doneText' | t }}</p>
          <a routerLink="/" class="btn btn-outline-primary">{{ 'site.backHome' | t }}</a>
        }
        @case ('invalid') {
          <span class="ico bad"><kf-icon name="alert" [size]="26" /></span>
          <h1>{{ 'unsub.invalidTitle' | t }}</h1><p>{{ 'unsub.invalidText' | t }}</p>
          <a routerLink="/contact" class="btn btn-outline-primary">{{ 'nav.contact' | t }}</a>
        }
        @default {
          <span class="ico"><kf-icon name="bell" [size]="26" /></span>
          <h1>{{ 'unsub.title' | t }}</h1><p>{{ 'unsub.text' | t }}</p>
          <button class="btn btn-primary" (click)="confirm()" [disabled]="state() === 'busy' || !t()">{{ 'unsub.confirm' | t }}</button>
        }
      }
    </section>
  `,
  styles: `
    .box { max-width: 520px; margin: 4rem auto; text-align: center; padding: 2rem; border: 1px solid var(--line); border-radius: 20px; background: var(--surface); }
    h1 { font-size: 1.4rem; margin: 1rem 0 .4rem; }
    p { color: var(--ink-500); margin: 0 0 1.3rem; }
    .ico { width: 58px; height: 58px; border-radius: 50%; display: inline-grid; place-items: center; background: var(--bg); color: var(--brand); }
    .ok { background: #198754; color: #fff; }
    .bad { background: #f8d7da; color: #dc3545; }
  `
})
export class UnsubscribePage {
  private readonly http = inject(HttpClient);
  /** Jeton du lien (?t=…). */
  readonly t = input<string>();
  readonly state = signal<'ask' | 'busy' | 'done' | 'invalid'>('ask');

  confirm(): void {
    const token = this.t();
    if (!token) { this.state.set('invalid'); return; }
    this.state.set('busy');
    this.http.post<{ done: boolean }>(`${environment.apiBase}/public/leads/unsubscribe`, { token }).subscribe({
      next: r => this.state.set(r.done ? 'done' : 'invalid'),
      error: () => this.state.set('invalid')
    });
  }
}

/**
 * Lien « Confirmer mon adresse » de l'e-mail de double opt-in envoyé aux prospects.
 * Confirmation par un clic sur le bouton (et non à l'ouverture de la page) : les antivirus de messagerie qui
 * pré-ouvrent les liens ne peuvent pas confirmer à la place de la personne.
 */
@Component({
  selector: 'kf-confirm-email',
  imports: [RouterLink, TranslatePipe, IconComponent],
  template: `
    <section class="box">
      @switch (state()) {
        @case ('done') {
          <span class="ico ok"><kf-icon name="check" [size]="26" /></span>
          <h1>{{ 'optin.doneTitle' | t }}</h1><p>{{ 'optin.doneText' | t }}</p>
          <a routerLink="/register" class="btn btn-primary">{{ 'optin.register' | t }}</a>
        }
        @case ('invalid') {
          <span class="ico bad"><kf-icon name="alert" [size]="26" /></span>
          <h1>{{ 'optin.invalidTitle' | t }}</h1><p>{{ 'optin.invalidText' | t }}</p>
          <a routerLink="/" class="btn btn-outline-primary">{{ 'site.backHome' | t }}</a>
        }
        @default {
          <span class="ico"><kf-icon name="send" [size]="26" /></span>
          <h1>{{ 'optin.title' | t }}</h1><p>{{ 'optin.text' | t }}</p>
          <button class="btn btn-primary" (click)="confirm()" [disabled]="state() === 'busy' || !t()">{{ 'optin.confirm' | t }}</button>
          <p class="small">{{ 'optin.notMe' | t }}</p>
        }
      }
    </section>
  `,
  styles: `
    .box { max-width: 520px; margin: 4rem auto; text-align: center; padding: 2rem; border: 1px solid var(--line); border-radius: 20px; background: var(--surface); }
    h1 { font-size: 1.4rem; margin: 1rem 0 .4rem; }
    p { color: var(--ink-500); margin: 0 0 1.3rem; }
    .small { font-size: .8rem; margin: 1.2rem 0 0; }
    .ico { width: 58px; height: 58px; border-radius: 50%; display: inline-grid; place-items: center; background: var(--bg); color: var(--brand); }
    .ok { background: #198754; color: #fff; }
    .bad { background: #f8d7da; color: #dc3545; }
  `
})
export class ConfirmEmailPage {
  private readonly http = inject(HttpClient);
  /** Jeton du lien (?t=…). */
  readonly t = input<string>();
  readonly state = signal<'ask' | 'busy' | 'done' | 'invalid'>('ask');

  confirm(): void {
    const token = this.t();
    if (!token) { this.state.set('invalid'); return; }
    this.state.set('busy');
    this.http.post<{ done: boolean }>(`${environment.apiBase}/public/leads/confirm`, { token }).subscribe({
      next: r => this.state.set(r.done ? 'done' : 'invalid'),
      error: () => this.state.set('invalid')
    });
  }
}
