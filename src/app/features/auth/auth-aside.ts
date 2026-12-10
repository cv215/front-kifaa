import { ChangeDetectionStrategy, Component, ElementRef, inject, input, signal } from '@angular/core';
import { touchParallax } from '../../shared/touch-motion';
import { IconComponent } from '../../shared/icon';
import { TranslatePipe } from '../../shared/pipes';

/**
 * Panneau sombre commun aux pages Connexion et Inscription (maquettes Figma « Connexion » / « Inscription ») :
 * accroche, slogan, trois engagements numérotés, carte d'exemple de suivi, mention légale.
 */
@Component({
  selector: 'kf-auth-aside',
  imports: [IconComponent, TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <aside class="aside" (pointermove)="spot($event)" (pointerleave)="$event.pointerType === 'mouse' && lit.set(false)" [class.lit]="lit()"
           [style.--px.px]="px()" [style.--py.px]="py()">
      <span class="glow" aria-hidden="true"></span>
      <span class="spotlight" aria-hidden="true"></span>
      <figure class="photo">
        <img [src]="photo()" alt="" width="820" height="560">
      </figure>
      <p class="kicker">{{ 'site.auth.kicker1' | t }}<br>{{ 'site.auth.kicker2' | t }}</p>
      <h2>{{ titleKey() | t }}</h2>
      <p class="slogan">{{ 'common.slogan' | t }}</p>

      <ol class="points">
        <li><span>01</span>{{ 'site.auth.point1' | t }}</li>
        <li><span>02</span>{{ 'site.auth.point2' | t }}</li>
        <li><span>03</span>{{ 'site.auth.point3' | t }}</li>
      </ol>

      <p class="legal"><kf-icon name="lock" [size]="14" />{{ 'common.notABank' | t }}</p>
    </aside>
  `,
  styles: `
    :host { display: block; }
    .aside {
      position: relative; overflow: hidden; height: 100%; border-radius: 16px; color: #fff;
      padding: clamp(1.6rem, 3vw, 2.4rem) clamp(1.4rem, 2.6vw, 2.4rem);
      display: flex; flex-direction: column;
      background:
        radial-gradient(90% 60% at 100% 100%, rgba(42, 174, 140, .32), transparent 70%),
        radial-gradient(60% 40% at 0% 0%, rgba(42, 174, 140, .12), transparent 70%),
        var(--deep);
    }
    /* Trame discrète en arrière-plan */
    .aside::before {
      content: ""; position: absolute; inset: 0; pointer-events: none; opacity: .5;
      background-image: linear-gradient(rgba(255, 255, 255, .035) 1px, transparent 1px), linear-gradient(90deg, rgba(255, 255, 255, .035) 1px, transparent 1px);
      background-size: 32px 32px;
      mask-image: linear-gradient(180deg, transparent, #000 60%);
    }
    .aside > * { position: relative; }
    .photo { position: relative; margin: calc(-1 * clamp(1.6rem, 3vw, 2.4rem)) calc(-1 * clamp(1.4rem, 2.6vw, 2.4rem)) 1.6rem; }
    .photo img { display: block; width: 100%; height: auto; aspect-ratio: 820 / 500; object-fit: cover; object-position: 50% 30%; }
    .photo::after { content: ""; position: absolute; inset: 0; background: linear-gradient(180deg, transparent 45%, var(--deep) 100%); }
    .kicker { margin: 0; font-size: .7rem; font-weight: 600; letter-spacing: .04em; text-transform: uppercase; color: #8FD9C2; line-height: 1.5; }
    h2 { font-family: var(--font-display); font-weight: 800; font-size: clamp(2rem, 3.2vw, 2.7rem); line-height: 1.1; letter-spacing: -.02em;
      color: #fff; margin: 1.6rem 0 1.2rem; }
    .slogan { margin: 0 0 1.8rem; font-size: 1.05rem; line-height: 1.55; color: var(--on-dark); }
    .points { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 1.1rem; }
    .points li { display: flex; gap: .8rem; font-size: .92rem; line-height: 1.5; color: #E4F0EC; }
    .points span { color: #8FD9C2; font-size: .75rem; font-weight: 700; padding-top: .15rem; font-variant-numeric: tabular-nums; }
    .legal { margin: auto 0 0; padding-top: 2rem; display: flex; gap: .5rem; align-items: flex-start; font-size: .74rem; line-height: 1.55; color: var(--on-dark); }
    .legal kf-icon { flex: none; margin-top: .1rem; }
    /* ===== Animations ===== */
    @keyframes in-panel { from { opacity: 0; transform: translateX(-36px); } to { opacity: 1; transform: none; } }
    @keyframes unveil { from { clip-path: inset(0 0 100% 0); } to { clip-path: inset(0); } }
    @keyframes kenburns { from { transform: scale(1.18); } 30% { transform: scale(1.04); } to { transform: scale(1.12) translate(-2%, -1%); } }
    @keyframes rise { from { opacity: 0; transform: translateY(18px); filter: blur(6px); } to { opacity: 1; transform: none; filter: none; } }
    @keyframes pop { 0% { transform: scale(0); } 70% { transform: scale(1.3); } 100% { transform: scale(1); } }
    @keyframes drift { to { transform: translate(-90px, -70px) scale(1.25); } }
    @keyframes pan { to { background-position: 32px 32px; } }
    @keyframes underline { to { transform: scaleX(1); } }
    .aside { animation: in-panel .9s var(--ease-out) both; }
    .aside::before { animation: pan 8s linear infinite; }
    .photo { overflow: hidden; animation: unveil 1.2s var(--ease-out) .25s both; }
    .photo img { animation: kenburns 22s ease-in-out .25s infinite alternate; }
    .kicker, h2, .slogan, .points li, .legal { animation: rise .8s var(--ease-out) both; }
    .kicker { animation-delay: .55s; position: relative; padding-bottom: .55rem; }
    h2 { animation-delay: .65s; }
    .slogan { animation-delay: .78s; }
    .points li:nth-child(1) { animation-delay: .9s; }
    .points li:nth-child(2) { animation-delay: 1.02s; }
    .points li:nth-child(3) { animation-delay: 1.14s; }
    .points span { display: inline-block; animation: pop .5s cubic-bezier(.34, 1.56, .64, 1) both; }
    .points li:nth-child(1) span { animation-delay: 1.05s; }
    .points li:nth-child(2) span { animation-delay: 1.17s; }
    .points li:nth-child(3) span { animation-delay: 1.29s; }
    .legal { animation-delay: 1.3s; }
    .kicker::after { content: ""; position: absolute; left: 0; bottom: 0; width: 42px; height: 2px; border-radius: 2px; background: #8FD9C2;
      transform: scaleX(0); transform-origin: left; animation: underline .8s var(--ease-out) 1s forwards; }
    .aside > .glow { position: absolute; width: 360px; height: 360px; right: -140px; bottom: -120px; border-radius: 50%; pointer-events: none;
      background: radial-gradient(circle, rgba(42, 174, 140, .45), transparent 65%); filter: blur(20px); animation: drift 14s ease-in-out infinite alternate; }
    .aside > .spotlight { position: absolute; inset: 0; pointer-events: none; opacity: 0; transition: opacity .4s ease;
      background: radial-gradient(260px circle at var(--px, 50%) var(--py, 50%), rgba(143, 217, 194, .16), transparent 70%); }
    .lit > .spotlight { opacity: 1; }
    @media (prefers-reduced-motion: reduce) {
      .aside, .aside::before, .photo, .photo img, .kicker, .kicker::after, h2, .slogan, .points li, .points span, .legal, .aside > .glow { animation: none !important; }
      .kicker::after { transform: none; }
      .aside > .spotlight { display: none; }
    }
    @media (max-width: 860px) { .slogan { display: none; } h2 { margin: 1rem 0 1rem; } .legal { padding-top: 1.4rem; } }
  `
})
export class AuthAside {
  readonly titleKey = input.required<string>();
  /** Photo d'illustration (décorative), servie depuis public/photos. */
  readonly photo = input.required<string>();

  /** Halo lumineux qui suit la souris (ou le doigt, le gyroscope et le défilement sur tablette) sur le panneau. */
  readonly lit = signal(false);
  readonly px = signal(0);
  readonly py = signal(0);

  constructor() {
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    touchParallax(() => host.querySelector<HTMLElement>('.aside'), (x, y) => {
      const r = host.querySelector('.aside')?.getBoundingClientRect();
      if (!r) { return; }
      this.px.set(Math.round(r.width * (.5 + x * .4)));
      this.py.set(Math.round(r.height * (.5 + y * .4)));
      this.lit.set(true);
    });
  }

  spot(e: PointerEvent): void {
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    this.px.set(Math.round(e.clientX - r.left));
    this.py.set(Math.round(e.clientY - r.top));
    this.lit.set(true);
  }
}
