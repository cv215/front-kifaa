import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { IconComponent } from './icon';

/**
 * En-tête des pages vitrines (maquette KIFAA) : fond lavande uni, pastille, titre avec partie violette, texte,
 * illustration à droite (projetée via [visual]). Aucune animation.
 */
@Component({
  selector: 'kf-mock-head',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent],
  template: `
    <section class="mh" [class.dark-right]="darkRight()">
      <div class="inner">
        <div class="txt">
          <span class="pill"><kf-icon [name]="icon()" [size]="15" [stroke]="2.4" />{{ pill() }}</span>
          <h1>{{ titleA() }}@if (titleB()) {<br>}{{ pre() }}<em>{{ titleB() }}</em></h1>
          <p>{{ lead() }}</p>
        </div>
        <div class="vis"><ng-content select="[visual]" /></div>
      </div>
    </section>
  `,
  styles: `
    :host { display: block; }
    .mh { position: relative; overflow: hidden; background: linear-gradient(100deg, #f8f9fa 0%, #f8f9fa 45%, #ffffff 100%); }
    .mh.dark-right::after { content: ""; position: absolute; right: 0; top: 0; bottom: 0; width: 58%; pointer-events: none;
      background: radial-gradient(closest-side at 55% 52%, #102a56 0%, #102a56 48%, rgba(16, 42, 86, .55) 72%, rgba(16, 42, 86, 0) 100%); }
    .inner { position: relative; z-index: 1; max-width: 1320px; margin: 0 auto; padding: clamp(1.6rem, 3vw, 2.4rem) clamp(1.25rem, 4vw, 3.5rem) 0;
      display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 2rem; align-items: end; min-height: 300px; }
    .txt { align-self: center; padding-bottom: 1.6rem; }
    .pill { display: inline-flex; align-items: center; gap: .45rem; padding: .35rem .85rem; border-radius: 999px; font-size: .9rem; font-weight: 600;
      color: #102a56; background: #e2e8f3; }
    h1 { margin: 1rem 0 .9rem; font-family: var(--font-display); font-size: clamp(2rem, 3.6vw, 3rem); line-height: 1.1; font-weight: 900;
      letter-spacing: -.02em; color: #212529; white-space: pre-line; }
    h1 em { font-style: normal; color: var(--bs-primary); }
    p { margin: 0; max-width: 34em; font-size: clamp(1rem, 1.2vw, 1.12rem); line-height: 1.5; color: #212529; }
    .vis { display: flex; justify-content: center; align-items: flex-end; }
    @media (max-width: 860px) {
      .inner { grid-template-columns: minmax(0, 1fr); gap: 0; }
      .txt { padding-bottom: 1rem; }
      .mh.dark-right::after { width: 100%; top: 32%; }
    }
  `
})
export class MockHead {
  readonly pill = input.required<string>();
  readonly icon = input('shield');
  readonly titleA = input.required<string>();
  readonly titleB = input('');
  /** Texte noir placé avant la partie violette, sur la même ligne. */
  readonly pre = input('');
  readonly lead = input.required<string>();
  readonly darkRight = input(false);
}
