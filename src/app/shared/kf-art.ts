import { ChangeDetectionStrategy, Component } from '@angular/core';
import { Logo } from './logo';
import { IconComponent } from './icon';
import { TranslatePipe } from './pipes';

/**
 * Illustrations vectorielles des pages Sécurité et Tarifs (bleu nuit + or).
 * SVG et HTML : nettes à toutes les tailles et sur écrans haute densité. Aucune animation.
 */

/** Bouclier avec cadenas (en-tête de la page Sécurité). */
@Component({
  selector: 'kf-secure-art',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent, TranslatePipe],
  template: `
    <svg viewBox="0 0 400 330" role="img" aria-hidden="true">
      <defs>
        <linearGradient id="sa-body" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#102a56" /><stop offset=".55" stop-color="#102a56" /><stop offset="1" stop-color="#0b1f42" /></linearGradient>
        <linearGradient id="sa-gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f1e0a8" /><stop offset=".5" stop-color="#e0bf55" /><stop offset="1" stop-color="#a8862a" /></linearGradient>
        <linearGradient id="sa-plat" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#102a56" /><stop offset="1" stop-color="#0b1f42" /></linearGradient>
        <radialGradient id="sa-glow" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#7d93bd" stop-opacity=".55" /><stop offset="1" stop-color="#7d93bd" stop-opacity="0" /></radialGradient>
      </defs>
      <circle cx="200" cy="160" r="150" fill="url(#sa-glow)" />
      <circle cx="200" cy="160" r="138" fill="none" stroke="#fff" stroke-opacity=".16" />
      <circle cx="200" cy="160" r="110" fill="none" stroke="#fff" stroke-opacity=".22" stroke-dasharray="3 7" />
      <ellipse cx="200" cy="292" rx="150" ry="24" fill="url(#sa-plat)" />
      <ellipse cx="200" cy="286" rx="150" ry="24" fill="none" stroke="url(#sa-gold)" stroke-width="2.5" />
      <ellipse cx="200" cy="286" rx="112" ry="16" fill="none" stroke="#fff" stroke-opacity=".35" />
      <path d="M200 30 L306 70 V158 C306 226 262 270 200 296 C138 270 94 226 94 158 V70 Z" fill="url(#sa-body)" stroke="url(#sa-gold)" stroke-width="9" stroke-linejoin="round" />
      <path d="M200 56 L284 88 V158 C284 212 250 248 200 270 C150 248 116 212 116 158 V88 Z" fill="none" stroke="#fff" stroke-opacity=".28" stroke-width="2" />
      <path d="M200 30 L306 70 V120 C250 96 160 104 94 140 V70 Z" fill="#fff" fill-opacity=".08" />
      <path d="M176 152 V134 a24 24 0 0 1 48 0 V152" fill="none" stroke="#fff" stroke-width="11" stroke-linecap="round" />
      <rect x="160" y="148" width="80" height="66" rx="14" fill="#fff" />
      <circle cx="200" cy="175" r="9" fill="#102a56" />
      <rect x="196" y="178" width="8" height="20" rx="4" fill="#102a56" />
      <g fill="url(#sa-gold)">
        <path d="M330 70 l5 13 13 5 -13 5 -5 13 -5 -13 -13 -5 13 -5z" />
        <path d="M70 120 l3.5 9 9 3.5 -9 3.5 -3.5 9 -3.5 -9 -9 -3.5 9 -3.5z" />
        <path d="M318 214 l3 7.5 7.5 3 -7.5 3 -3 7.5 -3 -7.5 -7.5 -3 7.5 -3z" />
      </g>
    </svg>
    <span class="chip c1"><span class="g"><kf-icon name="lock" [size]="16" [stroke]="2.4" /></span>
      <span><strong>{{ 'site.mk.b1T' | t }}</strong><small>{{ 'site.mk.b1X' | t }}</small></span></span>
    <span class="chip c2"><span class="g"><kf-icon name="idCard" [size]="16" [stroke]="2.4" /></span>
      <span><strong>{{ 'site.mk.b2T' | t }}</strong><small>{{ 'site.mk.b2X' | t }}</small></span></span>
  `,
  styles: `
    :host { position: relative; display: block; width: 100%; max-width: 440px; margin: 0 auto; padding: 1rem 0 1.4rem; }
    svg { display: block; width: 100%; height: auto; filter: drop-shadow(0 26px 34px rgba(33, 37, 41, .45)); }
    .chip { position: absolute; display: inline-flex; align-items: center; gap: .55rem; padding: .5rem .85rem .5rem .55rem; border-radius: 14px;
      background: #fff; color: #212529; box-shadow: 0 16px 30px -14px rgba(33, 37, 41, .6); }
    .chip strong { display: block; font-size: .86rem; line-height: 1.15; }
    .chip small { display: block; font-size: .72rem; color: #495057; }
    .g { width: 32px; height: 32px; flex: none; border-radius: 10px; display: grid; place-items: center; color: #212529; background: linear-gradient(135deg, #f1e0a8, #d4af37); }
    .c1 { left: -4%; top: 22%; }
    .c2 { right: -4%; bottom: 20%; }
    @media (max-width: 520px) { .c1 { left: 0; top: 4%; } .c2 { right: 0; bottom: 6%; } .chip small { display: none; } }
  `
})
export class SecureArt {}

/** Portefeuille, pièces et badge (en-tête de la page Tarifs). */
@Component({
  selector: 'kf-fees-art',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent, TranslatePipe],
  template: `
    <svg viewBox="0 0 440 320" role="img" aria-hidden="true">
      <defs>
        <linearGradient id="fa-body" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#102a56" /><stop offset=".6" stop-color="#102a56" /><stop offset="1" stop-color="#0b1f42" /></linearGradient>
        <linearGradient id="fa-flap" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#102a56" /><stop offset="1" stop-color="#102a56" /></linearGradient>
        <linearGradient id="fa-gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f1e0a8" /><stop offset=".5" stop-color="#e0bf55" /><stop offset="1" stop-color="#d4af37" /></linearGradient>
        <linearGradient id="fa-coin" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d4af37" /><stop offset="1" stop-color="#a8862a" /></linearGradient>
      </defs>
      <circle cx="250" cy="158" r="140" fill="#e2e8f3" />
      <circle cx="250" cy="158" r="112" fill="none" stroke="#fff" stroke-width="2" />
      <g transform="rotate(-9 210 110)">
        <rect x="148" y="58" width="150" height="92" rx="12" fill="url(#fa-gold)" />
        <rect x="164" y="76" width="30" height="22" rx="5" fill="#fff" fill-opacity=".7" />
        <rect x="164" y="114" width="96" height="8" rx="4" fill="#fff" fill-opacity=".55" />
      </g>
      <rect x="118" y="104" width="236" height="168" rx="28" fill="url(#fa-body)" />
      <path d="M118 140 a28 28 0 0 1 28 -28 h180 a28 28 0 0 1 28 28 v6 H118 Z" fill="url(#fa-flap)" />
      <rect x="292" y="162" width="78" height="60" rx="20" fill="#102a56" stroke="#fff" stroke-opacity=".25" />
      <circle cx="322" cy="192" r="11" fill="url(#fa-gold)" />
      <path d="M140 250 H330" stroke="#fff" stroke-opacity=".14" stroke-width="2" stroke-dasharray="6 8" />
      <g>
        <ellipse cx="88" cy="276" rx="46" ry="14" fill="url(#fa-coin)" /><ellipse cx="88" cy="270" rx="46" ry="14" fill="url(#fa-gold)" />
        <ellipse cx="88" cy="258" rx="46" ry="14" fill="url(#fa-coin)" /><ellipse cx="88" cy="252" rx="46" ry="14" fill="url(#fa-gold)" />
        <ellipse cx="88" cy="240" rx="46" ry="14" fill="url(#fa-coin)" /><ellipse cx="88" cy="234" rx="46" ry="14" fill="url(#fa-gold)" />
        <ellipse cx="88" cy="234" rx="30" ry="8" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="2" />
      </g>
      <g transform="translate(60 120)">
        <circle r="30" fill="url(#fa-coin)" transform="translate(0 4)" /><circle r="30" fill="url(#fa-gold)" />
        <circle r="20" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="2.5" />
      </g>
      <g transform="translate(372 236)">
        <path d="M0 -44 L36 -30 V0 C36 24 20 40 0 48 C-20 40 -36 24 -36 0 V-30 Z" fill="#102a56" stroke="url(#fa-gold)" stroke-width="6" stroke-linejoin="round" />
        <path d="M-14 2 L-4 12 L16 -10" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" />
      </g>
    </svg>
    <span class="chip c1"><span class="g"><kf-icon name="receipt" [size]="16" [stroke]="2.4" /></span>{{ 'site.mk.pChip1' | t }}</span>
    <span class="chip c2"><span class="g"><kf-icon name="smartphone" [size]="16" [stroke]="2.4" /></span>{{ 'site.mk.pChip2' | t }}</span>
  `,
  styles: `
    :host { position: relative; display: block; width: 100%; max-width: 460px; margin: 0 auto; padding: 1.2rem 0 1.6rem; }
    svg { display: block; width: 100%; height: auto; filter: drop-shadow(0 22px 30px rgba(11, 31, 66, .22)); }
    .chip { position: absolute; display: inline-flex; align-items: center; gap: .5rem; padding: .45rem .8rem .45rem .45rem; border-radius: 999px;
      background: #fff; color: #212529; font-size: .84rem; font-weight: 700; box-shadow: 0 14px 28px -14px rgba(11, 31, 66, .5); white-space: nowrap; }
    .g { width: 28px; height: 28px; flex: none; border-radius: 50%; display: grid; place-items: center; color: #212529; background: linear-gradient(135deg, #f1e0a8, #d4af37); }
    .c1 { right: 0; top: 4%; }
    .c2 { left: 4%; bottom: 0; }
    @media (max-width: 520px) { .chip { font-size: .76rem; } .c1 { right: 0; top: 0; } }
  `
})
export class FeesArt {}

/** Téléphone dessiné en HTML : écran « Transaction sécurisée » et les 3 étapes du séquestre (page Sécurité). */
@Component({
  selector: 'kf-phone-art',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent, TranslatePipe, Logo],
  template: `
    <div class="stage">
      <span class="ring r1" aria-hidden="true"></span><span class="ring r2" aria-hidden="true"></span>
      <div class="phone" aria-hidden="true">
        <span class="notch"></span>
        <div class="screen">
          <p class="brand"><kf-logo [size]="24" />KIFAA</p>
          <span class="check"><kf-icon name="tick" [size]="34" [stroke]="3.2" /></span>
          <p class="ttl">{{ 'site.mk.ph1' | t }}</p>
          <p class="sub">{{ 'site.mk.ph2' | t }}</p>
          <ol>
            <li><span class="d"><kf-icon name="lock" [size]="13" [stroke]="2.6" /></span>{{ 'site.mk.st1' | t }}</li>
            <li><span class="d"><kf-icon name="box" [size]="13" [stroke]="2.6" /></span>{{ 'site.mk.st2' | t }}</li>
            <li><span class="d"><kf-icon name="wallet" [size]="13" [stroke]="2.6" /></span>{{ 'site.mk.st3' | t }}</li>
          </ol>
        </div>
      </div>
      <span class="badge b1"><kf-icon name="key" [size]="16" [stroke]="2.4" />{{ 'site.mk.b3T' | t }}</span>
      <span class="badge b2"><kf-icon name="shield" [size]="16" [stroke]="2.4" />{{ 'site.mk.s1T' | t }}</span>
    </div>
  `,
  styles: `
    :host { display: block; }
    .stage { position: relative; overflow: hidden; border-radius: 24px; display: grid; place-items: center; padding: 4.2rem 1rem;
      background: radial-gradient(60% 70% at 50% 40%, #24467f 0%, #102a56 55%, #07152e 100%); box-shadow: 0 26px 50px -28px rgba(33, 37, 41, .7); }
    .ring { position: absolute; left: 50%; top: 50%; border-radius: 50%; border: 1px solid rgba(255, 255, 255, .14); transform: translate(-50%, -50%); }
    .r1 { width: 300px; height: 300px; } .r2 { width: 440px; height: 440px; border-style: dashed; border-color: rgba(255, 205, 57, .28); }
    .phone { position: relative; width: 220px; padding: 10px; border-radius: 36px; background: #212529; box-shadow: 0 0 0 2px #343a40, 0 30px 50px -20px rgba(0, 0, 0, .8); }
    .notch { position: absolute; z-index: 1; top: 16px; left: 50%; width: 70px; height: 18px; border-radius: 999px; background: #212529; transform: translateX(-50%); }
    .screen { border-radius: 27px; padding: 2.4rem 1rem 1.2rem; text-align: center; color: #fff; background: linear-gradient(170deg, #102a56 0%, #102a56 60%, #0b1f42 100%); }
    .brand { margin: 0 0 1rem; display: inline-flex; align-items: center; gap: .35rem; font-family: var(--font-display); font-weight: 900; font-size: 1.15rem; letter-spacing: .02em; }
    .check { width: 62px; height: 62px; margin: 0 auto .8rem; border-radius: 50%; display: grid; place-items: center; color: #102a56; background: #fff; box-shadow: 0 0 0 7px rgba(255, 255, 255, .16); }
    .ttl { margin: 0; font-weight: 800; font-size: 1rem; }
    .sub { margin: .3rem 0 1rem; font-size: .74rem; line-height: 1.35; color: #e2e8f3; }
    ol { list-style: none; margin: 0; padding: .6rem; border-radius: 14px; background: rgba(255, 255, 255, .1); display: grid; gap: .45rem; text-align: left; }
    li { display: flex; align-items: center; gap: .5rem; font-size: .72rem; font-weight: 600; }
    .d { width: 22px; height: 22px; flex: none; border-radius: 50%; display: grid; place-items: center; color: #212529; background: linear-gradient(135deg, #f1e0a8, #d4af37); }
    .badge { position: absolute; display: inline-flex; align-items: center; gap: .45rem; padding: .5rem .85rem; border-radius: 999px; background: #fff; color: #212529;
      font-size: .82rem; font-weight: 700; box-shadow: 0 14px 28px -14px rgba(0, 0, 0, .6); }
    .badge kf-icon { color: #a8862a; }
    .b1 { left: 1.1rem; top: 1.1rem; } .b2 { right: 1.1rem; bottom: 1.1rem; }
    @media (max-width: 520px) { .stage { padding: 3.8rem .8rem; } .b1 { left: .8rem; top: .9rem; } .b2 { right: .8rem; bottom: .9rem; } .phone { width: 200px; } .badge { font-size: .76rem; } }
  `
})
export class PhoneArt {}
