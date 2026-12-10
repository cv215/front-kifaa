import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ThemeService } from '../core/theme.service';
import { IconComponent } from './icon';
import { TranslatePipe } from './pipes';

/** Bouton de bascule mode clair ↔ mode sombre (en-têtes public, authentification et espace utilisateur). */
@Component({
  selector: 'kf-theme-toggle',
  imports: [IconComponent, TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let dark = theme.theme() === 'dark';
    <button type="button" class="theme-btn" (click)="theme.toggle()" [attr.aria-pressed]="dark"
            [attr.aria-label]="(dark ? 'theme.toLight' : 'theme.toDark') | t" [attr.title]="(dark ? 'theme.toLight' : 'theme.toDark') | t">
      <kf-icon [name]="dark ? 'sun' : 'moon'" [size]="18" />
    </button>
  `,
  styles: `
    :host { display: inline-flex; }
    .theme-btn { width: 36px; height: 36px; display: grid; place-items: center; border-radius: 8px; cursor: pointer;
      background: var(--surface); border: 1px solid var(--line); color: var(--ink-800); }
    .theme-btn:hover { color: var(--brand); border-color: var(--brand); }
    .theme-btn:focus-visible { outline: 2px solid var(--brand); outline-offset: 2px; }
  `
})
export class ThemeToggle {
  readonly theme = inject(ThemeService);
}
