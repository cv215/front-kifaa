import { Component, input, model } from '@angular/core';
import { IconComponent } from './icon';
import { TranslatePipe } from './pipes';

/**
 * Bouton « œil » Afficher / Masquer d'un champ secret (mot de passe, PIN), identique à celui de la page de connexion.
 * À placer dans un conteneur `.input-icon`, à côté du champ dont le type suit `shown` (text / password).
 */
@Component({
  selector: 'kf-reveal-toggle',
  imports: [IconComponent, TranslatePipe],
  template: `
    <button type="button" class="reveal" (click)="shown.set(!shown())" [attr.aria-pressed]="shown()" [attr.aria-controls]="controls() || null"
            [attr.aria-label]="(shown() ? hideKey() : showKey()) | t" [attr.title]="(shown() ? hideKey() : showKey()) | t">
      <kf-icon [name]="shown() ? 'eyeOff' : 'eye'" [size]="18" />
    </button>
  `,
  styles: `:host { display: contents; }`
})
export class RevealToggleComponent {
  readonly shown = model(false);
  /** id du champ contrôlé (accessibilité). */
  readonly controls = input<string>('');
  readonly showKey = input('site.auth.showPw');
  readonly hideKey = input('site.auth.hidePw');
}
