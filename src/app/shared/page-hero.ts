import { ChangeDetectionStrategy, Component, ElementRef, inject, input, signal } from '@angular/core';
import { touchParallax } from './touch-motion';

/**
 * En-tête illustré des pages vitrines (Fonctionnement, Sécurité, Tarifs, FAQ).
 * Texte à gauche (projeté), photo à droite avec anneau décoratif et carte flottante (projetée via [float]).
 * Fond « mesh » (variables --home-hero-*), halos animés, parallaxe douce à la souris,
 * et sur téléphone / tablette : gyroscope, défilement et toucher.
 */
@Component({
  selector: 'kf-page-hero',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="ph" (pointermove)="tilt($event)" (pointerleave)="leave($event)"
             [style.--mx]="mx()" [style.--my]="my()">
      <span class="aurora a1" aria-hidden="true"></span>
      <span class="aurora a2" aria-hidden="true"></span>
      <div class="container ph-grid">
        <div class="ph-text"><ng-content /></div>
        <div class="ph-visual">
          <span class="ring" aria-hidden="true"></span>
          <span class="dots" aria-hidden="true"></span>
          <div class="frame"><img [src]="photo()" alt="" width="760" height="880" fetchpriority="high"></div>
          <div class="float"><ng-content select="[float]" /></div>
        </div>
      </div>
    </section>
  `,
  styles: `
    :host { display: block; }
    .ph { position: relative; overflow: hidden; padding: clamp(2.4rem, 5vw, 4rem) 0 clamp(2.8rem, 5vw, 4.4rem); background: var(--home-hero-bg); }
    .ph::before { content: ""; position: absolute; inset: 0; pointer-events: none; background-image: var(--home-hero-pattern);
      background-size: var(--home-hero-pattern-size); mask-image: var(--home-hero-pattern-mask); opacity: .9; }
    .ph > .container { position: relative; min-height: 0; padding-top: 0; padding-bottom: 0; }
    .ph-grid { display: grid; grid-template-columns: minmax(0, 1.15fr) minmax(0, .85fr); gap: clamp(2rem, 5vw, 5rem); align-items: center; }

    /* Texte projeté : entrée en cascade */
    .ph-text ::ng-deep > * { animation: ph-rise .9s var(--ease-out) both; }
    .ph-text ::ng-deep > :nth-child(1) { animation-delay: .05s; }
    .ph-text ::ng-deep > :nth-child(2) { animation-delay: .15s; }
    .ph-text ::ng-deep > :nth-child(3) { animation-delay: .27s; }
    .ph-text ::ng-deep > :nth-child(n+4) { animation-delay: .4s; }
    .ph-text ::ng-deep h1 { font-size: clamp(2.2rem, 4.2vw, 3.5rem); line-height: 1.06; letter-spacing: -.02em; margin: 1.1rem 0 1rem; }
    .ph-text ::ng-deep h1 em { font-style: normal; color: var(--brand); }
    .ph-text ::ng-deep .intro { font-size: 1.08rem; line-height: 1.65; color: var(--ink-600); max-width: 54ch; margin: 0; }

    /* Visuel */
    .ph-visual { position: relative; justify-self: center; width: min(100%, 430px); }
    .frame { position: relative; border-radius: 28px; overflow: hidden; aspect-ratio: 760 / 880;
      box-shadow: 0 40px 80px -40px rgba(16, 45, 54, .55); animation: ph-unveil 1.3s var(--ease-out) .15s both;
      translate: calc(var(--mx, 0) * -10px) calc(var(--my, 0) * -10px); transition: translate .8s var(--ease-out); }
    .frame::after { content: ""; position: absolute; inset: 0; border-radius: inherit; box-shadow: inset 0 0 0 1px rgba(255, 255, 255, .25);
      background: linear-gradient(180deg, transparent 60%, rgba(16, 45, 54, .35)); pointer-events: none; }
    .frame img { display: block; width: 100%; height: 100%; object-fit: cover; animation: ph-zoom 20s ease-in-out .15s infinite alternate; }
    .ring { position: absolute; inset: -9%; border-radius: 50%; border: 1.5px dashed color-mix(in srgb, var(--brand) 40%, transparent);
      animation: ph-spin 50s linear infinite; pointer-events: none; }
    .ring::after { content: ""; position: absolute; top: 12%; left: 8%; width: 14px; height: 14px; border-radius: 50%; background: var(--brand);
      box-shadow: 0 0 0 6px color-mix(in srgb, var(--brand) 20%, transparent); }
    .dots { position: absolute; right: -2.2rem; top: -1.6rem; width: 120px; height: 120px; pointer-events: none; opacity: .7;
      background-image: radial-gradient(color-mix(in srgb, var(--brand) 55%, transparent) 2px, transparent 2px); background-size: 16px 16px;
      translate: calc(var(--mx, 0) * 14px) calc(var(--my, 0) * 14px); transition: translate .8s var(--ease-out); }
    .float { position: absolute; left: -2.4rem; bottom: 2rem; z-index: 2;
      animation: ph-pop .8s cubic-bezier(.34, 1.56, .64, 1) .9s both, ph-bob 6s ease-in-out 1.7s infinite;
      translate: calc(var(--mx, 0) * 20px) calc(var(--my, 0) * 20px); transition: translate .8s var(--ease-out); }
    .float:empty { display: none; }

    .aurora { position: absolute; border-radius: 50%; filter: blur(80px); pointer-events: none; opacity: .5; }
    .a1 { width: 520px; height: 520px; right: -140px; top: -160px; background: color-mix(in srgb, var(--brand) 36%, transparent); animation: ph-drift1 18s ease-in-out infinite alternate; }
    .a2 { width: 420px; height: 420px; left: 20%; bottom: -260px; background: color-mix(in srgb, #6C93E6 24%, transparent); animation: ph-drift2 22s ease-in-out infinite alternate; }

    @keyframes ph-rise { from { opacity: 0; transform: translateY(24px); filter: blur(8px); } }
    @keyframes ph-unveil { from { clip-path: inset(100% 0 0 0 round 28px); } to { clip-path: inset(0 0 0 0 round 28px); } }
    @keyframes ph-zoom { from { transform: scale(1.16); } 25% { transform: scale(1.03); } to { transform: scale(1.1) translate(-1.5%, -1%); } }
    @keyframes ph-spin { to { transform: rotate(1turn); } }
    @keyframes ph-pop { from { opacity: 0; transform: scale(.6) translateY(24px); } }
    @keyframes ph-bob { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-9px); } }
    @keyframes ph-drift1 { to { transform: translate(-150px, 100px) scale(1.18); } }
    @keyframes ph-drift2 { to { transform: translate(170px, -90px) scale(.88); } }

    @media (max-width: 900px) {
      .ph-grid { grid-template-columns: minmax(0, 1fr); }
      .ph-visual { width: min(100%, 380px); margin-top: 1rem; }
      .float { left: -.6rem; bottom: 1.2rem; }
      .dots { right: -1rem; }
    }
    @media (prefers-reduced-motion: reduce) {
      .ph-text ::ng-deep > *, .frame, .frame img, .ring, .float, .aurora { animation: none !important; }
      .frame, .dots, .float { translate: none !important; }
    }
  `
})
export class PageHero {
  readonly photo = input.required<string>();
  readonly mx = signal(0);
  readonly my = signal(0);

  constructor() {
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    touchParallax(() => host.querySelector<HTMLElement>('.ph'), (x, y) => { this.mx.set(x); this.my.set(y); });
  }

  /** Sur écran tactile, lever le doigt ne remet pas à zéro : touchParallax gère le retour. */
  leave(e: PointerEvent): void {
    if (e.pointerType === 'mouse') { this.mx.set(0); this.my.set(0); }
  }

  tilt(e: PointerEvent): void {
    if (e.pointerType !== 'mouse' || window.innerWidth < 900) { return; }
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    this.mx.set(+(((e.clientX - r.left) / r.width - .5) * 2).toFixed(3));
    this.my.set(+(((e.clientY - r.top) / r.height - .5) * 2).toFixed(3));
  }
}
