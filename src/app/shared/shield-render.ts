import { ChangeDetectionStrategy, Component } from '@angular/core';
import { IconComponent } from './icon';

/** Rendu décoratif « bouclier » : anneaux qui pulsent, cadenas et clé en orbite (pages Sécurité et Contact). */
@Component({
  selector: 'kf-shield-render',
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { 'aria-hidden': 'true' },
  template: `
    <span class="r r1"></span><span class="r r2"></span><span class="r r3"></span>
    <span class="orbit"><span class="sat"><kf-icon name="lock" [size]="16" /></span></span>
    <span class="orbit o2"><span class="sat"><kf-icon name="key" [size]="16" /></span></span>
    <span class="core"><kf-icon name="shield" [size]="46" [stroke]="1.6" /></span>
  `,
  styles: `
    :host { position: relative; width: min(100%, 340px); aspect-ratio: 1; justify-self: center; display: grid; place-items: center; }
    .r { position: absolute; border-radius: 50%; border: 1px solid rgba(143, 217, 194, .35); animation: s-pulse 4s ease-out infinite; }
    .r1 { inset: 30%; } .r2 { inset: 16%; animation-delay: 1.3s; } .r3 { inset: 2%; animation-delay: 2.6s; }
    .orbit { position: absolute; inset: 9%; border-radius: 50%; border: 1px dashed rgba(143, 217, 194, .3); animation: s-spin 16s linear infinite; }
    .orbit.o2 { inset: 23%; animation-duration: 11s; animation-direction: reverse; }
    .sat { position: absolute; top: -17px; left: calc(50% - 17px); width: 34px; height: 34px; border-radius: 50%; display: grid; place-items: center;
      background: #13403A; color: #8FD9C2; border: 1px solid rgba(143, 217, 194, .4); box-shadow: 0 0 18px rgba(60, 196, 160, .45); }
    .core { position: relative; width: 112px; height: 112px; border-radius: 30px; display: grid; place-items: center; color: #fff;
      background: linear-gradient(135deg, #2AAE8C, #087F68); box-shadow: 0 0 0 10px rgba(42, 174, 140, .15), 0 24px 50px -10px rgba(42, 174, 140, .7);
      animation: s-float 5s ease-in-out infinite; }
    @keyframes s-pulse { 0% { transform: scale(.9); opacity: 0; } 30% { opacity: 1; } 100% { transform: scale(1.12); opacity: 0; } }
    @keyframes s-spin { to { transform: rotate(1turn); } }
    @keyframes s-float { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-8px); } }
    @media (max-width: 900px) { :host { width: 240px; } }
    @media (prefers-reduced-motion: reduce) { .r, .orbit, .core { animation: none; } }
  `
})
export class ShieldRender {}
