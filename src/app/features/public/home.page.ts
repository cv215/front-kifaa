import { Component, DestroyRef, ElementRef, afterNextRender, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { RouterLink } from '@angular/router';
import { environment } from '../../../environments/environment';
import { FcfaPipe, TranslatePipe } from '../../shared/pipes';
import { IconComponent } from '../../shared/icon';
import { RevealDirective } from '../../shared/reveal';
import { TouchFocusDirective, touchParallax } from '../../shared/touch-motion';

interface Rule { category: string; status: string; }
interface Simulation { ratePercent: number; amount: number; payerFee: number; payerTotal: number; }

const EXAMPLE_AMOUNT = 100000;

/** Accueil (maquette Figma « Accueil »). L'exemple chiffré utilise la vraie règle de commission active. */
@Component({
  selector: 'kf-home',
  imports: [RouterLink, TranslatePipe, FcfaPipe, IconComponent, RevealDirective, TouchFocusDirective],
  template: `
    <!-- ===== Accroche ===== -->
    <section class="hero" (pointermove)="tilt($event)" (pointerleave)="$event.pointerType === 'mouse' && resetTilt()">
      <span class="aurora a1" aria-hidden="true"></span>
      <span class="aurora a2" aria-hidden="true"></span>
      <div class="container hero-grid">
        <div class="hero-text">
          <span class="tag in" style="--i:0"><span class="live-dot" aria-hidden="true"></span>{{ 'site.home.tag' | t }}</span>
          <h1 class="in" style="--i:1">{{ 'site.home.titleA' | t }} <em>{{ 'site.home.titleB' | t }}</em> {{ 'site.home.titleC' | t }}</h1>
          <p class="lead in" style="--i:2">{{ 'site.home.lead1' | t }}<br>{{ 'site.home.lead2' | t }}</p>
          <div class="page-actions in" style="--i:3">
            <a routerLink="/register" class="btn btn-primary btn-lg shine">{{ 'site.home.ctaSecure' | t }} <kf-icon name="arrowRight" [size]="18" [stroke]="2.2" /></a>
            <a routerLink="/how-it-works" class="btn btn-ghost btn-lg">{{ 'site.home.ctaDiscover' | t }}</a>
          </div>
          <ul class="promise">
            <li class="in" style="--i:4"><kf-icon name="tick" [size]="16" [stroke]="2.6" />{{ 'site.home.p1' | t }}</li>
            <li class="in" style="--i:4.4"><kf-icon name="tick" [size]="16" [stroke]="2.6" />{{ 'site.home.p2' | t }}</li>
            <li class="in" style="--i:4.8"><kf-icon name="tick" [size]="16" [stroke]="2.6" />{{ 'site.home.p3' | t }}</li>
          </ul>
        </div>

        <div class="example-wrap" [style.--mx]="mx()" [style.--my]="my()">
          <div class="photo-frame">
            <img class="hero-photo" src="photos/hero-client.webp" alt="" width="900" height="1100" fetchpriority="high">
          </div>
          <aside class="example" [attr.aria-label]="'site.home.exampleTitle' | t">
            <div class="ex-head">
              <span class="ex-label">{{ 'site.home.exampleTitle' | t }}</span>
              <span class="tag">{{ 'site.home.example' | t }}</span>
            </div>
            <p class="ex-amount">{{ (shown() | fcfa).replace(" FCFA", "") }}</p>
            <p class="ex-sub">FCFA · {{ 'site.home.agreed' | t }}</p>
            <div class="ex-card">
              <strong>{{ 'site.home.everyone' | t }}</strong>
              <div class="kv-line"><span>{{ 'site.home.purchase' | t }}</span><span>{{ amount | fcfa }}</span></div>
              @if (sim(); as s) {
                <div class="kv-line"><span>{{ 'site.home.clientShare' | t }}</span><span>{{ s.payerFee | fcfa }}</span></div>
                <div class="kv-line total"><span>{{ 'site.home.clientTotal' | t }}</span><span>{{ s.payerTotal | fcfa }}</span></div>
                <p class="ex-foot">{{ 'site.home.exampleFoot' | t: { rate: s.ratePercent } }}</p>
              } @else {
                <p class="ex-foot">{{ 'site.home.exampleNoRate' | t }}</p>
              }
            </div>
            <ol class="ex-steps">
              <li class="done"><span class="dot"><kf-icon name="tick" [size]="12" [stroke]="3" /></span>{{ 'site.home.ex1' | t }}</li>
              <li class="done"><span class="dot"><kf-icon name="tick" [size]="12" [stroke]="3" /></span>{{ 'site.home.ex2' | t }}</li>
              <li class="next"><span class="dot">03</span>{{ 'site.home.ex3' | t }}</li>
            </ol>
          </aside>
          <div class="float-badge" aria-hidden="true">
            <span class="fb-icon"><kf-icon name="shield" [size]="20" [stroke]="2" /></span>
            <span><strong>{{ 'site.home.badgeTitle' | t }}</strong><small>{{ 'site.home.badgeSub' | t }}</small></span>
          </div>
        </div>
      </div>
    </section>

    <!-- ===== Garanties ===== -->
    <section class="assurance">
      <ul class="container">
        <li kfReveal [rvDelay]="0"><kf-icon name="idCard" [size]="20" />{{ 'site.home.a1' | t }}</li>
        <li kfReveal [rvDelay]="90"><kf-icon name="handshake" [size]="20" />{{ 'site.home.a2' | t }}</li>
        <li kfReveal [rvDelay]="180"><kf-icon name="receipt" [size]="20" />{{ 'site.home.a3' | t }}</li>
        <li kfReveal [rvDelay]="270"><kf-icon name="headphones" [size]="20" />{{ 'site.home.a4' | t }}</li>
      </ul>
    </section>

    <!-- ===== Comment ça marche ===== -->
    <section class="band how-band">
      <div class="container">
        <div class="section-head" kfReveal>
          <div>
            <span class="tag">{{ 'site.home.howTag' | t }}</span>
            <h2 class="section-title">{{ 'site.home.howTitle' | t }}</h2>
          </div>
          <a routerLink="/how-it-works" class="link-strong">{{ 'site.home.howMore' | t }} →</a>
        </div>
        <ol class="flow">
          @for (st of steps; track st.n; let i = $index) {
            <li class="card lift" kfTouchFocus kfReveal [rvDelay]="i * 140">
              <span class="flow-icon"><kf-icon [name]="st.icon" [size]="22" /></span>
              <span class="eyebrow">{{ 'site.home.step' + st.n + 'Tag' | t }}</span>
              <h3>{{ 'site.home.step' + st.n + 'Title' | t }}</h3>
              <p class="muted">{{ 'site.home.step' + st.n + 'Text' | t }}</p>
            </li>
          }
        </ol>
      </div>
    </section>

    <!-- ===== Profils ===== -->
    <section class="band band-soft profiles-band">
      <div class="container">
        <h2 class="section-title" kfReveal>{{ 'site.home.profilesTitle' | t }}</h2>
        <div class="grid grid-3">
          @for (p of profiles; track p.key; let i = $index) {
            <a routerLink="/register" class="card lift profile" kfTouchFocus kfReveal="zoom" [rvDelay]="i * 140">
              <img [src]="'photos/profile-' + p.photo + '.webp'" alt="" width="800" height="520" loading="lazy">
              <div class="profile-body">
                <span class="flow-icon"><kf-icon [name]="p.icon" [size]="22" /></span>
                <h3>{{ 'site.home.' + p.key + 'Title' | t }}</h3>
                <p class="muted">{{ 'site.home.' + p.key + 'Text' | t }}</p>
                <span class="link-strong">{{ 'site.home.start' | t }} →</span>
              </div>
            </a>
          }
        </div>
      </div>
    </section>

    <!-- ===== Confiance ===== -->
    <section class="band band-dark trust">
      <div class="container split">
        <div>
          <div kfReveal="left">
            <span class="tag tag-solid">{{ 'site.home.trustTag' | t }}</span>
            <h2 class="section-title">{{ 'site.home.trustTitle1' | t }}<br>{{ 'site.home.trustTitle2' | t }}</h2>
            <p>{{ 'site.home.trustText' | t }}</p>
            <a routerLink="/security" class="btn btn-ghost on-dark">{{ 'site.how.securityLink' | t }}</a>
          </div>
          <div class="trust-frame" kfReveal="zoom" [rvDelay]="150">
            <img class="trust-photo" src="photos/trust-handshake.webp" alt="" width="1000" height="640" loading="lazy">
          </div>
        </div>
        <dl class="trust-list">
          @for (i of [1, 2, 3]; track i) {
            <div kfTouchFocus kfReveal="right" [rvDelay]="(i - 1) * 150">
              <span class="t-icon"><kf-icon [name]="trustIcons[i - 1]" [size]="20" /></span>
              <span><dt>{{ 'site.home.t' + i + 'Title' | t }}</dt><dd>{{ 'site.home.t' + i + 'Text' | t }}</dd></span>
            </div>
          }
        </dl>
      </div>
    </section>

    <!-- ===== Témoignages (fictifs, signalés comme tels) ===== -->
    <section class="band testi">
      <span class="testi-blob b1" aria-hidden="true"></span>
      <span class="testi-blob b2" aria-hidden="true"></span>
      <div class="container">
        <div class="testi-head" kfReveal>
          <span class="tag">{{ 'site.home.testiTag' | t }}</span>
          <h2 class="section-title">{{ 'site.home.testiTitle' | t }}</h2>
          <p class="muted">{{ 'site.home.testiSub' | t }}</p>
        </div>
        <div class="testi-grid">
          @for (q of testimonials; track q.n; let i = $index) {
            <figure class="testi-card" [class.featured]="i === 1" kfTouchFocus kfReveal [rvDelay]="i * 140">
              <span class="q-mark" aria-hidden="true">“</span>
              <blockquote>{{ 'site.home.testi' + q.n + 'Text' | t }}</blockquote>
              <figcaption>
                <span [class]="'avatar ' + q.tone" aria-hidden="true">{{ q.initials }}</span>
                <span class="who"><strong>{{ 'site.home.testi' + q.n + 'Name' | t }}</strong><small>{{ 'site.home.testi' + q.n + 'Place' | t }}</small></span>
                <span class="role"><kf-icon [name]="q.icon" [size]="14" />{{ 'site.home.testi' + q.n + 'Role' | t }}</span>
              </figcaption>
            </figure>
          }
        </div>
        <p class="testi-note">{{ 'site.home.testiNote' | t }}</p>
      </div>
    </section>

    <!-- ===== FAQ ===== -->
    <section class="band faq-band">
      <div class="container faq-grid">
        <div kfReveal>
          <h2 class="section-title">{{ 'site.home.faqTitle' | t }}</h2>
          <p class="muted">{{ 'site.faqIntro' | t }}</p>
          <a routerLink="/faq" class="link-strong">{{ 'site.home.allFaq' | t }} →</a>
        </div>
        <div class="faq-list">
          @for (i of [1, 2, 3]; track i) {
            <details [open]="i === 1" kfReveal [rvDelay]="i * 110"><summary>{{ 'faq.q' + i | t }}</summary><p class="muted">{{ 'faq.a' + i | t }}</p></details>
          }
        </div>
      </div>
    </section>

    <!-- ===== Appel final ===== -->
    <section class="cta-wrap">
      <div class="container">
        <div class="cta-band" kfReveal="zoom">
          <div>
            <h2>{{ 'site.home.ctaBand' | t }}</h2>
            <p>{{ 'site.home.ctaBandSub' | t }}</p>
          </div>
          <div class="page-actions">
            <a routerLink="/register" class="btn btn-primary btn-lg shine">{{ 'home.ctaRegister' | t }} <kf-icon name="arrowRight" [size]="18" [stroke]="2.2" /></a>
            <a routerLink="/pricing" class="btn btn-ghost btn-lg on-dark">{{ 'site.home.seePricing' | t }}</a>
          </div>
        </div>
      </div>
    </section>
  `,
  styles: `
    /* Accroche */
    .hero { position: relative; overflow: hidden; padding: clamp(2.6rem, 5vw, 4.2rem) 0 clamp(3rem, 6vw, 4.8rem);
      background: var(--home-hero-bg); }
    .hero::before { content: ""; position: absolute; inset: 0; pointer-events: none;
      background-image: var(--home-hero-pattern); background-size: var(--home-hero-pattern-size);
      mask-image: var(--home-hero-pattern-mask); opacity: .9; }
    .hero > .container { position: relative; min-height: 0; padding-top: 0; padding-bottom: 0; }
    .hero-grid { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.12fr); gap: clamp(2rem, 4vw, 4rem); align-items: center; }
    .hero h1 { font-size: clamp(2.1rem, 3.6vw, 3.2rem); line-height: 1.06; margin: 1.5rem 0 1.3rem; }
    .hero h1 em { font-style: normal; color: var(--brand); }
    .lead { font-size: 1.1rem; color: var(--ink-600); margin: 0 0 1.8rem; line-height: 1.6; }
    .promise { list-style: none; padding: 0; margin: 1.6rem 0 0; display: flex; flex-wrap: wrap; gap: .5rem 1.4rem; }
    .promise li { display: inline-flex; align-items: center; gap: .4rem; font-size: .85rem; color: var(--ink-800); }
    .promise kf-icon { color: var(--brand); }

    .example-wrap { position: relative; min-height: 610px; }
    .photo-frame { width: 60%; border-radius: 22px; overflow: hidden; box-shadow: 0 30px 60px -30px rgba(16, 45, 54, .45);
      translate: calc(var(--mx, 0) * -8px) calc(var(--my, 0) * -8px); transition: translate .7s var(--ease-out);
      animation: kf-unveil 1.3s var(--ease-out) .2s both; }
    .hero-photo { display: block; width: 100%; height: auto; aspect-ratio: 3 / 4; object-fit: cover; object-position: 50% 25%;
      animation: kf-settle 2s var(--ease-out) .2s both; }
    .example-wrap .example { position: absolute; right: 0; top: 2.6rem; width: max(300px, 47%); }
    .example { padding: 1.3rem; border-radius: 18px; color: #fff;
      background: radial-gradient(80% 60% at 100% 0%, rgba(42, 174, 140, .28), transparent 70%), var(--deep);
      box-shadow: 0 30px 60px -28px rgba(16, 45, 54, .55); }
    .ex-head { display: flex; justify-content: space-between; align-items: center; }
    .ex-head .tag { background: var(--brand); color: var(--on-brand); }
    .ex-label { font-size: .66rem; font-weight: 600; text-transform: uppercase; letter-spacing: .04em; }
    .ex-amount { font-family: var(--font-display); font-weight: 800; font-size: clamp(2rem, 3vw, 2.5rem); margin: 1rem 0 .2rem; letter-spacing: -.02em; }
    .ex-sub { font-size: .78rem; margin: 0 0 1.2rem; color: var(--on-dark); }
    .ex-card { background: var(--surface); color: var(--ink-900); border-radius: 10px; padding: 1.1rem; display: flex; flex-direction: column; gap: .7rem; }
    .ex-card strong { font-size: .95rem; }
    .kv-line { display: flex; justify-content: space-between; gap: 1rem; font-size: .8rem; color: var(--ink-600); }
    .kv-line span:last-child { color: var(--ink-900); white-space: nowrap; font-variant-numeric: tabular-nums; }
    .kv-line.total { border-top: 1px solid var(--line); padding-top: .8rem; }
    .kv-line.total span:last-child { color: var(--brand); font-weight: 700; }
    .ex-foot { font-size: .68rem; color: var(--ink-600); margin: 0; line-height: 1.5; }
    .ex-steps { list-style: none; margin: 1.3rem 0 0; padding: 0; display: flex; flex-direction: column; gap: .75rem; font-size: .82rem; }
    .ex-steps li { display: flex; align-items: center; gap: .7rem; }
    .ex-steps .dot { width: 22px; height: 22px; border-radius: 50%; display: grid; place-items: center; flex: none; font-size: .62rem; font-weight: 700; }
    .ex-steps .done .dot { background: #2AAE8C; color: #062019; }
    .ex-steps .next .dot { border: 1px dashed #8FD9C2; color: #8FD9C2; }
    .ex-steps .next { color: var(--on-dark); }
    .float-badge { position: absolute; left: -1.4rem; bottom: 1.4rem; display: flex; align-items: center; gap: .7rem; padding: .75rem 1rem .75rem .75rem;
      background: var(--surface); border: 1px solid var(--line); border-radius: 12px; box-shadow: 0 18px 40px -16px rgba(16, 45, 54, .35); }
    .fb-icon { width: 38px; height: 38px; border-radius: 10px; display: grid; place-items: center; background: var(--brand-50); color: var(--brand); }
    .float-badge span:last-child { display: flex; flex-direction: column; line-height: 1.3; }
    .float-badge strong { font-size: .85rem; color: var(--ink-900); }
    .float-badge small { font-size: .72rem; color: var(--ink-600); }

    /* Garanties */
    .assurance { background: var(--home-assure-bg); }
    .how-band { background: var(--home-how-bg); }
    .profiles-band { background: var(--home-profiles-bg); }
    .faq-band { background: var(--home-faq-bg); }
    .flow .card, .profile { box-shadow: var(--home-card-shadow); }

    /* Témoignages */
    .testi { position: relative; overflow: hidden; background: var(--home-testi-bg); }
    .testi > .container { position: relative; }
    .testi-blob { position: absolute; border-radius: 50%; filter: blur(80px); pointer-events: none; opacity: .5; }
    .testi-blob.b1 { width: 440px; height: 440px; left: -140px; top: 8%; background: color-mix(in srgb, var(--brand) 30%, transparent);
      animation: kf-drift2 20s ease-in-out infinite alternate; }
    .testi-blob.b2 { width: 400px; height: 400px; right: -140px; top: 28%; background: color-mix(in srgb, #6C93E6 26%, transparent);
      animation: kf-drift1 24s ease-in-out infinite alternate; }
    .testi-head { text-align: center; max-width: 640px; margin: 0 auto 2.8rem; }
    .testi-head .section-title { margin: .9rem 0 .6rem; }
    .testi-head .muted { margin: 0; }
    .testi-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 1.3rem; align-items: stretch; }
    .testi-card { position: relative; margin: 0; display: flex; flex-direction: column; gap: 1.2rem; padding: 2rem 1.6rem 1.5rem; border-radius: 18px;
      background: color-mix(in srgb, var(--surface) 84%, transparent); -webkit-backdrop-filter: blur(12px); backdrop-filter: blur(12px);
      border: 1px solid var(--line); box-shadow: 0 26px 50px -34px rgba(16, 45, 54, .4);
      transition: transform .3s ease, box-shadow .3s ease, opacity .9s var(--ease-out) var(--rd, 0ms), translate .9s var(--ease-out) var(--rd, 0ms); }
    .testi-card:hover, .testi-card.t-focus { transform: translateY(-4px); box-shadow: 0 32px 60px -30px rgba(16, 45, 54, .42); }
    .testi-card.featured { background: radial-gradient(90% 70% at 100% 0%, rgba(42, 174, 140, .3), transparent 70%), var(--deep);
      border-color: transparent; transform: translateY(-14px); box-shadow: 0 34px 60px -28px rgba(16, 45, 54, .6); }
    .testi-card.featured:hover, .testi-card.featured.t-focus { transform: translateY(-18px); }
    .q-mark { font-family: var(--font-display); font-weight: 800; font-size: 4.4rem; line-height: 1; height: 2.2rem; color: var(--brand); opacity: .9; }
    .featured .q-mark { color: #8FD9C2; }
    .testi-card blockquote { margin: 0; flex: 1; font-size: 1rem; line-height: 1.65; color: var(--ink-800); }
    .featured blockquote { color: #E4F0EC; }
    .testi-card figcaption { display: flex; align-items: center; gap: .8rem; padding-top: 1.2rem; border-top: 1px solid var(--line); }
    .featured figcaption { border-color: rgba(255, 255, 255, .12); }
    .avatar { width: 44px; height: 44px; border-radius: 50%; display: grid; place-items: center; flex: none; font-weight: 700; font-size: .85rem; color: #fff;
      box-shadow: 0 0 0 3px var(--surface); }
    .featured .avatar { box-shadow: 0 0 0 3px rgba(255, 255, 255, .12); }
    .avatar.t1 { background: linear-gradient(135deg, #2AAE8C, #087F68); }
    .avatar.t2 { background: linear-gradient(135deg, #6C93E6, #3E63B8); }
    .avatar.t3 { background: linear-gradient(135deg, #D98A3A, #A65A1C); }
    .who { display: flex; flex-direction: column; line-height: 1.3; min-width: 0; }
    .who strong { font-size: .92rem; color: var(--ink-900); }
    .who small { font-size: .76rem; color: var(--ink-600); }
    .featured .who strong { color: #fff; }
    .featured .who small { color: var(--on-dark); }
    .role { margin-left: auto; display: inline-flex; align-items: center; gap: .3rem; padding: .3rem .55rem; border-radius: 6px;
      font-size: .7rem; font-weight: 600; background: var(--brand-50); color: var(--brand); white-space: nowrap; }
    .featured .role { background: rgba(42, 174, 140, .22); color: #8FD9C2; }
    .testi-note { text-align: center; margin: 2rem 0 0; font-size: .75rem; color: var(--ink-600); }
    @media (max-width: 960px) { .testi-grid { grid-template-columns: minmax(0, 1fr); } .testi-card.featured, .testi-card.featured:hover, .testi-card.featured.t-focus { transform: none; } }
    .assurance ul { list-style: none; margin: 0 auto; min-height: 0; padding-top: 1.3rem; padding-bottom: 1.3rem;
      display: grid; grid-template-columns: repeat(4, 1fr); gap: 1rem; }
    .assurance li { display: flex; align-items: center; gap: .6rem; color: var(--brand); font-size: .86rem; font-weight: 600; }

    /* Sections */
    .section-head { display: flex; justify-content: space-between; align-items: flex-end; gap: 1rem; flex-wrap: wrap; margin-bottom: 1.4rem; }
    .section-head .section-title { margin-bottom: 0; }
    .flow { list-style: none; padding: 0; margin: 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 1rem; counter-reset: none; }
    .flow .card { margin: 0; position: relative; }
    .flow .card:not(:last-child)::after { content: ""; position: absolute; top: 2.55rem; right: -1rem; width: 1rem; border-top: 2px dashed color-mix(in srgb, var(--brand) 45%, transparent); }
    .flow-icon { width: 44px; height: 44px; border-radius: 12px; display: grid; place-items: center; background: var(--brand-50); color: var(--brand); margin-bottom: 1rem; }
    .card h3 { font-size: 1.12rem; margin: .4rem 0 .7rem; }
    .card p { margin: 0; font-size: .9rem; line-height: 1.6; }
    .lift { transition: transform .25s ease, box-shadow .25s ease, border-color .25s ease,
      opacity .9s var(--ease-out) var(--rd, 0ms), translate .9s var(--ease-out) var(--rd, 0ms), scale .9s var(--ease-out) var(--rd, 0ms); }
    .lift:hover, .lift.t-focus { transform: translateY(-3px); border-color: color-mix(in srgb, var(--brand) 40%, var(--line)); box-shadow: 0 18px 36px -22px rgba(16, 45, 54, .35); }
    .profile { display: flex; flex-direction: column; text-decoration: none; color: inherit; margin: 0; padding: 0; overflow: hidden; }
    .profile img { display: block; width: 100%; aspect-ratio: 16 / 10; height: auto; object-fit: cover;
      transform: scale(1.14); transition: transform 1.4s var(--ease-out) var(--rd, 0ms); }
    .profile.rv-in img { transform: scale(1); }
    .profile.rv-in:hover img, .profile.rv-in.t-focus img { transform: scale(1.05); transition-duration: .6s; transition-delay: 0s; }
    .profile-body { position: relative; display: flex; flex-direction: column; flex: 1; padding: 0 1.5rem 1.5rem; background: var(--surface); }
    .profile-body .flow-icon { margin-top: -22px; box-shadow: 0 0 0 4px var(--surface); }
    .profile p { flex: 1; margin-bottom: 1.1rem; }
    .trust-frame { margin-top: 2rem; border-radius: 16px; overflow: hidden; border: 1px solid rgba(255, 255, 255, .1); }
    .trust-photo { display: block; width: 100%; height: auto; aspect-ratio: 25 / 16; object-fit: cover;
      transform: scale(1.12); transition: transform 1.6s var(--ease-out) .15s; }
    .trust-frame.rv-in .trust-photo { transform: scale(1); }

    /* Confiance */
    .trust { background: radial-gradient(60% 80% at 100% 100%, rgba(42, 174, 140, .2), transparent 70%), var(--deep); }
    .trust p { color: var(--on-dark); margin: 0 0 1.5rem; }
    .trust-list { display: flex; flex-direction: column; gap: 1rem; margin: 0; }
    .trust-list > div { display: flex; gap: 1rem; padding: 1.1rem 1.2rem; border-radius: 12px; background: rgba(255, 255, 255, .05); border: 1px solid rgba(255, 255, 255, .09); }
    .t-icon { width: 40px; height: 40px; border-radius: 10px; display: grid; place-items: center; flex: none; background: rgba(42, 174, 140, .18); color: #8FD9C2; }
    .trust-list dt { font-weight: 600; color: #fff; margin-bottom: .35rem; }
    .trust-list dd { margin: 0; font-size: .85rem; color: var(--on-dark); line-height: 1.55; }
    .btn.on-dark { background: transparent; color: #fff; border-color: rgba(255, 255, 255, .3); }
    .btn.on-dark:hover { border-color: #fff; }

    /* FAQ */
    .faq-grid { display: grid; grid-template-columns: minmax(0, .8fr) minmax(0, 1.4fr); gap: 2.5rem; }
    .faq-grid .muted { margin: 0 0 1.2rem; }
    .faq-list { border-top: 1px solid var(--line); }

    /* Appel final */
    .cta-wrap { padding: 0 0 clamp(2.6rem, 5vw, 4rem); background: var(--home-faq-bg); }
    .cta-wrap > .container { min-height: 0; padding-top: 0; padding-bottom: 0; }
    .cta-band { display: flex; align-items: center; justify-content: space-between; gap: 1.5rem 2.5rem; flex-wrap: wrap;
      padding: clamp(1.8rem, 4vw, 3rem); border-radius: 20px; color: #fff;
      background: radial-gradient(70% 120% at 100% 0%, rgba(42, 174, 140, .35), transparent 65%), var(--deep); }
    .cta-band h2 { margin: 0 0 .5rem; color: #fff; font-family: var(--font-display); font-weight: 700; font-size: clamp(1.4rem, 2.6vw, 2rem); }
    .cta-band p { margin: 0; color: var(--on-dark); }
    .cta-band .page-actions { margin: 0; }

    @media (max-width: 960px) {
      .hero-grid, .faq-grid { grid-template-columns: minmax(0, 1fr); }
      .assurance ul { grid-template-columns: repeat(2, 1fr); }
      .flow { grid-template-columns: minmax(0, 1fr); }
      .flow .card::after { display: none; }
    }
    @media (max-width: 960px) {
      .example-wrap { min-height: 0; max-width: 560px; }
      .photo-frame { width: 100%; }
      .hero-photo { aspect-ratio: 4 / 3; object-position: 50% 20%; }
      .example-wrap .example { position: relative; top: auto; width: auto; margin: -4.5rem 1rem 0; }
      .float-badge { left: 1rem; top: 1rem; bottom: auto; }
    }
    @media (max-width: 520px) {
      .assurance ul { grid-template-columns: minmax(0, 1fr); }
    }
    /* ===== Animations ===== */
    @keyframes kf-rise { from { opacity: 0; transform: translateY(26px); filter: blur(8px); } to { opacity: 1; transform: none; filter: none; } }
    @keyframes kf-rise-s { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: none; } }
    @keyframes kf-unveil { from { clip-path: inset(100% 0 0 0 round 22px); } to { clip-path: inset(0 0 0 0 round 22px); } }
    @keyframes kf-settle { from { transform: scale(1.2); } to { transform: scale(1); } }
    @keyframes kf-card-in { from { opacity: 0; transform: translateX(70px) rotate(3deg) scale(.95); } to { opacity: 1; transform: none; } }
    @keyframes kf-pop { from { transform: scale(0); } to { transform: scale(1); } }
    @keyframes kf-pop-in { from { opacity: 0; transform: scale(.6) translateY(24px); } to { opacity: 1; transform: none; } }
    @keyframes kf-bob { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-9px); } }
    @keyframes kf-ring { 0% { transform: scale(.75); opacity: .9; } 100% { transform: scale(1.6); opacity: 0; } }
    @keyframes kf-ping { 0% { box-shadow: 0 0 0 0 color-mix(in srgb, var(--brand) 55%, transparent); } 80%, 100% { box-shadow: 0 0 0 9px transparent; } }
    @keyframes kf-sheen { 0% { background-position: 100% 0; } 55%, 100% { background-position: 0% 0; } }
    @keyframes kf-draw { to { transform: scaleX(1); } }
    @keyframes kf-shine { 0% { transform: translateX(-130%); } 30%, 100% { transform: translateX(130%); } }
    @keyframes kf-drift1 { to { transform: translate(-150px, 100px) scale(1.18); } }
    @keyframes kf-drift2 { to { transform: translate(170px, -90px) scale(.88); } }
    @keyframes kf-spin { to { transform: rotate(1turn); } }

    /* Accroche : entrée en cascade */
    .hero-text .in { animation: kf-rise .95s var(--ease-out) both; animation-delay: calc(var(--i) * 110ms + 60ms); }
    .live-dot { display: inline-block; width: 7px; height: 7px; border-radius: 50%; background: var(--brand); margin-right: .5rem;
      vertical-align: middle; position: relative; top: -1px; animation: kf-ping 2.2s ease-out infinite; }
    .hero h1 em { position: relative; color: transparent; -webkit-background-clip: text; background-clip: text;
      background-image: linear-gradient(100deg, var(--brand) 0%, var(--brand) 38%, #7FE0C4 50%, var(--brand) 62%, var(--brand) 100%);
      background-size: 260% 100%; background-position: 100% 0; animation: kf-sheen 5.5s ease-in-out 1.4s infinite; }
    .hero h1 em::after { content: ""; position: absolute; left: 0; right: 0; bottom: -.04em; height: .09em; border-radius: 4px;
      background: color-mix(in srgb, var(--brand) 45%, transparent); transform: scaleX(0); transform-origin: left;
      animation: kf-draw 1.1s var(--ease-out) 1.1s forwards; }

    /* Halo d’arrière-plan */
    .aurora { position: absolute; border-radius: 50%; filter: blur(80px); pointer-events: none; opacity: .5; will-change: transform; }
    .a1 { width: 540px; height: 540px; right: -140px; top: -160px; background: color-mix(in srgb, var(--brand) 38%, transparent);
      animation: kf-drift1 18s ease-in-out infinite alternate; }
    .a2 { width: 440px; height: 440px; left: 28%; bottom: -240px; background: color-mix(in srgb, #6C93E6 26%, transparent);
      animation: kf-drift2 22s ease-in-out infinite alternate; }

    /* Carte d’exemple, badge et parallaxe */
    .example-wrap .example { animation: kf-card-in 1.15s var(--ease-out) .5s both;
      translate: calc(var(--mx, 0) * 14px) calc(var(--my, 0) * 14px); transition: translate .7s var(--ease-out); }
    .ex-amount { font-variant-numeric: tabular-nums; }
    .ex-steps li { animation: kf-rise-s .6s var(--ease-out) both; }
    .ex-steps li:nth-child(1) { animation-delay: 1.25s; }
    .ex-steps li:nth-child(2) { animation-delay: 1.5s; }
    .ex-steps li:nth-child(3) { animation-delay: 1.75s; }
    .ex-steps .done .dot { animation: kf-pop .55s cubic-bezier(.34, 1.56, .64, 1) both; }
    .ex-steps li:nth-child(1) .dot { animation-delay: 1.4s; }
    .ex-steps li:nth-child(2) .dot { animation-delay: 1.65s; }
    .ex-steps .next .dot { position: relative; }
    .ex-steps .next .dot::after { content: ""; position: absolute; inset: -5px; border-radius: 50%; border: 1px solid #8FD9C2; opacity: 0;
      animation: kf-ring 2.2s ease-out 2.2s infinite; }
    .float-badge { animation: kf-pop-in .8s cubic-bezier(.34, 1.56, .64, 1) .95s both, kf-bob 5.5s ease-in-out 1.75s infinite;
      translate: calc(var(--mx, 0) * 22px) calc(var(--my, 0) * 22px); transition: translate .7s var(--ease-out); }

    /* Boutons : reflet lumineux */
    .shine { position: relative; overflow: hidden; isolation: isolate; }
    .shine::after { content: ""; position: absolute; inset: 0; pointer-events: none; transform: translateX(-130%);
      background: linear-gradient(110deg, transparent 30%, rgba(255, 255, 255, .42) 50%, transparent 70%); animation: kf-shine 5s ease-in-out 2.6s infinite; }
    .btn-primary kf-icon { transition: translate .25s var(--ease-out); }
    .btn-primary:hover kf-icon { translate: 4px 0; }

    /* Étapes : connecteurs qui se dessinent, icônes qui rebondissent */
    .flow .card:not(:last-child)::after { transform: scaleX(0); transform-origin: left; transition: transform .8s var(--ease-out) calc(var(--rd, 0ms) + 450ms); }
    .flow .card.rv-in:not(:last-child)::after { transform: scaleX(1); }
    .flow .card.rv-in .flow-icon { animation: kf-pop .6s cubic-bezier(.34, 1.56, .64, 1) calc(var(--rd, 0ms) + 200ms) both; }
    .flow-icon { transition: background .25s ease, color .25s ease; }
    .lift:hover .flow-icon, .lift.t-focus .flow-icon { background: var(--brand); color: var(--on-brand); }
    .trust-list > div { transition: background .25s ease, border-color .25s ease, opacity .9s var(--ease-out) var(--rd, 0ms), translate .9s var(--ease-out) var(--rd, 0ms); }
    .trust-list > div:hover, .trust-list > div.t-focus { background: rgba(255, 255, 255, .08); border-color: rgba(143, 217, 194, .35); }

    /* Bandeau final : lumière tournante */
    .cta-band { position: relative; overflow: hidden; isolation: isolate; }
    .cta-band::before { content: ""; position: absolute; inset: -60%; z-index: -1; pointer-events: none;
      background: conic-gradient(from 0deg, transparent 0 68%, rgba(143, 217, 194, .2) 80%, transparent 92%); animation: kf-spin 16s linear infinite; }

    @media (prefers-reduced-motion: reduce) {
      .hero *, .hero *::before, .hero *::after, .aurora, .testi-blob, .shine::after, .cta-band::before, .flow-icon { animation: none !important; }
      .photo-frame, .example-wrap .example, .float-badge { translate: none !important; }
      .lift, .lift:hover, .lift.t-focus, .profile img, .profile.rv-in:hover img, .profile.rv-in.t-focus img, .trust-photo { transition: none; transform: none; }
      .flow .card:not(:last-child)::after { transform: none; transition: none; }
    }
  `
})
export class HomePage {
  readonly amount = EXAMPLE_AMOUNT;
  readonly sim = signal<Simulation | null>(null);
  readonly steps = [{ n: 1, icon: 'handshake' }, { n: 2, icon: 'truck' }, { n: 3, icon: 'check' }];
  readonly profiles = [{ key: 'client', icon: 'user', photo: 'client' }, { key: 'supplier', icon: 'store', photo: 'supplier' }, { key: 'business', icon: 'building', photo: 'business' }];
  readonly trustIcons = ['shield', 'receipt', 'handshake'];
  /** Témoignages fictifs (pas de photo de personne réelle) : initiales et rôle. */
  readonly testimonials = [
    { n: 1, initials: 'AM', tone: 't1', icon: 'user' },
    { n: 2, initials: 'PN', tone: 't2', icon: 'store' },
    { n: 3, initials: 'BD', tone: 't3', icon: 'building' }
  ];

  /** Montant affiché : compte de 0 jusqu'au montant d'exemple à l'arrivée sur la page. */
  readonly shown = signal(0);
  /** Position du pointeur dans l'accroche (-1 → 1), pour la parallaxe de la photo et des cartes. */
  readonly mx = signal(0);
  readonly my = signal(0);
  private reduced = false;

  constructor() {
    const destroyRef = inject(DestroyRef);
    // Téléphones et tablettes : la parallaxe suit le gyroscope, le défilement et le toucher.
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    touchParallax(() => host.querySelector<HTMLElement>('.hero'), (x, y) => { this.mx.set(x); this.my.set(y); });
    afterNextRender(() => {
      this.reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
      if (this.reduced) { this.shown.set(EXAMPLE_AMOUNT); return; }
      const delay = 900, duration = 1700;
      let start = 0, frame = 0;
      const step = (now: number) => {
        if (!start) { start = now; }
        const p = Math.min(1, Math.max(0, (now - start - delay) / duration));
        const eased = 1 - Math.pow(1 - p, 4);
        this.shown.set(p >= 1 ? EXAMPLE_AMOUNT : Math.round(EXAMPLE_AMOUNT * eased / 100) * 100);
        if (p < 1) { frame = requestAnimationFrame(step); }
      };
      frame = requestAnimationFrame(step);
      destroyRef.onDestroy(() => cancelAnimationFrame(frame));
    });

    const http = inject(HttpClient);
    http.get<Rule[]>(`${environment.apiBase}/public/commission-rules`).subscribe({
      next: rules => {
        const active = rules.find(r => r.status === 'ACTIVE');
        if (!active) { return; }
        http.post<Simulation>(`${environment.apiBase}/public/fees/simulate`, { category: active.category, amount: EXAMPLE_AMOUNT })
          .subscribe({ next: s => this.sim.set(s), error: () => {} });
      },
      error: () => {}
    });
  }

  /** Parallaxe douce (souris uniquement, écrans larges). */
  tilt(e: PointerEvent): void {
    if (this.reduced || e.pointerType !== 'mouse' || window.innerWidth < 960) { return; }
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    this.mx.set(+(((e.clientX - r.left) / r.width - .5) * 2).toFixed(3));
    this.my.set(+(((e.clientY - r.top) / r.height - .5) * 2).toFixed(3));
  }

  resetTilt(): void { this.mx.set(0); this.my.set(0); }
}
