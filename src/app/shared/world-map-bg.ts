import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TranslatePipe } from './pipes';

interface Place { code: string; x: number; y: number; color: string; home?: boolean; left?: boolean }

/** Projection de public/img/world-dots.svg : longitudes -168 → 180, latitudes 78 → -56 (équirectangulaire). */
const pos = (lon: number, lat: number) => ({ x: +((lon + 168) / 348 * 100).toFixed(2), y: +((78 - lat) / 134 * 100).toFixed(2) });
const VB_W = 1000;
const VB_H = +(VB_W * 134 / 348).toFixed(2);

/**
 * Fond des pages Connexion / Inscription / Mot de passe oublié : carte du monde en points
 * (Natural Earth, domaine public), quelques pays repérés et le Cameroun mis en avant,
 * relié aux autres par des arcs où circule une lueur. Purement décoratif (aria-hidden).
 */
@Component({
  selector: 'kf-world-map-bg',
  imports: [TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { 'aria-hidden': 'true' },
  template: `
    <div class="wm">
      <span class="dots"></span>
      <svg class="arcs" [attr.viewBox]="'0 0 ' + vbW + ' ' + vbH" preserveAspectRatio="none">
        @for (p of others; track p.code; let i = $index) {
          <path class="arc" [attr.d]="arc(p)" pathLength="100" [style.--c]="p.color" [style.--i]="i" />
          <path class="comet" [attr.d]="arc(p)" pathLength="100" [style.--c]="p.color" [style.--i]="i" />
        }
      </svg>
      @for (p of places; track p.code; let i = $index) {
        <span class="pin" [class.home]="p.home" [class.left]="p.left" [style.left.%]="p.x" [style.top.%]="p.y"
              [style.--c]="p.color" [style.--i]="i">
          <span class="lbl">{{ 'site.auth.map.' + p.code | t }}</span>
        </span>
      }
    </div>
  `,
  styles: `
    :host { position: absolute; inset: 0; z-index: -1; pointer-events: none; overflow: hidden; }
    .wm { position: absolute; left: 50%; top: 52%; width: max(104%, 1300px); aspect-ratio: 348 / 134; translate: -50% -50%;
      animation: wm-in 1.6s var(--ease-out) both; }

    /* Points : le SVG sert de masque, les couleurs suivent le thème ; une lueur parcourt lentement les continents. */
    .dots { position: absolute; inset: 0;
      -webkit-mask: url("/img/world-dots.svg") center / 100% 100% no-repeat; mask: url("/img/world-dots.svg") center / 100% 100% no-repeat;
      background:
        radial-gradient(14% 30% at var(--wx) var(--wy), color-mix(in srgb, var(--brand) 70%, transparent), transparent 75%),
        linear-gradient(100deg,
          color-mix(in srgb, #5B8DEF 46%, transparent) 0%, color-mix(in srgb, var(--brand) 52%, transparent) 42%,
          color-mix(in srgb, #E8A23A 42%, transparent) 62%, color-mix(in srgb, #9B7BEA 42%, transparent) 100%);
      animation: wm-scan 22s ease-in-out infinite alternate; }

    .arcs { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; }
    .arc, .comet { fill: none; vector-effect: non-scaling-stroke; stroke-linecap: round; }
    .arc { stroke: color-mix(in srgb, var(--c) 55%, transparent); stroke-width: 1.2; stroke-dasharray: 100; stroke-dashoffset: 100;
      animation: wm-draw 1.4s var(--ease-out) calc(1.1s + var(--i) * .15s) forwards; }
    .comet { stroke: var(--c); stroke-width: 2.4; stroke-dasharray: 7 93; stroke-dashoffset: 107; opacity: 0;
      filter: drop-shadow(0 0 4px var(--c));
      animation: wm-comet 3.6s ease-in-out calc(2.6s + var(--i) * .55s) infinite; }

    .pin { position: absolute; width: 9px; height: 9px; margin: -4.5px 0 0 -4.5px; border-radius: 50%; background: var(--c);
      box-shadow: 0 0 0 3px color-mix(in srgb, var(--c) 22%, transparent), 0 0 14px color-mix(in srgb, var(--c) 60%, transparent);
      animation: wm-pop .6s cubic-bezier(.34, 1.56, .64, 1) calc(.9s + var(--i) * .15s) both; }
    .pin::after { content: ""; position: absolute; inset: -5px; border-radius: 50%; border: 1.5px solid var(--c); opacity: 0;
      animation: wm-ping 3.2s ease-out calc(2s + var(--i) * .4s) infinite; }
    .pin.home { width: 14px; height: 14px; margin: -7px 0 0 -7px;
      box-shadow: 0 0 0 5px color-mix(in srgb, var(--c) 25%, transparent), 0 0 26px 4px color-mix(in srgb, var(--c) 60%, transparent); }
    .pin.home::before { content: ""; position: absolute; inset: -6px; border-radius: 50%; border: 2px solid var(--c); opacity: 0;
      animation: wm-ping 2.6s ease-out 1.6s infinite; }
    .pin.home::after { animation-duration: 2.6s; animation-delay: 2.9s; }

    .lbl { position: absolute; left: 15px; top: 50%; translate: 0 -50%; white-space: nowrap; display: inline-flex; align-items: center;
      padding: .18rem .5rem; border-radius: 999px; font-size: .66rem; font-weight: 600; letter-spacing: .02em; color: var(--ink-800);
      background: color-mix(in srgb, var(--surface) 82%, transparent); border: 1px solid color-mix(in srgb, var(--c) 35%, var(--line));
      box-shadow: 0 6px 16px -10px rgba(16, 45, 54, .45); animation: wm-label .5s var(--ease-out) calc(1.3s + var(--i) * .15s) both; }
    .left .lbl { left: auto; right: 15px; }
    .home .lbl { left: 22px; font-size: .74rem; font-weight: 700; color: var(--c); padding: .26rem .65rem;
      border-color: color-mix(in srgb, var(--c) 50%, var(--line)); }

    @property --wx { syntax: "<percentage>"; inherits: false; initial-value: 52%; }
    @property --wy { syntax: "<percentage>"; inherits: false; initial-value: 55%; }
    @keyframes wm-in { from { opacity: 0; scale: .97; filter: blur(6px); } }
    @keyframes wm-scan { 0% { --wx: 52%; --wy: 55%; } 25% { --wx: 25%; --wy: 30%; } 50% { --wx: 80%; --wy: 30%; } 75% { --wx: 35%; --wy: 75%; } 100% { --wx: 58%; --wy: 70%; } }
    @keyframes wm-draw { to { stroke-dashoffset: 0; } }
    @keyframes wm-comet { 0% { stroke-dashoffset: 107; opacity: 0; } 12% { opacity: 1; } 88% { opacity: 1; } 100% { stroke-dashoffset: 7; opacity: 0; } }
    @keyframes wm-pop { from { opacity: 0; transform: scale(0); } }
    @keyframes wm-ping { 0% { transform: scale(.6); opacity: .9; } 100% { transform: scale(2.8); opacity: 0; } }
    @keyframes wm-label { from { opacity: 0; translate: -6px -50%; } }

    /* Téléphone / tablette : la carte reste lisible, centrée sur le Cameroun. */
    @media (max-width: 920px) {
      .wm { width: 250vw; top: 4.5rem; translate: -51.6% 0; }
    }
    @media (prefers-reduced-motion: reduce) {
      .wm, .dots, .pin, .pin::before, .pin::after, .lbl { animation: none !important; }
      .arc { animation: none; stroke-dashoffset: 0; }
      .comet { display: none; }
    }
  `
})
export class WorldMapBg {
  readonly vbW = VB_W;
  readonly vbH = VB_H;
  private readonly home: Place = { code: 'cm', ...pos(11.5, 3.9), color: 'var(--brand)', home: true };
  readonly others: Place[] = [
    { code: 'sn', ...pos(-15, 14.5), color: '#E8A23A', left: true },
    { code: 'fr', ...pos(2.35, 46.8), color: '#5B8DEF' },
    { code: 'us', ...pos(-96, 39), color: '#9B7BEA' },
    { code: 'br', ...pos(-47.9, -15.8), color: '#3BB4D8' },
    { code: 'ae', ...pos(54.4, 24.5), color: '#EF7A6B' },
    { code: 'cn', ...pos(116.4, 39.9), color: '#E8A23A' },
    { code: 'ke', ...pos(36.8, -1.3), color: '#3BB4D8' },
    { code: 'za', ...pos(28.0, -26.2), color: '#9B7BEA' }
  ];
  readonly places: Place[] = [this.home, ...this.others];

  /** Arc du Cameroun vers le pays : courbe quadratique bombée vers le haut. */
  arc(p: Place): string {
    const x1 = this.home.x / 100 * VB_W, y1 = this.home.y / 100 * VB_H;
    const x2 = p.x / 100 * VB_W, y2 = p.y / 100 * VB_H;
    const dist = Math.hypot(x2 - x1, y2 - y1);
    const cx = (x1 + x2) / 2, cy = Math.min(y1, y2) - dist * .32;
    return `M${x1.toFixed(1)} ${y1.toFixed(1)} Q${cx.toFixed(1)} ${cy.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`;
  }
}
