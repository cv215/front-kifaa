import { ChangeDetectionStrategy, Component, inject, input, output } from '@angular/core';
import { TranslatePipe } from './pipes';
import { IconComponent } from './icon';
import { BackNavService } from '../core/back-nav.service';

/**
 * Bouton « Retour ».
 * - Sans gestionnaire `(back)` : revient à la page précédente de l'application, sinon à `fallback`.
 * - Avec `[custom]="true"` et `(back)` : retour à l'étape précédente d'une même page (ex. choix du profil).
 */
@Component({
  selector: 'kf-back',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TranslatePipe, IconComponent],
  template: `
    <button type="button" class="back" (click)="go()" [disabled]="disabled()" [attr.aria-label]="(aria() || label()) | t">
      <span class="ico"><kf-icon name="arrowLeft" [size]="16" [stroke]="2.2" /></span>
      <span class="txt">{{ label() | t }}</span>
    </button>
  `,
  styles: [`
    :host { display: inline-flex; }
    .back { display: inline-flex; align-items: center; gap: .5rem; padding: .3rem .85rem .3rem .3rem; border-radius: 999px;
      border: 1px solid var(--line); background: var(--surface); color: var(--ink-700, var(--ink-900)); font: inherit;
      font-size: .84rem; font-weight: 600; cursor: pointer; transition: border-color .15s, color .15s, box-shadow .15s, transform .15s; }
    .ico { width: 26px; height: 26px; border-radius: 50%; display: grid; place-items: center; background: var(--brand-50); color: var(--brand);
      transition: background .15s, color .15s, transform .2s; }
    .back:hover:not(:disabled) { border-color: color-mix(in srgb, var(--brand) 45%, var(--line)); color: var(--brand);
      box-shadow: 0 6px 16px -10px color-mix(in srgb, var(--brand) 70%, transparent); }
    .back:hover:not(:disabled) .ico { background: var(--brand); color: #fff; transform: translateX(-2px); }
    .back:focus-visible { outline: 3px solid color-mix(in srgb, var(--brand) 40%, transparent); outline-offset: 2px; }
    .back:disabled { opacity: .55; cursor: default; }
    @media (prefers-reduced-motion: reduce) { .ico, .back { transition: none; } }
  `]
})
export class BackButtonComponent {
  private readonly nav = inject(BackNavService);
  /** Page parente utilisée quand il n'y a pas de page précédente dans l'application. */
  readonly fallback = input('/app');
  readonly label = input('common.back');
  readonly aria = input('');
  readonly disabled = input(false);
  /** true : le parent gère le retour via (back) (étape précédente dans la même page). */
  readonly custom = input(false);
  readonly back = output<void>();

  go(): void {
    if (this.custom()) { this.back.emit(); } else { this.nav.back(this.fallback()); }
  }
}
