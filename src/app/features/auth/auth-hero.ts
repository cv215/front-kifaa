import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { Logo } from '../../shared/logo';
import { RouterLink } from '@angular/router';
import { IconComponent } from '../../shared/icon';
import { TranslatePipe } from '../../shared/pipes';

/**
 * Bandeau violet en tête des cartes Connexion, Inscription et Mot de passe oublié (maquettes KIFAA) :
 * logo, lien vers l'autre page, titre (une partie peut être mise en valeur), texte, illustration, vague.
 * Variante « center » : illustration centrée sans texte (le titre est alors dans la carte).
 */
@Component({
  selector: 'kf-auth-hero',
  imports: [RouterLink, IconComponent, TranslatePipe, Logo],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="hero" [class.center]="variant() === 'center'">
      <div class="top">
        <a routerLink="/" class="logo"><kf-logo [size]="40" /><span>KIFAA</span></a>
        @if (linkTo()) {
          <p class="switch">
            @if (linkLead()) { <span class="lead-txt">{{ linkLead() | t }}</span> }
            <a [routerLink]="linkTo()" [class.pill]="variant() !== 'center'">
              @if (variant() === 'center') { <kf-icon name="arrowLeft" [size]="16" [stroke]="2.2" /> }{{ linkLabel() | t }}</a>
          </p>
        }
      </div>
      @if (variant() === 'center') {
        <img class="art" [src]="photo()" alt="" width="295" height="197">
      } @else {
        <div class="body">
          <div class="text">
            <h1>{{ titleKey() | t }}@if (highlightKey()) { <br><em>{{ highlightKey() | t }}</em> }</h1>
            @if (leadKey()) { <p>{{ leadKey() | t }}</p> }
          </div>
          <img class="photo" [src]="photo()" alt="" width="262" height="250">
        </div>
      }
      <svg class="wave" viewBox="0 0 600 60" preserveAspectRatio="none" aria-hidden="true">
        <path d="M0 40 C 150 70, 330 0, 600 22 L600 60 L0 60 Z" />
      </svg>
    </header>
  `,
  styles: `
    :host { display: block; }
    .hero { position: relative; overflow: hidden; color: #fff; padding: 1.3rem clamp(1.2rem, 4vw, 2rem) 0;
      background: radial-gradient(70% 90% at 85% 30%, rgba(125, 147, 189, .55), transparent 70%),
                  linear-gradient(135deg, #0b1f42 0%, #102a56 55%, #102a56 100%); }
    .top { display: flex; align-items: center; justify-content: space-between; gap: 1rem; flex-wrap: wrap; position: relative; z-index: 2; }
    .logo { display: inline-flex; align-items: center; gap: .5rem; color: #fff; text-decoration: none;
      font-family: var(--font-display); font-weight: 800; font-size: 1.45rem; letter-spacing: .01em; }
    .switch { margin: 0; display: flex; align-items: center; gap: .55rem; font-size: .85rem; font-weight: 600; }
    .lead-txt { color: #e2e8f3; }
    .switch a { color: #fff; text-decoration: none; display: inline-flex; align-items: center; gap: .35rem; }
    .switch a.pill { background: #fff; color: #102a56; padding: .35rem .8rem; border-radius: 8px; font-weight: 700; }
    .switch a:hover { text-decoration: underline; }
    .switch a.pill:hover { text-decoration: none; background: #e2e8f3; }
    .switch a:focus-visible, .logo:focus-visible { outline: 2px solid #fff; outline-offset: 3px; border-radius: 6px; }
    .body { display: grid; grid-template-columns: minmax(0, 1.15fr) minmax(0, .85fr); align-items: end; gap: .5rem; position: relative; z-index: 1; }
    .text { padding: 1.4rem 0 3.2rem; }
    h1 { color: #fff; font-family: var(--font-display); font-weight: 800; font-size: clamp(1.6rem, 4.4vw, 2.05rem); line-height: 1.15;
      letter-spacing: -.01em; margin: 0 0 .7rem; }
    h1 em { font-style: normal; color: #e2e8f3; }
    .text p { margin: 0; color: #e2e8f3; font-size: .92rem; line-height: 1.5; max-width: 30ch; }
    .photo { display: block; width: 100%; max-width: 262px; height: auto; justify-self: end; align-self: end;
      -webkit-mask-image: linear-gradient(90deg, transparent 0, #000 18%); mask-image: linear-gradient(90deg, transparent 0, #000 18%); }
    .center { text-align: center; background: linear-gradient(180deg, #0b1f42 0%, #102a56 45%, #f8f9fa 100%); }
    .art { display: block; margin: .6rem auto 1.6rem; width: min(280px, 80%); height: auto; position: relative; z-index: 1;
      -webkit-mask-image: radial-gradient(closest-side, #000 72%, transparent 100%); mask-image: radial-gradient(closest-side, #000 72%, transparent 100%); }
    .wave { position: absolute; left: 0; right: 0; bottom: -1px; width: 100%; height: 46px; z-index: 1; }
    .wave path { fill: var(--surface); }
    @media (max-width: 520px) {
      .body { grid-template-columns: minmax(0, 1fr); }
      .photo { max-width: 200px; justify-self: center; margin-top: -.5rem; }
      .text { padding-bottom: .4rem; }
      .lead-txt { display: none; }
    }
  `
})
export class AuthHero {
  readonly titleKey = input('');
  readonly highlightKey = input('');
  readonly leadKey = input('');
  readonly photo = input.required<string>();
  readonly linkLead = input('');
  readonly linkLabel = input('');
  readonly linkTo = input('');
  readonly variant = input<'photo' | 'center'>('photo');
}
