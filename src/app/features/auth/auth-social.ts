import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { TranslatePipe } from '../../shared/pipes';

/**
 * Boutons Google / Facebook / Apple de la maquette. La connexion par ces services n'est pas encore branchée :
 * les boutons sont désactivés et l'annoncent clairement (« Bientôt disponible »).
 */
@Component({
  selector: 'kf-auth-social',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TranslatePipe],
  template: `
    <p class="or"><span>{{ labelKey() | t }}</span></p>
    <div class="kf-row" [attr.title]="'site.auth.soon' | t">
      <button type="button" disabled [attr.aria-label]="'Google — ' + ('site.auth.soon' | t)">
        <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path fill="#dc3545" d="M12 10.2v3.9h5.5c-.24 1.4-1.7 4.1-5.5 4.1-3.3 0-6-2.7-6-6.1s2.7-6.1 6-6.1c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.5 14.6 2.5 12 2.5 6.8 2.5 2.6 6.7 2.6 12s4.2 9.5 9.4 9.5c5.4 0 9-3.8 9-9.2 0-.6-.1-1.1-.2-1.6H12z"/><path fill="#102a56" d="M21 12.3c0-.6-.1-1.1-.2-1.6H12v3.9h5.5c-.3 1.3-1.1 2.4-2.3 3.1l3.6 2.8c2.1-1.9 3.2-4.8 3.2-8.2z" opacity=".95"/><path fill="#d4af37" d="M6.4 14.3c-.2-.7-.4-1.5-.4-2.3s.1-1.6.4-2.3L2.7 6.9C1.9 8.4 1.5 10.2 1.5 12s.4 3.6 1.2 5.1l3.7-2.8z"/><path fill="#198754" d="M12 21.5c2.6 0 4.8-.9 6.4-2.3l-3.6-2.8c-.8.6-1.9 1-2.8 1-2.4 0-4.4-1.6-5.2-3.8l-3.7 2.8c1.6 3.1 4.9 5.1 8.9 5.1z"/></svg>
        Google
      </button>
      <button type="button" disabled [attr.aria-label]="'Facebook — ' + ('site.auth.soon' | t)">
        <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="#102a56"/><path fill="#fff" d="M13.3 20.9v-6.6h2.2l.35-2.6H13.3v-1.6c0-.75.2-1.26 1.3-1.26h1.35V6.5c-.24-.03-1.04-.1-1.97-.1-1.95 0-3.28 1.19-3.28 3.37v1.9H8.5v2.6h2.2v6.6z"/></svg>
        Facebook
      </button>
      <button type="button" disabled [attr.aria-label]="'Apple — ' + ('site.auth.soon' | t)">
        <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path fill="#212529" d="M16.4 12.7c0-2.5 2-3.7 2.1-3.7-1.2-1.7-3-1.9-3.6-2-1.5-.2-3 .9-3.8.9-.8 0-2-.9-3.3-.9-1.7 0-3.3 1-4.2 2.6-1.8 3.1-.5 7.7 1.3 10.2.9 1.2 1.9 2.6 3.2 2.6 1.3-.1 1.8-.8 3.3-.8s2 .8 3.3.8c1.4 0 2.2-1.2 3.1-2.5 1-1.4 1.4-2.8 1.4-2.9 0 0-2.8-1.1-2.8-4.3zM14 5.2c.7-.8 1.2-2 1-3.2-1 0-2.2.7-3 1.5-.6.7-1.2 1.9-1 3.1 1.1.1 2.3-.6 3-1.4z"/></svg>
        Apple
      </button>
    </div>
    <p class="soon">{{ 'site.auth.soon' | t }}</p>
  `,
  styles: `
    :host { display: block; }
    .or { display: flex; align-items: center; gap: 1rem; margin: 1.5rem 0 1rem; font-size: .95rem; color: #212529; }
    .or::before, .or::after { content: ""; flex: 1; height: 1px; background: #e9ecef; }
    .kf-row { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: .8rem; }
    button { display: inline-flex; align-items: center; justify-content: center; gap: .6rem; height: 52px; padding: 0 .6rem;
      font: inherit; font-size: 1rem; font-weight: 600; color: #212529; background: #fff; border: 1px solid #e9ecef; border-radius: 10px;
      box-shadow: 0 2px 6px -3px rgba(33, 37, 41, .18); cursor: not-allowed; opacity: .85; }
    .soon { margin: .5rem 0 0; text-align: center; font-size: .78rem; color: #343a40; }
    @media (max-width: 420px) { button { font-size: .88rem; gap: .4rem; } }
  `
})
export class AuthSocial {
  readonly labelKey = input('site.auth.orLogin');
}
