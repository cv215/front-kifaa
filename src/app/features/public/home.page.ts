import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '../../shared/pipes';
import { IconComponent } from '../../shared/icon';

/**
 * Accueil KIFAA (bleu nuit + or, d'après la maquette) : uniquement l'accroche (vraie photo,
 * encart du séquestre) et les 4 atouts, comme sur la maquette. Contenu réel du service uniquement (aucun chiffre inventé), aucune animation.
 */
@Component({
  selector: 'kf-home',
  imports: [RouterLink, TranslatePipe, IconComponent],
  template: `
    <!-- Accroche (maquette KIFAA, bleu nuit + or) -->
    <section class="hero">
      <div class="hero-text">
        <span class="hpill badge rounded-pill bg-primary-subtle text-primary-emphasis"><kf-icon name="shield" [size]="20" [stroke]="2.2" />{{ 'site.home.trustPill' | t }}</span>
        <h1>{{ 'site.home.heroA' | t }} <em>{{ 'site.home.heroB' | t }}</em></h1>
        <p class="lead">{{ 'site.home.heroLead' | t }}</p>
        <div class="actions">
          <a routerLink="/register" class="btn btn-primary btn-lg px-4 shadow-sm">{{ 'site.home.ctaFree' | t }} <kf-icon name="arrowRight" [size]="20" [stroke]="2.4" /></a>
          <a routerLink="/how-it-works" class="btn border-warning btn-lg px-4 bg-warning"><kf-icon name="play" [size]="20" [stroke]="2" />{{ 'site.home.ctaHow' | t }}</a>
        </div>
        <div class="proof">
          <span class="avs" aria-hidden="true">
            <img src="photos/profile-client.webp" alt="" width="48" height="48" style="object-position: 50% 30%">
            <img src="photos/profile-business.webp" alt="" width="48" height="48" style="object-position: 52% 28%">
            <img src="photos/profile-supplier.webp" alt="" width="48" height="48" style="object-position: 48% 30%">
          </span>
          <span class="proof-txt"><strong>{{ 'site.h2.proofA' | t }}</strong><small>{{ 'site.h2.proofB' | t }}</small></span>
        </div>
      </div>
      <div class="hero-photo">
        <div class="ph">
          <img src="photos/kf-hero-duo.webp" alt="" width="970" height="676" fetchpriority="high">
          <ul class="ph-card" aria-hidden="true">
            <li><span class="ok"><kf-icon name="tick" [size]="12" [stroke]="3.4" /></span>{{ 'site.h2.cd1' | t }}</li>
            <li><span class="ok"><kf-icon name="tick" [size]="12" [stroke]="3.4" /></span>{{ 'site.h2.cd2' | t }}</li>
            <li><span class="ok"><kf-icon name="tick" [size]="12" [stroke]="3.4" /></span>{{ 'site.h2.cd3' | t }}</li>
          </ul>
        </div>
      </div>
    </section>

    <!-- 4 atouts -->
    <section class="strip-band">
      <ul class="wrap strip">
        @for (f of strip; track f.k) {
          <li><span class="st-ico" [class.plain]="f.plain"><i class="bi" [class]="'bi bi-' + f.icon" aria-hidden="true"></i></span>
            <span><strong>{{ 'site.home.' + f.k + 'Title' | t }}</strong><small>{{ 'site.home.' + f.k + 'Text' | t }}</small></span></li>
        }
      </ul>
    </section>
  `,
  styles: `
    :host { display: block; background: #fff; color: #212529; }
    .wrap { max-width: 1240px; margin: 0 auto; padding: 0 clamp(1.25rem, 4vw, 2.5rem); }

    /* Accroche : texte à gauche, photo pleine hauteur à droite fondue dans le fond clair */
    /* Accroche + 4 atouts tiennent dans l'écran, comme sur la maquette */
    .hero { position: relative; display: grid; grid-template-columns: minmax(0, 42fr) minmax(0, 58fr); align-items: stretch; overflow: hidden;
      min-height: min(max(540px, calc(100svh - 72px - 150px)), 40.4vw); /* 40,4vw = hauteur naturelle de la photo (58 % ÷ 1,435) */
      background: radial-gradient(55% 75% at 0% 0%, rgba(16, 42, 86, .09), rgba(16, 42, 86, 0) 70%),
        radial-gradient(40% 50% at 30% 100%, rgba(212, 175, 55, .07), rgba(212, 175, 55, 0) 70%), var(--bs-tertiary-bg); }
    .hero-text { position: relative; z-index: 2; align-self: center; min-width: 0; padding:1rem }
    .hpill { display: inline-flex; align-items: center; gap: .55rem; padding: .5rem 1.1rem; border-radius: 999px; font-size: 1rem; font-weight: 600;
      color: #102a56; background: #e2e8f3; border: 1px solid #bcc8de; }
    .hpill kf-icon { color: var(--kf-gold); }
    h1 { margin: 1.5rem 0 1.2rem; font-family: var(--font-display); font-size: clamp(2.3rem, 4vw, 3.75rem); line-height: 1.08; font-weight: 900;
      letter-spacing: -.025em; color: #212529; }
    h1 em { font-style: normal; color: var(--bs-primary); -webkit-box-decoration-break: clone; box-decoration-break: clone;
      background: linear-gradient(transparent 70%, rgba(212, 175, 55, .38) 70% 92%, transparent 92%); }
    .lead { margin: 0; max-width: 30em; font-size: clamp(1rem, 1.25vw, 1.15rem); line-height: 1.55; color: #212529; }
    .actions { display: flex; flex-wrap: nowrap; gap: .9rem; margin: 2rem 0 1.9rem; }
    .actions .btn { min-height: 54px; white-space: nowrap; }
    .proof { display: flex; align-items: center; gap: .9rem; }
    .avs { display: flex; }
    .avs img { width: 46px; height: 46px; border-radius: 50%; object-fit: cover; border: 3px solid #fff; box-shadow: 0 4px 10px -4px rgba(33, 37, 41, .4); }
    .avs img + img { margin-left: -14px; }
    .proof-txt strong { display: block; font-size: 1rem; font-weight: 700; color: #102a56; }
    .proof-txt small { display: block; margin-top: .15rem; font-size: .9rem; color: #495057; }

    /* La photo garde ses proportions (l'encart net reste aligné) : hauteur de l'accroche, débord à gauche sous le fondu. */
    .hero-photo { position: relative; min-width: 0; display: flex; justify-content: flex-end; }
    .ph { position: relative; flex: none; height: 100%; min-height: 520px; aspect-ratio: 970 / 676; container-type: inline-size; }
    .ph img { display: block; width: 100%; height: 100%; }
    .ph::before { content: ""; position: absolute; inset: 0 auto 0 0; width: 32%; z-index: 1; pointer-events: none;
      background: linear-gradient(90deg, #f8f9fa 0%, rgba(248, 249, 250, .7) 40%, rgba(248, 249, 250, 0) 100%); }
    /* Encart net posé exactement sur celui de la photo */
    .ph-card { position: absolute; z-index: 2; left: 70.2%; top: 13.4%; width: 27.8%; min-height: 28.8%; margin: 0; list-style: none;
      display: grid; align-content: center; gap: 1.15cqw; padding: 1.4cqw 1.5cqw; box-sizing: border-box;
      background: #fff; border: 1px solid rgba(16, 42, 86, .08); border-radius: 1.5cqw; box-shadow: 0 1.6cqw 3.2cqw -1.4cqw rgba(33, 37, 41, .45); }
    .ph-card li { display: flex; align-items: center; gap: .9cqw; font-size: 1.62cqw; font-weight: 600; line-height: 1.2; color: #212529; }
    .ph-card .ok { width: 2.5cqw; height: 2.5cqw; flex: none; border-radius: 50%; display: grid; place-items: center; color: #fff; background: #198754; }
    .ph-card .ok kf-icon { width: 1.3cqw; height: 1.3cqw; }

    /* 4 atouts */
    .strip-band { position: relative; z-index: 3; background: linear-gradient(180deg, var(--bs-tertiary-bg) 0 2.5rem, #fff 2.5rem); padding-bottom: 3rem; }
    .strip { list-style: none; margin: 0 auto; padding-top: 1.25rem; display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 1.25rem; }
    .strip li { display: flex; align-items: center; gap: 1rem; padding: 1.25rem 1.3rem; background: #fff; border: 1px solid var(--bs-border-color-translucent);
      border-radius: 1rem; box-shadow: 0 18px 36px -24px rgba(11, 31, 66, .45); }
    .st-ico { width: 60px; height: 60px; flex: none; border-radius: 16px; display: grid; place-items: center; color: var(--kf-gold);
      background: linear-gradient(135deg, #24467f, #07152e); box-shadow: 0 10px 20px -12px rgba(16, 42, 86, .9); }
    .st-ico .bi { font-size: 1.65rem; line-height: 1; }
    /* Sans carreau : icône seule, en bleu nuit */
    .st-ico.plain { width: 60px; background: none; box-shadow: none; color: #102a56; }
    .st-ico.plain .bi { font-size: 2.4rem; }
    .strip strong { display: block; font-size: 1.1rem; font-weight: 800; color: #212529; }
    .strip small { display: block; margin-top: .2rem; font-size: .93rem; line-height: 1.4; color: #6c757d; }

    /* Responsive */
    @media (max-width: 1180px) {
      .actions { flex-wrap: wrap; }
      .hero { grid-template-columns: minmax(0, 1fr); min-height: 0; }
      .hero-text { margin-right: 0; padding: 2.4rem clamp(1.25rem, 4vw, 2.5rem) 1.6rem; }
      .ph::before { display: none; }
      .ph { width: 100%; height: auto; min-height: 0; }
      .strip { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    }
    @media (max-width: 560px) {
      .strip { grid-template-columns: minmax(0, 1fr); gap: 1rem; padding-top: 1.4rem; padding-bottom: 1.4rem; }
      .st-ico { width: 52px; height: 52px; border-radius: 14px; }
      .actions a { flex: 1 1 100%; }
      .ph-card { left: 52%; width: 45%; top: 6%; min-height: 0; gap: 1.8cqw; padding: 2.4cqw; border-radius: 2.4cqw; }
      .ph-card li { font-size: 2.9cqw; gap: 1.6cqw; }
      .ph-card .ok { width: 4.2cqw; height: 4.2cqw; }
      .ph-card .ok kf-icon { width: 2.2cqw; height: 2.2cqw; }
    }
  `
})
export class HomePage {
  /** Uniquement des engagements réels du service (aucun chiffre inventé). */
  protected readonly strip = [
    { k: 's1', icon: 'lock-fill', plain: true }, { k: 's2', icon: 'lightning-charge-fill', plain: false },
    { k: 's3', icon: 'phone-vibrate-fill', plain: false }, { k: 's4', icon: 'people-fill', plain: false }
  ];
}
