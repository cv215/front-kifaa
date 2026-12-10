import { Component, DestroyRef, ElementRef, afterNextRender, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { GuestChatComponent } from '../../shared/guest-chat';
import { TranslatePipe } from '../../shared/pipes';
import { IconComponent } from '../../shared/icon';
import { PageHero } from '../../shared/page-hero';
import { RevealDirective } from '../../shared/reveal';
import { SpotlightDirective } from '../../shared/spotlight';
import { TouchFocusDirective } from '../../shared/touch-motion';
import { ShieldRender } from '../../shared/shield-render';
import { I18nService } from '../../core/i18n.service';
import { SessionService } from '../../core/session.service';
import { environment } from '../../../environments/environment';

/* =====================================================================================
 * Fonctionnement : en-tête illustré, parcours en 7 étapes piloté par le défilement,
 * modes de livraison, rappel « un accord se valide à deux ».
 * ===================================================================================== */
@Component({
  selector: 'kf-how',
  imports: [RouterLink, TranslatePipe, IconComponent, PageHero, RevealDirective, SpotlightDirective],
  template: `
    <kf-page-hero photo="photos/page-how.webp">
      <span class="tag"><span class="live-dot" aria-hidden="true"></span>{{ 'site.how.tag' | t }}</span>
      <h1>{{ 'site.how.titleA' | t }} <em>{{ 'site.how.titleB' | t }}</em></h1>
      <p class="intro">{{ 'site.how.intro' | t }}</p>
      <div class="page-actions hero-actions">
        <a routerLink="/register" class="btn btn-primary btn-lg">{{ 'home.ctaRegister' | t }} <kf-icon name="arrowRight" [size]="18" [stroke]="2.2" /></a>
        <button type="button" class="btn btn-ghost btn-lg" (click)="scrollTo('parcours')">{{ 'site.how.stepsTag' | t }} ↓</button>
      </div>
      <div float class="float-card">
        <span class="fc-icon"><kf-icon name="handshake" [size]="20" /></span>
        <span><strong>{{ 'site.how.asideTitle' | t }}</strong><small>{{ 'site.how.floatSub' | t }}</small></span>
      </div>
    </kf-page-hero>

    <!-- Parcours : le panneau de gauche suit l'étape visible -->
    <section class="band band-white journey" id="parcours">
      <div class="container">
        <div class="sec-head" kfReveal>
          <span class="tag">{{ 'site.how.stepsTag' | t }}</span>
          <h2 class="section-title">{{ 'site.how.stepsTitle' | t }}</h2>
          <p>{{ 'site.how.stepsSub' | t }}</p>
        </div>
        <div class="j-grid">
          <aside class="j-panel" aria-hidden="true">
            <div class="j-ring">
              <svg viewBox="0 0 120 120" width="150" height="150">
                <circle cx="60" cy="60" r="52" class="track" />
                <circle cx="60" cy="60" r="52" class="prog" [style.stroke-dashoffset]="326.7 * (1 - (active() + 1) / steps.length)" />
              </svg>
              <span class="j-icon"><kf-icon [name]="steps[active()].icon" [size]="34" [stroke]="1.8" /></span>
            </div>
            <p class="j-count"><strong>{{ pad(active() + 1) }}</strong> / {{ pad(steps.length) }}</p>
            <p class="j-title">{{ 'site.how.t' + (active() + 1) | t }}</p>
            <div class="j-dots">
              @for (s of steps; track s.n; let i = $index) {
                <button type="button" [class.on]="i === active()" [class.past]="i < active()" (click)="goStep(i)" tabindex="-1"></button>
              }
            </div>
          </aside>

          <div class="j-track">
          <span class="j-line" aria-hidden="true"><span class="j-fill" [style.height.%]="active() / (steps.length - 1) * 100"></span></span>
          <ol class="j-steps">
            @for (s of steps; track s.n; let i = $index) {
              <li class="j-step" [attr.data-i]="i" [class.on]="i === active()" [class.past]="i < active()">
                <button type="button" class="j-marker" (click)="goStep(i)" [attr.aria-label]="'site.how.goTo' | t: { n: i + 1 }">
                  <kf-icon [name]="s.icon" [size]="20" />
                </button>
                <div class="j-body" kfReveal="right" [rvDelay]="60">
                  <span class="eyebrow">{{ 'site.how.step' | t }} {{ pad(i + 1) }}</span>
                  <h3>{{ 'site.how.t' + s.n | t }}</h3>
                  <p>{{ 'how.s' + s.n | t: { hours: windowHours() } }}</p>
                </div>
              </li>
            }
          </ol>
          </div>
        </div>
      </div>
    </section>

    <!-- Livraison -->
    <section class="band band-mesh">
      <div class="container">
        <div class="sec-head" kfReveal>
          <span class="tag">{{ 'site.how.deliveryTag' | t }}</span>
          <h2 class="section-title">{{ 'site.how.deliveryTitle' | t }}</h2>
          <p>{{ 'site.how.deliverySub' | t }}</p>
        </div>
        <div class="delivery">
          @for (d of delivery; track d.key; let i = $index) {
            <article kfSpotlight kfReveal="zoom" [rvDelay]="i * 130" class="d-card" [class.later]="d.later">
              <span class="icon-tile"><kf-icon [name]="d.icon" [size]="24" /></span>
              @if (d.later) { <span class="tag tag-amber later-tag">{{ 'site.how.later' | t }}</span> }
              <h3>{{ 'how.' + d.key | t }}</h3>
              <p>{{ 'how.' + d.key + 'Text' | t }}</p>
            </article>
          }
        </div>
      </div>
    </section>

    <!-- À retenir -->
    <section class="band band-white">
      <div class="container">
        <div class="keep" kfReveal="zoom">
          <div>
            <span class="tag tag-solid">{{ 'site.how.asideTag' | t }}</span>
            <h2>{{ 'site.how.asideTitle' | t }}</h2>
            <p>{{ 'home.notMarketplace' | t }}</p>
          </div>
          <div class="keep-actions">
            <a routerLink="/register" class="btn btn-primary btn-lg">{{ 'home.ctaRegister' | t }} <kf-icon name="arrowRight" [size]="18" [stroke]="2.2" /></a>
            <a routerLink="/security" class="link-on-dark">{{ 'site.how.securityLink' | t }} →</a>
            <a routerLink="/pricing" class="link-on-dark">{{ 'home.ctaPricing' | t }} →</a>
          </div>
        </div>
      </div>
    </section>
  `,
  styles: `
    .hero-actions { margin-top: 1.8rem; }
    /* Parcours */
    .j-grid { display: grid; grid-template-columns: minmax(240px, 320px) minmax(0, 1fr); gap: clamp(2rem, 5vw, 4.5rem); align-items: start; }
    .j-panel { position: sticky; top: 7rem; display: flex; flex-direction: column; align-items: center; text-align: center; padding: 2rem 1.5rem;
      border-radius: 22px; color: #fff; overflow: hidden;
      background: radial-gradient(90% 70% at 100% 0%, rgba(42, 174, 140, .35), transparent 70%), radial-gradient(70% 60% at 0% 100%, rgba(108, 147, 230, .22), transparent 70%), var(--deep);
      box-shadow: 0 30px 60px -32px rgba(16, 45, 54, .6); }
    .j-ring { position: relative; width: 150px; height: 150px; }
    .j-ring svg { transform: rotate(-90deg); }
    .j-ring circle { fill: none; stroke-width: 6; }
    .j-ring .track { stroke: rgba(255, 255, 255, .1); }
    .j-ring .prog { stroke: #3CC4A0; stroke-linecap: round; stroke-dasharray: 326.7; transition: stroke-dashoffset .7s var(--ease-out); filter: drop-shadow(0 0 6px rgba(60, 196, 160, .6)); }
    .j-icon { position: absolute; inset: 0; display: grid; place-items: center; color: #8FD9C2; }
    .j-icon kf-icon { animation: j-pop .5s cubic-bezier(.34, 1.56, .64, 1); }
    .j-count { margin: 1.2rem 0 .2rem; color: var(--on-dark); font-size: .9rem; font-variant-numeric: tabular-nums; }
    .j-count strong { font-family: var(--font-display); font-size: 2.4rem; color: #fff; }
    .j-title { margin: 0 0 1.3rem; font-family: var(--font-display); font-weight: 700; font-size: 1.25rem; min-height: 1.6em; }
    .j-dots { display: flex; gap: .45rem; }
    .j-dots button { width: 9px; height: 9px; padding: 0; border: 0; border-radius: 5px; cursor: pointer; background: rgba(255, 255, 255, .2); transition: width .3s var(--ease-out), background .3s; }
    .j-dots button.past { background: rgba(143, 217, 194, .55); }
    .j-dots button.on { width: 26px; background: #3CC4A0; }

    .j-track { position: relative; }
    .j-steps { position: relative; list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 1.3rem; }
    .j-line { position: absolute; left: 25px; top: 26px; bottom: 26px; width: 2px; background: var(--line); border-radius: 2px; }
    .j-fill { display: block; width: 100%; background: linear-gradient(180deg, var(--brand), #3CC4A0); border-radius: 2px; transition: height .7s var(--ease-out);
      box-shadow: 0 0 10px color-mix(in srgb, var(--brand) 60%, transparent); }
    .j-step { position: relative; display: grid; grid-template-columns: 52px minmax(0, 1fr); gap: 1.2rem; align-items: start; }
    .j-marker { position: relative; z-index: 1; width: 52px; height: 52px; border-radius: 50%; display: grid; place-items: center; cursor: pointer;
      background: var(--surface); color: var(--ink-400); border: 2px solid var(--line); transition: all .4s var(--ease-out); }
    .j-step.past .j-marker { color: var(--brand); border-color: var(--brand); }
    .j-step.on .j-marker { color: var(--on-brand); background: var(--brand); border-color: var(--brand); transform: scale(1.12);
      box-shadow: 0 0 0 7px color-mix(in srgb, var(--brand) 18%, transparent), 0 12px 26px -10px color-mix(in srgb, var(--brand) 80%, transparent); }
    .j-body { padding: 1.3rem 1.5rem; border-radius: 16px; background: var(--surface); border: 1px solid var(--line); box-shadow: var(--home-card-shadow);
      transition: border-color .4s, box-shadow .4s, opacity .9s var(--ease-out) var(--rd, 0ms), translate .9s var(--ease-out) var(--rd, 0ms); }
    .j-step.on .j-body { border-color: color-mix(in srgb, var(--brand) 45%, var(--line)); box-shadow: 0 22px 44px -26px color-mix(in srgb, var(--brand) 55%, transparent); }
    .j-body .eyebrow { margin: 0; }
    .j-body h3 { margin: .3rem 0 .45rem; font-size: 1.15rem; }
    .j-body p { margin: 0; color: var(--ink-600); font-size: .92rem; line-height: 1.6; }
    @keyframes j-pop { from { transform: scale(.4) rotate(-20deg); opacity: 0; } }

    /* Livraison */
    .delivery { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 1.2rem; }
    .d-card { padding: 1.8rem 1.6rem; }
    .d-card h3 { margin: 1.2rem 0 .5rem; font-size: 1.12rem; }
    .d-card p { margin: 0; color: var(--ink-600); font-size: .9rem; line-height: 1.6; }
    .d-card.later { border-style: dashed; }
    .later-tag { position: absolute; top: 1.4rem; right: 1.4rem; }

    /* À retenir */
    .keep { position: relative; overflow: hidden; isolation: isolate; display: grid; grid-template-columns: minmax(0, 1.4fr) auto; gap: 2rem 3rem; align-items: center;
      padding: clamp(1.8rem, 4vw, 3rem); border-radius: 24px; color: #fff;
      background: radial-gradient(70% 120% at 100% 0%, rgba(42, 174, 140, .38), transparent 65%), var(--deep); }
    .keep::before { content: ""; position: absolute; inset: -60%; z-index: -1; pointer-events: none;
      background: conic-gradient(from 0deg, transparent 0 68%, rgba(143, 217, 194, .2) 80%, transparent 92%); animation: k-spin 16s linear infinite; }
    .keep h2 { color: #fff; font-family: var(--font-display); font-size: clamp(1.5rem, 2.8vw, 2.1rem); margin: 1rem 0 .7rem; }
    .keep p { margin: 0; color: var(--on-dark); line-height: 1.65; max-width: 60ch; }
    .keep-actions { display: flex; flex-direction: column; gap: .8rem; align-items: flex-start; }
    .link-on-dark { color: #8FD9C2; font-weight: 600; text-decoration: none; font-size: .9rem; }
    .link-on-dark:hover { color: #fff; }
    @keyframes k-spin { to { transform: rotate(1turn); } }

    @media (max-width: 900px) {
      .j-grid { grid-template-columns: minmax(0, 1fr); }
      .j-panel { display: none; }
      .delivery, .keep { grid-template-columns: minmax(0, 1fr); }
    }
    @media (prefers-reduced-motion: reduce) { .keep::before, .j-icon kf-icon { animation: none; } }
  `
})
export class HowItWorksPage {
  readonly windowHours = signal<number | string>('24');
  readonly active = signal(0);
  readonly steps = [
    { n: 1, icon: 'plus' }, { n: 2, icon: 'handshake' }, { n: 3, icon: 'wallet' }, { n: 4, icon: 'truck' },
    { n: 5, icon: 'check' }, { n: 6, icon: 'clock' }, { n: 7, icon: 'scale' }
  ];
  readonly delivery = [
    { key: 'deliverySupplier', icon: 'truck', later: false },
    { key: 'deliveryHand', icon: 'handshake', later: false },
    { key: 'deliveryPartner', icon: 'store', later: true }
  ];
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  constructor() {
    inject(HttpClient).get<{ securityWindowHours: number }>(`${environment.apiBase}/public/config`)
      .subscribe({ next: c => this.windowHours.set(c.securityWindowHours), error: () => {} });

    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      if (typeof IntersectionObserver === 'undefined') { return; }
      // L'étape qui traverse le milieu de l'écran devient l'étape active.
      const io = new IntersectionObserver(entries => {
        for (const e of entries) {
          if (e.isIntersecting) { this.active.set(Number((e.target as HTMLElement).dataset['i'])); }
        }
      }, { rootMargin: '-45% 0px -50% 0px' });
      this.host.nativeElement.querySelectorAll('.j-step').forEach(el => io.observe(el));
      destroyRef.onDestroy(() => io.disconnect());
    });
  }

  pad(n: number): string { return n.toString().padStart(2, '0'); }

  scrollTo(id: string): void {
    this.host.nativeElement.querySelector('#' + id)?.scrollIntoView({ behavior: this.smooth(), block: 'start' });
  }

  goStep(i: number): void {
    this.active.set(i);
    this.host.nativeElement.querySelector(`.j-step[data-i="${i}"]`)?.scrollIntoView({ behavior: this.smooth(), block: 'center' });
  }

  private smooth(): ScrollBehavior {
    return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
  }
}

/* =====================================================================================
 * Sécurité : en-tête illustré, six garanties (cartes à halo), bande « vigilance » animée.
 * ===================================================================================== */
@Component({
  selector: 'kf-security',
  imports: [RouterLink, TranslatePipe, IconComponent, PageHero, RevealDirective, SpotlightDirective, ShieldRender],
  template: `
    <kf-page-hero photo="photos/page-security.webp">
      <span class="tag"><span class="live-dot" aria-hidden="true"></span>{{ 'site.sec.tag' | t }}</span>
      <h1>{{ 'site.sec.titleA' | t }} <em>{{ 'site.sec.titleB' | t }}</em></h1>
      <p class="intro">{{ 'site.sec.intro' | t }}</p>
      <ul class="hero-pills">
        <li><kf-icon name="lock" [size]="15" />{{ 'securityPage.pinTitle' | t }}</li>
        <li><kf-icon name="idCard" [size]="15" />{{ 'securityPage.verifiedTitle' | t }}</li>
        <li><kf-icon name="smartphone" [size]="15" />{{ 'securityPage.devicesTitle' | t }}</li>
      </ul>
      <div float class="float-card">
        <span class="fc-icon"><kf-icon name="shield" [size]="20" /></span>
        <span><strong>{{ 'securityPage.paymentTitle' | t }}</strong><small>{{ 'site.sec.floatSub' | t }}</small></span>
      </div>
    </kf-page-hero>

    <section class="band band-white">
      <div class="container">
        <div class="sec-head" kfReveal>
          <span class="tag">{{ 'site.sec.gridTag' | t }}</span>
          <h2 class="section-title">{{ 'site.sec.gridTitle' | t }}</h2>
          <p>{{ 'site.sec.gridSub' | t }}</p>
        </div>
        <div class="g-grid">
          @for (k of items; track k.key; let i = $index) {
            <article kfSpotlight kfReveal [rvDelay]="(i % 3) * 120" class="g-card">
              <div class="g-top">
                <span class="icon-tile"><kf-icon [name]="k.icon" [size]="24" /></span>
                <span class="g-num">{{ (i + 1).toString().padStart(2, '0') }}</span>
              </div>
              <h3>{{ 'securityPage.' + k.key + 'Title' | t }}</h3>
              <p>{{ 'securityPage.' + k.key + 'Text' | t }}</p>
            </article>
          }
        </div>
      </div>
    </section>

    <section class="band vigil">
      <div class="container vigil-grid">
        <kf-shield-render kfReveal="zoom" />
        <div kfReveal="right">
          <span class="tag tag-solid">{{ 'site.sec.warnTitle' | t }}</span>
          <p class="warn-text">{{ 'securityPage.warning' | t }}</p>
          <div class="vigil-links">
            <a routerLink="/faq" class="btn btn-primary">{{ 'nav.faq' | t }} <kf-icon name="arrowRight" [size]="16" [stroke]="2.2" /></a>
            <a routerLink="/contact" class="btn btn-ghost on-dark">{{ 'nav.contact' | t }}</a>
          </div>
        </div>
      </div>
    </section>
  `,
  styles: `
    .hero-pills { list-style: none; padding: 0; margin: 1.6rem 0 0; display: flex; flex-wrap: wrap; gap: .55rem; }
    .hero-pills li { display: inline-flex; align-items: center; gap: .45rem; padding: .5rem .8rem; border-radius: 999px; font-size: .8rem; font-weight: 500;
      color: var(--ink-800); background: color-mix(in srgb, var(--surface) 80%, transparent); border: 1px solid var(--line); -webkit-backdrop-filter: blur(8px); backdrop-filter: blur(8px); }
    .hero-pills kf-icon { color: var(--brand); }
    .g-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 1.2rem; }
    .g-card { padding: 1.7rem 1.6rem; }
    .g-top { display: flex; align-items: center; justify-content: space-between; }
    .g-num { font-family: var(--font-display); font-weight: 800; font-size: 2.2rem; line-height: 1; color: transparent;
      -webkit-text-stroke: 1.2px color-mix(in srgb, var(--brand) 40%, transparent); }
    .g-card h3 { margin: 1.3rem 0 .5rem; font-size: 1.1rem; }
    .g-card p { margin: 0; color: var(--ink-600); font-size: .9rem; line-height: 1.6; }

    .vigil { position: relative; overflow: hidden; color: #fff;
      background: radial-gradient(50% 80% at 20% 50%, rgba(42, 174, 140, .28), transparent 70%), radial-gradient(40% 70% at 100% 0%, rgba(108, 147, 230, .18), transparent 70%), var(--deep); }
    .vigil-grid { display: grid; grid-template-columns: minmax(0, .9fr) minmax(0, 1.1fr); gap: clamp(2rem, 5vw, 4rem); align-items: center; }
    .warn-text { font-family: var(--font-display); font-weight: 700; font-size: clamp(1.3rem, 2.4vw, 1.8rem); line-height: 1.35; margin: 1.2rem 0 1.6rem; color: #fff; }
    .vigil-links { display: flex; gap: .8rem; flex-wrap: wrap; }
    .btn.on-dark { background: transparent; color: #fff; border-color: rgba(255, 255, 255, .3); }
    .btn.on-dark:hover { border-color: #fff; }

    @media (max-width: 900px) { .g-grid, .vigil-grid { grid-template-columns: minmax(0, 1fr); } }
    @media (max-width: 1100px) and (min-width: 901px) { .g-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
  `
})
export class SecurityPage {
  readonly items = [
    { key: 'verified', icon: 'idCard' }, { key: 'payment', icon: 'receipt' }, { key: 'ledger', icon: 'layers' },
    { key: 'pin', icon: 'key' }, { key: 'devices', icon: 'smartphone' }, { key: 'dispute', icon: 'scale' }
  ];
}

type FaqCat = 'all' | 'start' | 'money' | 'tx' | 'account' | 'security';

/* =====================================================================================
 * FAQ : en-tête illustré, recherche instantanée, accordéon animé, appel vers l'assistance.
 * ===================================================================================== */
@Component({
  selector: 'kf-faq',
  imports: [TranslatePipe, RouterLink, IconComponent, PageHero, RevealDirective],
  template: `
    <kf-page-hero photo="photos/page-faq.webp">
      <span class="tag"><span class="live-dot" aria-hidden="true"></span>FAQ</span>
      <h1>{{ 'site.faqPage.titleA' | t }} <em>{{ 'site.faqPage.titleB' | t }}</em></h1>
      <p class="intro">{{ 'site.faqIntro' | t }}</p>
      <label class="search hero-search">
        <kf-icon name="search" [size]="20" />
        <span class="sr-only">{{ 'site.faqPage.searchPh' | t }}</span>
        <input type="search" [value]="query()" (input)="onSearch($any($event.target).value)" [placeholder]="'site.faqPage.searchPh' | t">
        @if (query()) { <button type="button" class="clear" (click)="onSearch('')">{{ 'site.faqPage.clear' | t }}</button> }
      </label>
      <div float class="float-card">
        <span class="fc-icon"><kf-icon name="headphones" [size]="20" /></span>
        <span><strong>{{ 'site.faqMore' | t }}</strong><a routerLink="/contact">{{ 'nav.contact' | t }} →</a></span>
      </div>
    </kf-page-hero>

    <section class="band band-white" id="questions">
      <div class="container faq-wrap">
        <div class="cats" role="group" [attr.aria-label]="'faq.title' | t">
          @for (c of catList; track c) {
            <button type="button" class="cat" [class.on]="cat() === c" [attr.aria-pressed]="cat() === c" (click)="pickCat(c)">
              {{ 'faq.cat.' + c | t }}<span class="cat-n">{{ countIn(c) }}</span>
            </button>
          }
        </div>
        <p class="count" aria-live="polite">{{ 'site.faqPage.count' | t: { n: visible().length } }}</p>
        <div class="faq-list">
          @for (i of visible(); track i; let idx = $index) {
            <div class="faq-item" [class.open]="open() === i" kfReveal [rvDelay]="Math.min(idx, 8) * 60">
              <button type="button" class="faq-q" (click)="toggle(i)" [attr.aria-expanded]="open() === i" [attr.aria-controls]="'faq-a' + i">
                <span class="faq-num">{{ (idx + 1).toString().padStart(2, '0') }}</span>
                <span class="faq-text">{{ 'faq.q' + i | t }}@if (cat() === 'all') { <small class="faq-cat">{{ 'faq.cat.' + catOf[i] | t }}</small> }</span>
                <span class="faq-plus" aria-hidden="true"></span>
              </button>
              <div class="faq-a" [id]="'faq-a' + i" role="region">
                <div><div class="faq-body">
                  @for (b of blocks(i); track $index) {
                    @if (b.steps) {
                      <ol>@for (s of b.lines; track $index) { <li>{{ s }}</li> }</ol>
                    } @else {
                      @for (s of b.lines; track $index) { <p>{{ s }}</p> }
                    }
                  }
                </div></div>
              </div>
            </div>
          } @empty {
            <div class="faq-empty">
              <kf-icon name="search" [size]="28" />
              <p>{{ 'site.faqPage.none' | t }}</p>
              <button type="button" class="btn btn-ghost" (click)="onSearch('')">{{ 'site.faqPage.clear' | t }}</button>
            </div>
          }
        </div>
      </div>
    </section>

    <section class="band band-mesh">
      <div class="container">
        <div class="help-cta" kfReveal="zoom">
          <span class="help-icon"><kf-icon name="headphones" [size]="30" /></span>
          <div>
            <h2>{{ 'site.faqMore' | t }}</h2>
            <p>{{ 'site.faqPage.helpText' | t }}</p>
          </div>
          <div class="help-actions">
            <a routerLink="/contact" class="btn btn-primary btn-lg">{{ 'nav.contact' | t }} <kf-icon name="arrowRight" [size]="18" [stroke]="2.2" /></a>
            <a routerLink="/pricing" class="btn btn-ghost btn-lg on-dark">{{ 'nav.pricing' | t }}</a>
          </div>
        </div>
      </div>
    </section>
  `,
  styles: `
    .hero-search { position: relative; display: flex; align-items: center; margin-top: 1.8rem; max-width: 520px; }
    .hero-search kf-icon { position: absolute; left: 1.1rem; color: var(--brand); pointer-events: none; }
    .hero-search input { width: 100%; padding: 1.05rem 6rem 1.05rem 3.2rem; font-size: 1rem; border-radius: 14px; background: var(--surface);
      border: 1px solid var(--line); box-shadow: 0 18px 40px -24px rgba(16, 45, 54, .45); }
    .hero-search input:focus { box-shadow: 0 0 0 4px color-mix(in srgb, var(--brand) 18%, transparent), 0 18px 40px -24px rgba(16, 45, 54, .45); }
    .clear { position: absolute; right: .6rem; padding: .45rem .7rem; border: 0; border-radius: 8px; background: var(--brand-50); color: var(--brand);
      font: inherit; font-size: .8rem; font-weight: 600; cursor: pointer; }

    .faq-wrap { max-width: 900px; }
    .count { margin: 0 0 1rem; font-size: .82rem; color: var(--ink-600); font-weight: 500; }
    .faq-list { display: flex; flex-direction: column; gap: .8rem; }
    .faq-item { border-radius: 16px; background: var(--surface); border: 1px solid var(--line); box-shadow: var(--home-card-shadow);
      transition: border-color .3s, box-shadow .3s, opacity .9s var(--ease-out) var(--rd, 0ms), translate .9s var(--ease-out) var(--rd, 0ms); }
    .faq-item:hover { border-color: color-mix(in srgb, var(--brand) 35%, var(--line)); }
    .faq-item.open { border-color: color-mix(in srgb, var(--brand) 50%, var(--line)); box-shadow: 0 24px 48px -28px color-mix(in srgb, var(--brand) 55%, transparent); }
    .faq-q { width: 100%; display: flex; align-items: center; gap: 1rem; padding: 1.2rem 1.4rem; background: none; border: 0; text-align: left;
      font: inherit; cursor: pointer; color: var(--ink-900); }
    .faq-num { font-family: var(--font-display); font-weight: 700; font-size: .85rem; color: var(--brand); min-width: 1.6rem; }
    .faq-text { flex: 1; font-weight: 600; font-size: 1rem; }
    .faq-plus { position: relative; width: 32px; height: 32px; flex: none; border-radius: 50%; background: var(--brand-50); transition: background .3s, transform .4s var(--ease-out); }
    .faq-plus::before, .faq-plus::after { content: ""; position: absolute; left: 50%; top: 50%; width: 12px; height: 2px; margin: -1px 0 0 -6px; border-radius: 2px;
      background: var(--brand); transition: transform .4s var(--ease-out), background .3s; }
    .faq-plus::after { transform: rotate(90deg); }
    .open .faq-plus { background: var(--brand); transform: rotate(180deg); }
    .open .faq-plus::before, .open .faq-plus::after { background: var(--on-brand); }
    .open .faq-plus::after { transform: rotate(0deg); }
    .faq-a { display: grid; grid-template-rows: 0fr; transition: grid-template-rows .45s var(--ease-out); }
    .open .faq-a { grid-template-rows: 1fr; }
    .faq-a > div { overflow: hidden; }
    .faq-body { padding: 0 1.4rem 1.3rem 4rem; color: var(--ink-600); line-height: 1.65; opacity: 0; transform: translateY(-6px);
      transition: opacity .35s ease, transform .45s var(--ease-out); }
    .open .faq-body { opacity: 1; transform: none; transition-delay: .1s; }
    .faq-body p { margin: 0 0 .55rem; }
    .faq-body p:last-child, .faq-body ol:last-child { margin-bottom: 0; }
    .faq-body ol { margin: .2rem 0 .7rem; padding: 0; list-style: none; counter-reset: st; display: flex; flex-direction: column; gap: .45rem; }
    .faq-body li { counter-increment: st; position: relative; padding-left: 2.1rem; }
    .faq-body li::before { content: counter(st); position: absolute; left: 0; top: .1rem; width: 1.45rem; height: 1.45rem; border-radius: 50%;
      display: grid; place-items: center; font-size: .75rem; font-weight: 700; color: var(--brand); background: var(--brand-50); }
    .faq-cat { display: block; margin-top: .2rem; font-size: .74rem; font-weight: 600; color: var(--brand); letter-spacing: .01em; }
    .cats { display: flex; flex-wrap: wrap; gap: .5rem; margin: 0 0 1.1rem; }
    .cat { display: inline-flex; align-items: center; gap: .45rem; padding: .5rem .85rem; border-radius: 999px; border: 1px solid var(--line);
      background: var(--surface); color: var(--ink-700, var(--ink-900)); font: inherit; font-size: .85rem; font-weight: 600; cursor: pointer;
      transition: background .2s, color .2s, border-color .2s; }
    .cat:hover { border-color: color-mix(in srgb, var(--brand) 45%, var(--line)); }
    .cat.on { background: var(--brand); border-color: var(--brand); color: var(--on-brand); }
    .cat-n { min-width: 1.4rem; padding: .05rem .4rem; border-radius: 999px; font-size: .72rem; text-align: center;
      background: color-mix(in srgb, currentColor 14%, transparent); }
    @media (max-width: 600px) {
      .faq-q { padding: 1rem 1rem; gap: .7rem; }
      .faq-body { padding: 0 1rem 1.1rem 1rem; }
      .cats { flex-wrap: nowrap; overflow-x: auto; margin-inline: -1rem; padding: 0 1rem .3rem; scrollbar-width: none; }
      .cat { flex: none; }
    }
    .faq-empty { display: flex; flex-direction: column; align-items: center; gap: .6rem; padding: 2.4rem 1rem; color: var(--ink-600); text-align: center;
      border: 1px dashed var(--line); border-radius: 16px; }
    .faq-empty kf-icon { color: var(--brand); }
    .faq-empty p { margin: 0; }

    .help-cta { position: relative; overflow: hidden; isolation: isolate; display: grid; grid-template-columns: auto minmax(0, 1fr) auto; gap: 1.5rem 2rem; align-items: center;
      padding: clamp(1.6rem, 4vw, 2.6rem); border-radius: 24px; color: #fff;
      background: radial-gradient(70% 120% at 100% 0%, rgba(42, 174, 140, .38), transparent 65%), var(--deep); }
    .help-cta::before { content: ""; position: absolute; inset: -60%; z-index: -1; pointer-events: none;
      background: conic-gradient(from 0deg, transparent 0 68%, rgba(143, 217, 194, .2) 80%, transparent 92%); animation: f-spin 16s linear infinite; }
    .help-icon { width: 68px; height: 68px; border-radius: 20px; display: grid; place-items: center; color: #fff;
      background: linear-gradient(135deg, #2AAE8C, #087F68); box-shadow: 0 0 0 8px rgba(42, 174, 140, .15); animation: f-ring 2.6s ease-out infinite; }
    .help-cta h2 { margin: 0 0 .4rem; color: #fff; font-family: var(--font-display); font-size: clamp(1.3rem, 2.4vw, 1.75rem); }
    .help-cta p { margin: 0; color: var(--on-dark); }
    .help-actions { display: flex; gap: .7rem; flex-wrap: wrap; }
    .btn.on-dark { background: transparent; color: #fff; border-color: rgba(255, 255, 255, .3); }
    .btn.on-dark:hover { border-color: #fff; }
    @keyframes f-spin { to { transform: rotate(1turn); } }
    @keyframes f-ring { 0% { box-shadow: 0 0 0 0 rgba(42, 174, 140, .45); } 100% { box-shadow: 0 0 0 18px rgba(42, 174, 140, 0); } }
    @media (max-width: 900px) { .help-cta { grid-template-columns: minmax(0, 1fr); } }
    @media (prefers-reduced-motion: reduce) { .help-cta::before, .help-icon { animation: none; } .faq-a, .faq-a p, .faq-plus { transition: none; } }
  `
})
export class FaqPage {
  private readonly i18n = inject(I18nService);
  readonly Math = Math;
  /** Questions par catégorie, dans l'ordre d'affichage (les numéros i renvoient aux clés faq.q{i} / faq.a{i}). */
  private readonly groups: Record<Exclude<FaqCat, 'all'>, number[]> = {
    start: [8, 1, 9, 10, 31],
    money: [16, 17, 18, 19, 20, 21, 6, 22, 4, 7],
    tx: [23, 2, 24, 25, 26, 5],
    account: [11, 12, 13, 14, 15, 3],
    security: [27, 28, 29, 30]
  };
  readonly catList: FaqCat[] = ['all', 'start', 'money', 'tx', 'account', 'security'];
  readonly questions = Object.values(this.groups).flat();
  readonly catOf: Record<number, FaqCat> = Object.fromEntries(
    Object.entries(this.groups).flatMap(([c, ids]) => ids.map(i => [i, c as FaqCat])));
  readonly query = signal('');
  readonly cat = signal<FaqCat>('all');
  readonly open = signal<number | null>(this.questions[0]);

  /** Questions d'une catégorie qui correspondent aussi à la recherche en cours. */
  private readonly matching = computed(() => {
    this.i18n.lang();
    const words = this.norm(this.query()).split(/[\s'’-]+/).filter(w => w.length > 0);
    if (!words.length) { return this.questions; }
    return this.questions.filter(i => {
      const text = this.norm(this.i18n.t('faq.q' + i) + ' ' + this.i18n.t('faq.a' + i));
      return words.every(w => text.includes(w));
    });
  });

  /** Recherche par mots (tous présents) dans la question et la réponse traduites, sans tenir compte des accents ni de la casse. */
  readonly visible = computed(() => {
    const c = this.cat();
    return c === 'all' ? this.matching() : this.matching().filter(i => this.catOf[i] === c);
  });

  countIn(c: FaqCat): number { return c === 'all' ? this.matching().length : this.matching().filter(i => this.catOf[i] === c).length; }

  pickCat(c: FaqCat): void {
    this.cat.set(c);
    this.open.set(this.visible()[0] ?? null);
  }

  /** Découpe une réponse : une ligne par paragraphe, les lignes « 1. … » consécutives forment une liste numérotée. */
  blocks(i: number): { steps: boolean; lines: string[] }[] {
    const out: { steps: boolean; lines: string[] }[] = [];
    for (const raw of this.i18n.t('faq.a' + i).split('\n')) {
      const m = /^\d+\.\s+(.*)$/.exec(raw.trim());
      const steps = !!m;
      const text = m ? m[1] : raw.trim();
      if (!text) { continue; }
      const last = out[out.length - 1];
      if (last && last.steps && steps) { last.lines.push(text); } else { out.push({ steps, lines: [text] }); }
    }
    return out;
  }

  onSearch(v: string): void {
    this.query.set(v);
    if (v && this.cat() !== 'all' && !this.visible().length) { this.cat.set('all'); }
    const first = this.visible()[0];
    this.open.set(first ?? null);
  }

  toggle(i: number): void { this.open.set(this.open() === i ? null : i); }

  private norm(s: string): string { return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(); }
}

/* =====================================================================================
 * Contact : en-tête illustré, trois canaux (e-mail, transaction en cours, FAQ),
 * questions fréquentes, rappel de vigilance. Aucun canal non encore ouvert n'est affiché comme disponible.
 * ===================================================================================== */
@Component({
  selector: 'kf-contact',
  imports: [TranslatePipe, RouterLink, IconComponent, PageHero, RevealDirective, SpotlightDirective, ShieldRender, TouchFocusDirective, GuestChatComponent],
  template: `
    <kf-page-hero photo="photos/page-contact.webp">
      <span class="tag"><span class="live-dot" aria-hidden="true"></span>{{ 'site.assistance' | t }}</span>
      <h1>{{ 'site.contactPage.titleA' | t }} <em>{{ 'site.contactPage.titleB' | t }}</em></h1>
      <p class="intro">{{ 'site.contactPage.intro' | t }}</p>
      <div class="page-actions hero-actions">
        <button type="button" class="btn btn-primary btn-lg" (click)="toChannels()">{{ 'site.contactPage.channelsTag' | t }} ↓</button>
        <a routerLink="/faq" class="btn btn-ghost btn-lg">{{ 'site.contactPage.faqCta' | t }}</a>
      </div>
      <div float class="float-card">
        <span class="fc-icon"><kf-icon name="headphones" [size]="20" /></span>
        <span><strong>{{ 'site.contactPage.floatTitle' | t }}</strong><small>{{ 'site.contactPage.floatSub' | t }}</small></span>
      </div>
    </kf-page-hero>

    <section class="band band-white" id="canaux">
      <div class="container">
        <div class="sec-head" kfReveal>
          <span class="tag">{{ 'site.contactPage.channelsTag' | t }}</span>
          <h2 class="section-title">{{ 'site.contactPage.channelsTitle' | t }}</h2>
          <p>{{ 'site.contactPage.channelsSub' | t }}</p>
        </div>
        <div class="channels">
          <!-- Service client par messagerie, ouvert à tous (même sans compte) : toute la carte ouvre la discussion. -->
          <article kfSpotlight kfReveal [rvDelay]="0" class="ch chat-card" role="button" tabindex="0" [attr.aria-label]="'site.contactPage.chatCta' | t"
                   (click)="openChat()" (keydown.enter)="openChat()" (keydown.space)="$event.preventDefault(); openChat()">
            <span class="icon-tile"><kf-icon name="message" [size]="24" /></span>
            <span class="tag live"><span class="live-dot" aria-hidden="true"></span>{{ 'site.contactPage.chatTag' | t }}</span>
            <h3>{{ 'site.contactPage.chatTitle' | t }}</h3>
            <p>{{ 'site.contactPage.chatText' | t }}</p>
            @if (email) {
              <p class="mail-line">{{ 'contact.email' | t }} <a [href]="'mailto:' + email" (click)="$event.stopPropagation()">{{ email }}</a></p>
            }
            <div class="ch-actions">
              <span class="btn btn-primary">{{ 'site.contactPage.chatCta' | t }} <kf-icon name="arrowRight" [size]="16" [stroke]="2.2" /></span>
            </div>
          </article>

          <article kfTouchFocus kfReveal [rvDelay]="130" class="ch featured">
            <span class="glow" aria-hidden="true"></span>
            <span class="icon-tile light"><kf-icon name="scale" [size]="24" /></span>
            <h3>{{ 'site.contactPage.txTitle' | t }}</h3>
            <p>{{ 'contact.users' | t }}</p>
            <div class="ch-actions">
              <a [routerLink]="session.isAuthenticated() ? '/app' : '/login'" class="btn btn-primary">{{ 'site.contactPage.txCta' | t }} <kf-icon name="arrowRight" [size]="16" [stroke]="2.2" /></a>
            </div>
          </article>

          <article kfSpotlight kfReveal [rvDelay]="260" class="ch">
            <span class="icon-tile"><kf-icon name="help" [size]="24" /></span>
            <h3>{{ 'site.contactPage.faqTitle' | t }}</h3>
            <p>{{ 'site.faqIntro' | t }}</p>
            <div class="ch-actions">
              <a routerLink="/faq" class="link-strong">{{ 'site.contactPage.faqCta' | t }} →</a>
            </div>
          </article>
        </div>
      </div>
    </section>

    <kf-guest-chat [open]="chatOpen()" (closed)="chatOpen.set(false)" />

    <section class="band band-mesh">
      <div class="container top-grid">
        <div kfReveal="left">
          <span class="tag">{{ 'site.contactPage.topTag' | t }}</span>
          <h2 class="section-title">{{ 'site.contactPage.topTitle' | t }}</h2>
          <p class="muted">{{ 'site.faqIntro' | t }}</p>
          <a routerLink="/faq" class="link-strong">{{ 'site.contactPage.allFaq' | t }} →</a>
        </div>
        <ol class="top-list">
          @for (i of topQuestions; track i; let idx = $index) {
            <li kfReveal="right" [rvDelay]="idx * 120">
              <a routerLink="/faq" class="top-q" kfTouchFocus>
                <span class="top-num">{{ i.toString().padStart(2, '0') }}</span>
                <span class="top-body"><strong>{{ 'faq.q' + i | t }}</strong><small>{{ 'faq.a' + i | t }}</small></span>
                <span class="top-go" aria-hidden="true"><kf-icon name="arrowRight" [size]="16" [stroke]="2.2" /></span>
              </a>
            </li>
          }
        </ol>
      </div>
    </section>

    <section class="band vigil">
      <div class="container vigil-grid">
        <kf-shield-render kfReveal="zoom" />
        <div kfReveal="right">
          <span class="tag tag-solid">{{ 'site.sec.warnTitle' | t }}</span>
          <p class="warn-text">{{ 'securityPage.warning' | t }}</p>
          <a routerLink="/security" class="btn btn-ghost on-dark">{{ 'site.how.securityLink' | t }} →</a>
        </div>
      </div>
    </section>
  `,
  styles: `
    h1 em { white-space: nowrap; }
    .hero-actions { margin-top: 1.8rem; }
    .channels { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 1.2rem; align-items: stretch; }
    .ch { display: flex; flex-direction: column; padding: 1.9rem 1.7rem; border-radius: 20px; }
    .ch h3 { margin: 1.3rem 0 .55rem; font-size: 1.15rem; }
    .ch p { margin: 0; color: var(--ink-600); font-size: .92rem; line-height: 1.6; }
    .ch .mail { margin-top: .4rem; font-family: var(--font-display); font-weight: 700; color: var(--ink-900); font-size: 1.05rem; word-break: break-all; }
    .ch-actions { display: flex; flex-wrap: wrap; gap: .6rem; margin-top: auto; padding-top: 1.4rem; }
    .ch-actions .btn { display: inline-flex; align-items: center; gap: .45rem; }
    .chat-card { cursor: pointer; transition: transform .3s var(--ease-out), box-shadow .3s; }
    .chat-card:hover, .chat-card:focus-visible { transform: translateY(-4px); box-shadow: 0 26px 50px -30px color-mix(in srgb, var(--brand) 60%, transparent); }
    .chat-card .live { align-self: flex-start; margin-top: 1.1rem; display: inline-flex; align-items: center; gap: .4rem; }
    .chat-card h3 { margin-top: .7rem; }
    .mail-line { margin-top: .6rem !important; font-size: .85rem !important; }
    .mail-line a { font-weight: 600; word-break: break-all; }
    .ch.featured { position: relative; overflow: hidden; isolation: isolate; color: #fff; border: 0; transform: translateY(-12px);
      background: radial-gradient(90% 70% at 100% 0%, rgba(42, 174, 140, .38), transparent 70%), var(--deep);
      box-shadow: 0 34px 60px -28px rgba(16, 45, 54, .6);
      transition: transform .3s ease, opacity .9s var(--ease-out) var(--rd, 0ms), translate .9s var(--ease-out) var(--rd, 0ms); }
    .ch.featured:hover { transform: translateY(-16px); }
    .ch.featured h3 { color: #fff; }
    .ch.featured p { color: var(--on-dark); }
    .ch.featured.t-focus .glow { animation-duration: 3s; }
    .ch.featured.t-focus .icon-tile.light { transform: scale(1.08) rotate(-6deg); background: #2AAE8C; color: #fff; }
    .icon-tile.light { background: rgba(42, 174, 140, .22); color: #8FD9C2; box-shadow: inset 0 0 0 1px rgba(143, 217, 194, .3); }
    .glow { position: absolute; z-index: -1; width: 260px; height: 260px; right: -90px; bottom: -110px; border-radius: 50%; pointer-events: none;
      background: radial-gradient(circle, rgba(60, 196, 160, .45), transparent 65%); filter: blur(10px); animation: c-drift 9s ease-in-out infinite alternate; }
    @keyframes c-drift { to { transform: translate(-60px, -50px) scale(1.2); } }

    .top-grid { display: grid; grid-template-columns: minmax(0, .85fr) minmax(0, 1.15fr); gap: clamp(2rem, 5vw, 4rem); align-items: center; }
    .top-grid .muted { margin: 0 0 1.2rem; }
    .top-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: .8rem; }
    .top-list li { transition: opacity .9s var(--ease-out) var(--rd, 0ms), translate .9s var(--ease-out) var(--rd, 0ms); }
    .top-q { display: flex; align-items: center; gap: 1rem; padding: 1.15rem 1.3rem; border-radius: 16px; text-decoration: none; color: inherit;
      background: var(--surface); border: 1px solid var(--line); box-shadow: var(--home-card-shadow); transition: transform .3s var(--ease-out), border-color .3s, box-shadow .3s; }
    .top-q:hover, .top-q.t-focus { transform: translateX(6px); border-color: color-mix(in srgb, var(--brand) 45%, var(--line)); box-shadow: 0 22px 44px -26px color-mix(in srgb, var(--brand) 55%, transparent); }
    .top-num { font-family: var(--font-display); font-weight: 800; font-size: 1.4rem; color: transparent; -webkit-text-stroke: 1.2px color-mix(in srgb, var(--brand) 55%, transparent); min-width: 2rem; }
    .top-body { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: .25rem; }
    .top-body strong { color: var(--ink-900); font-size: .98rem; }
    .top-body small { color: var(--ink-600); font-size: .82rem; line-height: 1.5; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
    .top-go { width: 34px; height: 34px; flex: none; border-radius: 50%; display: grid; place-items: center; background: var(--brand-50); color: var(--brand);
      transition: background .3s, color .3s, transform .3s var(--ease-out); }
    .top-q:hover .top-go, .top-q.t-focus .top-go { background: var(--brand); color: var(--on-brand); transform: rotate(-45deg); }

    .vigil { position: relative; overflow: hidden; color: #fff;
      background: radial-gradient(50% 80% at 20% 50%, rgba(42, 174, 140, .28), transparent 70%), radial-gradient(40% 70% at 100% 0%, rgba(108, 147, 230, .18), transparent 70%), var(--deep); }
    .vigil-grid { display: grid; grid-template-columns: minmax(0, .9fr) minmax(0, 1.1fr); gap: clamp(2rem, 5vw, 4rem); align-items: center; }
    .warn-text { font-family: var(--font-display); font-weight: 700; font-size: clamp(1.3rem, 2.4vw, 1.8rem); line-height: 1.35; margin: 1.2rem 0 1.6rem; color: #fff; }
    .btn.on-dark { background: transparent; color: #fff; border-color: rgba(255, 255, 255, .3); }
    .btn.on-dark:hover { border-color: #fff; }

    @media (max-width: 900px) {
      .channels, .top-grid, .vigil-grid { grid-template-columns: minmax(0, 1fr); }
      .ch.featured, .ch.featured:hover { transform: none; }
    }
    @media (prefers-reduced-motion: reduce) { .glow { animation: none; } .top-q:hover, .top-q.t-focus { transform: none; } }
  `
})
export class ContactPage {
  readonly email = environment.contactEmail;
  readonly session = inject(SessionService);
  private readonly router = inject(Router);
  readonly topQuestions = [1, 2, 5];
  readonly chatOpen = signal(false);

  constructor() {
    // Lien direct /contact?chat=1 : la discussion s'ouvre tout de suite.
    if (inject(ActivatedRoute).snapshot.queryParamMap.get('chat') === '1') { queueMicrotask(() => this.openChat()); }
  }

  /**
   * Visiteur : fenêtre de discussion sans compte. Utilisateur connecté : sa messagerie, discussion « Service client » ouverte.
   * Personnel : console de messagerie.
   */
  openChat(): void {
    if (this.session.isAuthenticated()) {
      this.router.navigate(this.session.isStaff() ? ['/admin/messages'] : ['/app/messages'], { queryParams: this.session.isStaff() ? {} : { support: 1 } });
      return;
    }
    this.chatOpen.set(true);
  }

  toChannels(): void {
    const smooth = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
    document.getElementById('canaux')?.scrollIntoView({ behavior: smooth, block: 'start' });
  }

}

@Component({
  selector: 'kf-not-found',
  imports: [TranslatePipe, RouterLink],
  template: `
    <div class="card nf"><span class="eyebrow">404</span><h1>{{ 'common.notFound' | t }}</h1><a routerLink="/" class="btn btn-primary">{{ 'common.backHome' | t }}</a></div>
  `
})
export class NotFoundPage {}
