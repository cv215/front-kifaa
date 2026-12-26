import { RouterLink } from '@angular/router';
import { Component } from '@angular/core';
import { TranslatePipe } from '../../shared/pipes';
import { IconComponent } from '../../shared/icon';
import { MockHead } from '../../shared/mock-head';

/** Cartes blanches communes (maquette KIFAA). */
const CARD_STYLES = `
  :host { display: block; background: #fff; color: #212529; }
  .wrap { max-width: 1320px; margin: 0 auto; padding: 1.6rem clamp(1.25rem, 4vw, 3.5rem) 3rem; }
  .grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 1rem; }
  .card { padding: 1.3rem 1.2rem; border: 1px solid #e9ecef; border-radius: 14px; background: #fff; box-shadow: 0 6px 18px -14px rgba(33, 37, 41, .35); }
  .card > kf-icon { color: #102a56; }
  .card h3 { margin: .7rem 0 .35rem; font-size: 1.08rem; font-weight: 800; color: #212529; }
  .card p { margin: 0; font-size: .88rem; line-height: 1.45; color: #212529; }
  .soon { display: inline-block; margin-left: .35rem; padding: .08rem .45rem; border-radius: 999px; vertical-align: middle;
    font-size: .68rem; font-weight: 700; color: #102a56; background: #e2e8f3; }
  .card > kf-icon { padding: .55rem; border-radius: 12px; background: #f8f0d8; color: #102a56; box-sizing: content-box; }
  .card { transition: none; }
  /* Visuel d'en-tête : vraies photos (Unsplash) dans des cadres arrondis, liseré or, pastilles. */
  .stage { position: relative; width: 100%; max-width: 560px; padding: 1.4rem 0 2.2rem; }
  .disc { position: absolute; right: -6%; top: 2%; width: 78%; aspect-ratio: 1; border-radius: 50%;
    background: radial-gradient(circle at 35% 35%, #24467f 0%, #102a56 55%, #07152e 100%); box-shadow: 0 0 0 14px rgba(212, 175, 55, .14); }
  .ph { position: relative; margin: 0; overflow: hidden; border-radius: 22px; border: 4px solid #fff;
    box-shadow: 0 0 0 2px #e0bf55, 0 26px 50px -24px rgba(33, 37, 41, .65); background: #e9ecef; }
  .ph img { display: block; width: 100%; height: 100%; object-fit: cover; }
  .main { aspect-ratio: 4 / 3.1; width: 92%; margin-left: 4%; }
  .collage { position: relative; display: grid; grid-template-columns: 1.05fr 1fr; grid-template-rows: 1fr 1fr; gap: .9rem; aspect-ratio: 5 / 4; width: 94%; margin-left: 3%; }
  .big { grid-row: 1 / 3; }
  .chip { position: absolute; z-index: 2; display: inline-flex; align-items: center; gap: .55rem; padding: .55rem .9rem; border-radius: 14px;
    background: #fff; color: #212529; font-size: .9rem; font-weight: 700; box-shadow: 0 16px 32px -16px rgba(33, 37, 41, .55); }
  .chip strong { display: block; font-size: .92rem; }
  .chip small { display: block; font-size: .76rem; font-weight: 500; color: #495057; }
  .c-top { left: 0; top: .4rem; border-radius: 999px; }
  .c-bot { right: 0; bottom: .6rem; max-width: 270px; }
  .ok { width: 22px; height: 22px; border-radius: 50%; display: grid; place-items: center; background: #198754; color: #fff; flex: none; }
  .gold { width: 36px; height: 36px; border-radius: 10px; display: grid; place-items: center; flex: none; color: #212529;
    background: linear-gradient(135deg, #f1e0a8, #d4af37); }
  @media (max-width: 860px) { .stage { margin: 0 auto; } }
  @media (max-width: 520px) { .c-bot { position: relative; right: auto; bottom: auto; margin-top: .8rem; max-width: none; display: flex; } .stage { padding-bottom: 1.2rem; } }
  @media (max-width: 1000px) { .grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
  @media (max-width: 560px) { .grid { grid-template-columns: minmax(0, 1fr); } }
`;

/* Fonctionnalités (maquette KIFAA) : en-tête + paiement sécurisé en 3 étapes. */
@Component({
  selector: 'kf-features',
  imports: [RouterLink, TranslatePipe, IconComponent, MockHead],
  template: `
    <kf-mock-head [pill]="'site.mk.fPill' | t" icon="shield" [titleA]="'site.mk.fA' | t" [titleB]="'site.mk.fB' | t" [lead]="'site.mk.fLead' | t">
      <div visual class="stage feat">
        <span class="disc" aria-hidden="true"></span>
        <figure class="ph main"><img src="photos/profile-client.webp" alt="" width="800" height="520" style="object-position: 50% 30%"></figure>
        <span class="chip c-top"><span class="ok"><kf-icon name="tick" [size]="13" [stroke]="3" /></span>{{ 'site.home.chk1' | t }}</span>
        <span class="chip c-bot"><span class="gold"><kf-icon name="shield" [size]="18" [stroke]="2.2" /></span>
          <span><strong>{{ 'site.home.chk2' | t }}</strong><small>{{ 'site.home.chk3' | t }}</small></span></span>
      </div>
    </kf-mock-head>
    <section class="wrap how">
      <header class="how-head">
        <span class="how-label">{{ 'site.h2.howLabel' | t }}</span>
        <h2>{{ 'site.h2.howTitle' | t }}</h2>
        <p>{{ 'site.h2.howLead' | t }}</p>
      </header>
      <ol class="steps3">
        @for (s of steps; track s.k; let i = $index) {
          <li>
            <span class="num">{{ i + 1 }}</span>
            <span class="s-ico"><kf-icon [name]="s.icon" [size]="26" [stroke]="1.9" /></span>
            <h3>{{ 'site.h2.' + s.k + 'T' | t }}</h3>
            <p>{{ 'site.h2.' + s.k + 'X' | t }}</p>
          </li>
        }
      </ol>
      <p class="more"><a routerLink="/how-it-works">{{ 'site.h2.howMore' | t }} <kf-icon name="arrowRight" [size]="16" [stroke]="2.4" /></a></p>
    </section>
  `,
  styles: CARD_STYLES + `
    .how { padding-top: clamp(2.5rem, 5vw, 4rem); padding-bottom: clamp(2.5rem, 5vw, 4rem); }
    .how-head { max-width: 640px; margin: 0 auto 2.2rem; text-align: center; }
    .how-label { display: inline-block; padding: .3rem .8rem; border-radius: 999px; font-size: .78rem; font-weight: 800; letter-spacing: .06em;
      text-transform: uppercase; color: #102a56; background: #e2e8f3; }
    .how-head h2 { margin: .9rem 0 .7rem; font-family: var(--font-display); font-size: clamp(1.7rem, 3vw, 2.4rem); line-height: 1.15; font-weight: 900;
      letter-spacing: -.02em; color: #212529; }
    .how-head p { margin: 0; font-size: 1.05rem; line-height: 1.6; color: #495057; }
    .steps3 { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 1.2rem; }
    .steps3 li { position: relative; padding: 1.8rem 1.6rem 1.6rem; border-radius: 20px; background: #fff; border: 1px solid #e9ecef;
      box-shadow: 0 14px 34px -26px rgba(33, 37, 41, .5); }
    .num { position: absolute; top: 1.2rem; right: 1.4rem; font-family: var(--font-display); font-size: 2.6rem; font-weight: 900; line-height: 1; color: #e9ecef; }
    .s-ico { width: 54px; height: 54px; border-radius: 14px; display: grid; place-items: center; color: #fff; background: linear-gradient(135deg, #102a56, #102a56); }
    .steps3 h3 { margin: 1.1rem 0 .45rem; font-size: 1.15rem; font-weight: 800; color: #212529; }
    .steps3 p { margin: 0; font-size: .95rem; line-height: 1.55; color: #495057; }
    .more { margin: 1.8rem 0 0; text-align: center; }
    .more a { display: inline-flex; align-items: center; gap: .4rem; font-weight: 800; color: #102a56; text-decoration: none; }
    .more a:hover { text-decoration: underline; }
    @media (max-width: 760px) { .steps3 { grid-template-columns: minmax(0, 1fr); } }
  `
})
export class FeaturesPage {
  /** Paiement sécurisé en 3 étapes (anciennement sur l'accueil). */
  readonly steps = [{ k: 'st1', icon: 'smartphone' }, { k: 'st2', icon: 'truck' }, { k: 'st3', icon: 'check' }];
}

/* À propos (maquette KIFAA) : en-tête avec l'équipe + 4 cartes (vision, mission, valeurs, engagements). */
@Component({
  selector: 'kf-about',
  imports: [TranslatePipe, IconComponent, MockHead],
  template: `
    <kf-mock-head [pill]="'site.mk.aPill' | t" icon="shield" [titleA]="'site.mk.aA' | t" [pre]="'site.mk.aPre' | t" [titleB]="'site.mk.aB' | t" [lead]="'site.mk.aLead' | t">
      <div visual class="stage team">
        <span class="disc" aria-hidden="true"></span>
        <div class="collage">
          <figure class="ph big"><img src="photos/page-pricing.webp" alt="" width="760" height="880" style="object-position: 50% 40%"></figure>
          <figure class="ph sm1"><img src="photos/profile-business.webp" alt="" width="800" height="520" style="object-position: 50% 35%"></figure>
          <figure class="ph sm2"><img src="photos/profile-supplier.webp" alt="" width="800" height="520" style="object-position: 45% 40%"></figure>
        </div>
        <span class="chip c-bot"><span class="gold"><kf-icon name="mapPin" [size]="18" [stroke]="2.2" /></span>
          <span><strong>{{ 'site.mk.a4e1' | t }}</strong><small>{{ 'site.mk.a3v1' | t }} · {{ 'site.mk.a3v3' | t }}</small></span></span>
      </div>
    </kf-mock-head>
    <div class="wrap">
      <div class="grid">
        <article class="card card-body"><kf-icon name="target" [size]="34" [stroke]="1.9" />
          <h3>{{ 'site.mk.a1T' | t }}</h3><p>{{ 'site.mk.a1X' | t }}</p></article>
        <article class="card card-body"><kf-icon name="rocket" [size]="34" [stroke]="1.9" />
          <h3>{{ 'site.mk.a2T' | t }}</h3><p>{{ 'site.mk.a2X' | t }}</p></article>
        <article class="card card-body"><kf-icon name="users" [size]="34" [stroke]="1.9" />
          <h3>{{ 'site.mk.a3T' | t }}</h3>
          <ul class="ticks">
            @for (v of ['v1', 'v2', 'v3', 'v4']; track v) { <li><kf-icon name="tick" [size]="16" [stroke]="2.8" />{{ 'site.mk.a3' + v | t }}</li> }
          </ul></article>
        <article class="card card-body"><kf-icon name="barChart" [size]="34" [stroke]="1.9" />
          <h3>{{ 'site.mk.a4T' | t }}</h3>
          <ul class="ticks">
            @for (v of ['e1', 'e2', 'e3', 'e4']; track v) { <li><kf-icon name="tick" [size]="16" [stroke]="2.8" />{{ 'site.mk.a4' + v | t }}</li> }
          </ul></article>
      </div>
    </div>
  `,
  styles: CARD_STYLES + `
    .ticks { list-style: none; margin: .2rem 0 0; padding: 0; display: grid; gap: .35rem; }
    .ticks li { display: flex; align-items: center; gap: .5rem; font-size: .9rem; color: #212529; }
    .ticks kf-icon { color: #198754; flex: none; }
  `
})
export class AboutPage {}
