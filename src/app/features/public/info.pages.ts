import { Component, DestroyRef, ElementRef, afterNextRender, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { GuestChatComponent } from '../../shared/guest-chat';
import { TranslatePipe } from '../../shared/pipes';
import { IconComponent } from '../../shared/icon';
import { PhoneArt } from '../../shared/kf-art';
import { I18nService } from '../../core/i18n.service';
import { SessionService } from '../../core/session.service';
import { environment } from '../../../environments/environment';

/* =====================================================================================
 * Fonctionnement (Bootstrap 5 : grille, cartes, onglets verticaux « Tab », accordéon « Collapse »,
 * barre de progression et infobulles « Tooltip »). Le JavaScript Bootstrap n'est chargé que sur cette page.
 * ===================================================================================== */
@Component({
  selector: 'kf-how',
  imports: [RouterLink, TranslatePipe, IconComponent],
  template: `
    <!-- En-tête -->
    <section class="how-hero text-white">
      <div class="container-xl position-relative">
        <div class="row align-items-center g-5 py-5 my-lg-3">
          <div class="col-lg-7">
            <span class="badge rounded-pill hero-badge mb-3"><i class="bi bi-diagram-3-fill" aria-hidden="true"></i>{{ 'site.how.tag' | t }}</span>
            <h1 class="hero-title fw-bold mb-3">{{ 'site.how.titleA' | t }} <span class="text-gold">{{ 'site.how.titleB' | t }}</span></h1>
            <p class="lead hero-lead mb-4">{{ 'site.how.intro' | t }}</p>
            <div class="d-flex flex-wrap gap-3 mb-4">
              <a routerLink="/register" class="btn btn-warning btn-lg px-4 fw-semibold">{{ 'home.ctaRegister' | t }} <i class="bi bi-arrow-right" aria-hidden="true"></i></a>
              <button type="button" class="btn btn-outline-light btn-lg px-4" (click)="scrollTo('parcours')"><i class="bi bi-signpost-split-fill" aria-hidden="true"></i>{{ 'site.how.stepsTag' | t }}</button>
            </div>
            <ul class="list-unstyled d-flex flex-wrap gap-2 mb-0 hero-chips">
              <li><i class="bi bi-list-check" aria-hidden="true"></i>{{ 'site.how.chip1' | t }}</li>
              <li data-bs-toggle="tooltip" data-bs-placement="bottom" [attr.data-bs-title]="'site.how.chip2Tip' | t" tabindex="0">
                <i class="bi bi-hourglass-split" aria-hidden="true"></i>{{ 'site.how.chip2' | t: { h: windowHours() } }}</li>
              <li><i class="bi bi-people-fill" aria-hidden="true"></i>{{ 'site.how.chip3' | t }}</li>
            </ul>
          </div>
          <div class="col-lg-5">
            <div class="hero-visual">
              <img src="photos/page-how.webp" alt="" width="760" height="880" class="hero-img" fetchpriority="high">
              <div class="card border-0 shadow-lg float-a">
                <span class="fa-ico"><i class="bi bi-hand-thumbs-up-fill" aria-hidden="true"></i></span>
                <span><strong class="d-block">{{ 'site.how.asideTitle' | t }}</strong><small class="text-body-secondary">{{ 'site.how.floatSub' | t }}</small></span>
              </div>
              <div class="card border-0 shadow-lg float-b" aria-hidden="true">
                <small class="text-body-secondary fw-semibold">{{ 'site.how.stepsTag' | t }}</small>
                <div class="mini-steps">
                  @for (s of steps; track s.n) { <span><i class="bi bi-check-lg"></i></span> }
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- Parcours -->
    <section class="py-5 bg-body-tertiary" id="parcours">
      <div class="container-xl py-lg-4">
        <header class="text-center mx-auto mb-5 sec-head">
          <span class="badge rounded-pill bg-primary-subtle text-primary-emphasis sec-badge">{{ 'site.how.stepsTag' | t }}</span>
          <h2 class="display-6 fw-bold mt-3 mb-2">{{ 'site.how.stepsTitle' | t }}</h2>
          <p class="lead text-body-secondary mb-0">{{ 'site.how.stepsSubTabs' | t }}</p>
        </header>

        <!-- Ordinateur : onglets verticaux Bootstrap -->
        <div class="row g-4 d-none d-lg-flex">
          <div class="col-lg-4">
            <div class="nav flex-column nav-pills step-nav" role="tablist" aria-orientation="vertical">
              @for (s of steps; track s.n; let i = $index) {
                <button class="nav-link" [class.active]="i === 0" [id]="'step-tab-' + i" type="button" role="tab"
                        data-bs-toggle="pill" [attr.data-bs-target]="'#step-pane-' + i" [attr.aria-controls]="'step-pane-' + i"
                        [attr.aria-selected]="i === 0" [attr.data-i]="i">
                  <span class="step-num">{{ pad(i + 1) }}</span>
                  <span class="flex-grow-1"><small>{{ 'site.how.step' | t }} {{ pad(i + 1) }}</small><strong>{{ 'site.how.t' + s.n | t }}</strong></span>
                  <i class="bi bi-chevron-right" aria-hidden="true"></i>
                </button>
              }
            </div>
          </div>
          <div class="col-lg-8">
            <div class="card step-stage border-0 shadow-lg h-100">
              <span class="stage-bignum" aria-hidden="true">{{ pad(active() + 1) }}</span>
              <div class="card-header bg-transparent border-0 px-4 px-xl-5 pt-4 pb-0">
                <div class="d-flex justify-content-between small fw-semibold text-body-secondary mb-2">
                  <span>{{ 'site.how.step' | t }} {{ active() + 1 }} {{ 'site.how.of' | t }} {{ steps.length }}</span>
                  <span>{{ progress() }} %</span>
                </div>
                <div class="progress stage-progress" role="progressbar" [attr.aria-valuenow]="progress()" aria-valuemin="0" aria-valuemax="100" aria-label="Progression">
                  <div class="progress-bar" [style.width.%]="progress()"></div>
                </div>
              </div>
              <div class="tab-content card-body px-4 px-xl-5 py-5 d-flex flex-column justify-content-center">
                @for (s of steps; track s.n; let i = $index) {
                  <div class="tab-pane fade" [class.show]="i === 0" [class.active]="i === 0" [id]="'step-pane-' + i" role="tabpanel"
                       [attr.aria-labelledby]="'step-tab-' + i" tabindex="0">
                    <div class="d-flex flex-column flex-xl-row align-items-start gap-4">
                      <span class="stage-icon"><kf-icon [name]="s.icon" [size]="38" /></span>
                      <div>
                        <span class="badge rounded-pill bg-warning-subtle text-warning-emphasis mb-3 actor"><i class="bi bi-person-fill" aria-hidden="true"></i>{{ 'site.how.a' + s.n | t }}</span>
                        <h3 class="display-6 fw-bold mb-3">{{ 'site.how.t' + s.n | t }}</h3>
                        <p class="fs-5 text-body-secondary mb-0">{{ 'how.s' + s.n | t: { hours: windowHours() } }}</p>
                      </div>
                    </div>
                  </div>
                }
              </div>
              <div class="card-footer bg-transparent border-0 px-4 px-xl-5 pb-4 pt-0 d-flex align-items-center justify-content-between gap-3">
                <button type="button" class="btn btn-outline-primary" (click)="go(active() - 1)" [disabled]="active() === 0">
                  <i class="bi bi-arrow-left" aria-hidden="true"></i>{{ 'site.how.prev' | t }}</button>
                <div class="stage-dots" aria-hidden="true">
                  @for (s of steps; track s.n; let i = $index) {
                    <button type="button" tabindex="-1" [class.on]="i === active()" [class.past]="i < active()" (click)="go(i)"></button>
                  }
                </div>
                <button type="button" class="btn btn-primary" (click)="go(active() + 1)" [disabled]="active() === steps.length - 1">
                  {{ 'site.how.next' | t }}<i class="bi bi-arrow-right" aria-hidden="true"></i></button>
              </div>
            </div>
          </div>
        </div>

        <!-- Mobile et tablette : accordéon Bootstrap -->
        <div class="accordion step-acc d-lg-none" id="stepsAcc">
          @for (s of steps; track s.n; let i = $index) {
            <div class="accordion-item">
              <h3 class="accordion-header">
                <button class="accordion-button" [class.collapsed]="i !== 0" type="button" data-bs-toggle="collapse"
                        [attr.data-bs-target]="'#acc-' + i" [attr.aria-expanded]="i === 0" [attr.aria-controls]="'acc-' + i">
                  <span class="step-num me-3">{{ pad(i + 1) }}</span>{{ 'site.how.t' + s.n | t }}
                </button>
              </h3>
              <div [id]="'acc-' + i" class="accordion-collapse collapse" [class.show]="i === 0" data-bs-parent="#stepsAcc">
                <div class="accordion-body">
                  <span class="badge rounded-pill bg-warning-subtle text-warning-emphasis mb-2 actor"><i class="bi bi-person-fill" aria-hidden="true"></i>{{ 'site.how.a' + s.n | t }}</span>
                  <p class="mb-0 text-body-secondary">{{ 'how.s' + s.n | t: { hours: windowHours() } }}</p>
                </div>
              </div>
            </div>
          }
        </div>
      </div>
    </section>

    <!-- Livraison -->
    <section class="py-5 bg-white">
      <div class="container-xl py-lg-4">
        <header class="text-center mx-auto mb-5 sec-head">
          <span class="badge rounded-pill bg-primary-subtle text-primary-emphasis sec-badge">{{ 'site.how.deliveryTag' | t }}</span>
          <h2 class="display-6 fw-bold mt-3 mb-2">{{ 'site.how.deliveryTitle' | t }}</h2>
          <p class="lead text-body-secondary mb-0">{{ 'site.how.deliverySub' | t }}</p>
        </header>
        <div class="row g-4">
          @for (d of delivery; track d.key) {
            <div class="col-md-4">
              <div class="card h-100 delivery-card" [class.is-later]="d.later">
                <div class="card-body p-4 p-xl-5">
                  <div class="d-flex justify-content-between align-items-start mb-4">
                    <span class="d-icon"><kf-icon [name]="d.icon" [size]="28" /></span>
                    @if (d.later) {
                      <span class="badge rounded-pill text-bg-warning" data-bs-toggle="tooltip" [attr.data-bs-title]="'how.' + d.key + 'Text' | t" tabindex="0">
                        <i class="bi bi-hourglass-split" aria-hidden="true"></i> {{ 'site.how.later' | t }}</span>
                    } @else {
                      <span class="badge rounded-pill bg-success-subtle text-success-emphasis"><i class="bi bi-check-circle-fill" aria-hidden="true"></i> {{ 'site.how.available' | t }}</span>
                    }
                  </div>
                  <h3 class="h4 fw-bold mb-2">{{ 'how.' + d.key | t }}</h3>
                  <p class="text-body-secondary mb-0">{{ 'how.' + d.key + 'Text' | t }}</p>
                </div>
              </div>
            </div>
          }
        </div>
      </div>
    </section>

    <!-- À retenir -->
    <section class="pb-5 bg-white">
      <div class="container-xl pb-lg-4">
        <div class="keep-card text-white">
          <i class="bi bi-shield-fill-check keep-deco" aria-hidden="true"></i>
          <div class="row g-4 align-items-center position-relative">
            <div class="col-lg-7">
              <span class="badge rounded-pill hero-badge mb-3"><i class="bi bi-lightbulb-fill" aria-hidden="true"></i>{{ 'site.how.asideTag' | t }}</span>
              <h2 class="display-6 fw-bold mb-3">{{ 'site.how.asideTitle' | t }}</h2>
              <p class="fs-5 mb-0 keep-text">{{ 'home.notMarketplace' | t }}</p>
            </div>
            <div class="col-lg-5">
              <div class="d-grid gap-3">
                <a routerLink="/register" class="btn btn-warning btn-lg fw-semibold">{{ 'home.ctaRegister' | t }} <i class="bi bi-arrow-right" aria-hidden="true"></i></a>
                <a routerLink="/security" class="btn btn-outline-light btn-lg"><i class="bi bi-shield-fill-check" aria-hidden="true"></i>{{ 'site.how.securityLink' | t }}</a>
                <a routerLink="/pricing" class="btn btn-outline-light btn-lg"><i class="bi bi-calculator-fill" aria-hidden="true"></i>{{ 'home.ctaPricing' | t }}</a>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  `,
  styles: `
    :host { display: block; }
    /* En-tête */
    .how-hero { position: relative; overflow: hidden; isolation: isolate;
      background: radial-gradient(40% 55% at 88% 12%, rgba(212, 175, 55, .12), rgba(212, 175, 55, 0) 70%),
        radial-gradient(50% 70% at 0% 100%, rgba(36, 70, 127, .7), rgba(36, 70, 127, 0) 70%), linear-gradient(135deg, #0b1f42, #07152e); }
    .how-hero::before { content: ""; position: absolute; inset: 0; z-index: -1; pointer-events: none;
      background-image: linear-gradient(rgba(255, 255, 255, .045) 1px, transparent 1px), linear-gradient(90deg, rgba(255, 255, 255, .045) 1px, transparent 1px);
      background-size: 48px 48px; -webkit-mask-image: radial-gradient(70% 80% at 30% 40%, #000, transparent); mask-image: radial-gradient(70% 80% at 30% 40%, #000, transparent); }
    .hero-badge { display: inline-flex; align-items: center; gap: .45rem; padding: .55rem 1rem; font-size: .9rem; font-weight: 600;
      color: #f1e0a8; background: rgba(212, 175, 55, .14); border: 1px solid rgba(212, 175, 55, .35); }
    .hero-title { font-family: var(--font-display); font-size: clamp(2.4rem, 5vw, 4rem); line-height: 1.06; letter-spacing: -.025em; color: #fff; }
    .text-gold { color: #e8cd78; }
    .hero-lead { max-width: 34em; color: rgba(255, 255, 255, .78); }
    .hero-chips li { display: inline-flex; align-items: center; gap: .45rem; padding: .5rem .9rem; border-radius: 999px; font-size: .9rem; font-weight: 500;
      background: rgba(255, 255, 255, .07); border: 1px solid rgba(255, 255, 255, .14); }
    .hero-chips li i { color: #e8cd78; }
    .hero-chips li[data-bs-toggle] { cursor: help; }
    .hero-visual { position: relative; max-width: 440px; margin: 0 auto; }
    .hero-img { display: block; width: 100%; height: auto; border-radius: 1.75rem; border: 1px solid rgba(255, 255, 255, .14);
      box-shadow: 0 40px 80px -30px rgba(0, 0, 0, .7), 0 0 0 10px rgba(255, 255, 255, .04); }
    .float-a { position: absolute; left: -2.5rem; bottom: 2.2rem; display: flex; flex-direction: row; align-items: center; gap: .8rem;
      padding: .9rem 1.1rem; max-width: 290px; border-radius: 1rem; color: #212529; }
    .fa-ico { width: 44px; height: 44px; flex: none; border-radius: 12px; display: grid; place-items: center; font-size: 1.2rem;
      color: #d4af37; background: linear-gradient(135deg, #24467f, #07152e); }
    .float-b { position: absolute; right: -1.8rem; top: 2rem; padding: .8rem 1rem; border-radius: 1rem; }
    .mini-steps { display: flex; gap: .3rem; margin-top: .4rem; }
    .mini-steps span { width: 22px; height: 22px; border-radius: 50%; display: grid; place-items: center; font-size: .75rem; color: #07152e; background: #d4af37; }

    /* En-têtes de section */
    .sec-head { max-width: 720px; }
    .sec-badge { padding: .55rem 1rem; font-size: .85rem; font-weight: 600; letter-spacing: .02em; }
    .sec-head h2 { font-family: var(--font-display); letter-spacing: -.02em; }

    /* Onglets verticaux */
    .step-nav { gap: .6rem; }
    .step-nav .nav-link { display: flex; align-items: center; gap: .9rem; width: 100%; padding: .8rem 1rem; text-align: left; border-radius: 14px;
      color: #495057; background: #fff; border: 1px solid var(--bs-border-color-translucent); transition: transform .2s, box-shadow .2s, border-color .2s; }
    .step-nav .nav-link:hover { border-color: #bcc8de; transform: translateX(4px); color: var(--bs-primary); }
    .step-nav .nav-link.active { color: #fff; border-color: transparent; background: linear-gradient(135deg, #102a56, #07152e);
      box-shadow: 0 16px 30px -18px rgba(16, 42, 86, .9); transform: translateX(6px); }
    .step-nav small { display: block; font-size: .7rem; font-weight: 600; text-transform: uppercase; letter-spacing: .08em; opacity: .65; }
    .step-nav strong { display: block; font-size: 1rem; }
    .step-num { width: 40px; height: 40px; flex: none; border-radius: 12px; display: inline-grid; place-items: center; font-weight: 800; font-size: .9rem;
      color: var(--bs-primary); background: var(--bs-primary-bg-subtle); }
    .nav-link.active .step-num { color: #07152e; background: #d4af37; }
    .step-stage { position: relative; overflow: hidden; border-radius: 1.5rem; }
    .stage-bignum { position: absolute; right: 1.5rem; bottom: -2.5rem; font-family: var(--font-display); font-weight: 900; font-size: 13rem; line-height: 1;
      color: rgba(16, 42, 86, .035); pointer-events: none; }
    .stage-progress { height: 8px; border-radius: 99px; background: var(--bs-primary-bg-subtle); }
    .stage-progress .progress-bar { border-radius: 99px; background: linear-gradient(90deg, #102a56, #d4af37); transition: width .5s ease; }
    .stage-icon { width: 88px; height: 88px; flex: none; border-radius: 24px; display: grid; place-items: center; color: #d4af37;
      background: linear-gradient(135deg, #24467f, #07152e); box-shadow: 0 18px 34px -18px rgba(16, 42, 86, .9); }
    .tab-pane h3 { font-family: var(--font-display); letter-spacing: -.02em; }
    .actor { display: inline-flex; align-items: center; gap: .35rem; padding: .45rem .8rem; font-weight: 600; }
    .stage-dots { display: flex; gap: .4rem; }
    .stage-dots button { width: 10px; height: 10px; padding: 0; border: 0; border-radius: 99px; background: #dee2e6; cursor: pointer; transition: width .3s, background .3s; }
    .stage-dots button.past { background: #a9b8d6; }
    .stage-dots button.on { width: 28px; background: #d4af37; }

    /* Accordéon */
    .step-acc { --bs-accordion-border-radius: 1rem; --bs-accordion-inner-border-radius: 1rem; --bs-accordion-active-bg: var(--bs-primary-bg-subtle);
      --bs-accordion-active-color: var(--bs-primary); --bs-accordion-btn-focus-box-shadow: 0 0 0 .2rem rgba(16, 42, 86, .2); }
    .step-acc .accordion-button { font-weight: 700; }

    /* Livraison */
    .delivery-card { border: 1px solid var(--bs-border-color-translucent); border-radius: 1.25rem; box-shadow: 0 18px 40px -30px rgba(16, 42, 86, .5);
      transition: transform .25s, box-shadow .25s; }
    .delivery-card:hover { transform: translateY(-6px); box-shadow: 0 28px 50px -28px rgba(16, 42, 86, .55); }
    .delivery-card.is-later { border: 2px dashed #ecd99a; background: #fffdf6; }
    .d-icon { width: 64px; height: 64px; border-radius: 18px; display: grid; place-items: center; color: #d4af37;
      background: linear-gradient(135deg, #24467f, #07152e); box-shadow: 0 14px 26px -16px rgba(16, 42, 86, .9); }
    .delivery-card .badge { display: inline-flex; align-items: center; gap: .3rem; padding: .45rem .75rem; }

    /* À retenir */
    .keep-card { position: relative; overflow: hidden; padding: clamp(2rem, 5vw, 3.5rem); border-radius: 1.75rem;
      background: radial-gradient(55% 85% at 100% 0%, rgba(212, 175, 55, .14), rgba(212, 175, 55, 0) 65%), linear-gradient(135deg, #102a56, #07152e);
      box-shadow: 0 40px 70px -40px rgba(7, 21, 46, .9); }
    .keep-card h2 { font-family: var(--font-display); color: #fff; }
    .keep-text { color: rgba(255, 255, 255, .78); max-width: 38em; }
    .keep-deco { position: absolute; right: -2rem; bottom: -4rem; font-size: 18rem; line-height: 1; color: rgba(255, 255, 255, .04); pointer-events: none; }

    @media (max-width: 991.98px) {
      .hero-visual { max-width: 380px; }
      .float-a { left: -.5rem; }
      .float-b { right: -.5rem; }
    }
    @media (prefers-reduced-motion: reduce) {
      .step-nav .nav-link, .delivery-card, .stage-progress .progress-bar, .stage-dots button { transition: none; }
    }
  `
})
export class HowItWorksPage {
  readonly windowHours = signal<number | string>('24');
  readonly active = signal(0);
  readonly steps = [
    { n: 1, icon: 'plus' }, { n: 2, icon: 'handshake' }, { n: 3, icon: 'wallet' }, { n: 4, icon: 'truck' },
    { n: 5, icon: 'check' }, { n: 6, icon: 'clock' }, { n: 7, icon: 'scale' }
  ];
  readonly progress = computed(() => Math.round((this.active() + 1) / this.steps.length * 100));
  readonly delivery = [
    { key: 'deliverySupplier', icon: 'truck', later: false },
    { key: 'deliveryHand', icon: 'handshake', later: false },
    { key: 'deliveryPartner', icon: 'store', later: true }
  ];
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  /** Module JavaScript de Bootstrap 5 (chargé à la demande, uniquement sur cette page). */
  private bs: typeof import('bootstrap') | null = null;

  constructor() {
    inject(HttpClient).get<{ securityWindowHours: number }>(`${environment.apiBase}/public/config`)
      .subscribe({ next: c => this.windowHours.set(c.securityWindowHours), error: () => {} });

    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      const root = this.host.nativeElement;
      // Onglet affiché par Bootstrap (« shown.bs.tab ») → étape active, barre de progression et points.
      const onShown = (e: Event) => {
        const i = (e.target as HTMLElement).dataset['i'];
        if (i != null) { this.active.set(Number(i)); }
      };
      root.addEventListener('shown.bs.tab', onShown);
      const tips: { dispose(): void }[] = [];
      let alive = true;
      import('bootstrap').then(bs => {
        if (!alive) { return; }
        this.bs = bs;
        root.querySelectorAll<HTMLElement>('[data-bs-toggle="tooltip"]').forEach(el => tips.push(new bs.Tooltip(el)));
      });
      destroyRef.onDestroy(() => { alive = false; root.removeEventListener('shown.bs.tab', onShown); tips.forEach(t => t.dispose()); });
    });
  }

  pad(n: number): string { return n.toString().padStart(2, '0'); }

  /** Précédent / Suivant / points : affiche l'onglet via l'API Tab de Bootstrap. */
  go(i: number): void {
    if (i < 0 || i >= this.steps.length) { return; }
    const el = this.host.nativeElement.querySelector<HTMLElement>('#step-tab-' + i);
    if (this.bs && el) { this.bs.Tab.getOrCreateInstance(el).show(); } else { this.active.set(i); }
  }

  scrollTo(id: string): void {
    const smooth = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
    this.host.nativeElement.querySelector('#' + id)?.scrollIntoView({ behavior: smooth as ScrollBehavior, block: 'start' });
  }
}

/* =====================================================================================
 * Sécurité (Bootstrap 5 : grille, cartes, onglets « Tab », infobulles « Tooltip », alerte).
 * Contenu réel du service uniquement ; le JavaScript Bootstrap n'est chargé que sur cette page.
 * ===================================================================================== */
@Component({
  selector: 'kf-security',
  imports: [RouterLink, TranslatePipe, PhoneArt],
  template: `
    <!-- En-tête -->
    <section class="sec-hero text-white">
      <div class="container-xl position-relative">
        <div class="row align-items-center g-5 py-5 my-lg-3">
          <div class="col-lg-6">
            <span class="badge rounded-pill gold-badge mb-3"><i class="bi bi-shield-fill-check" aria-hidden="true"></i>{{ 'site.mk.sPill' | t }}</span>
            <h1 class="hero-title fw-bold mb-3">{{ 'site.mk.sA' | t }}<br>{{ 'site.mk.sPre' | t }}<span class="text-gold">{{ 'site.mk.sB' | t }}</span></h1>
            <p class="lead hero-lead mb-4">{{ 'site.mk.sLead' | t }}</p>
            <div class="d-flex flex-wrap gap-3 mb-4">
              <a routerLink="/register" class="btn btn-warning btn-lg px-4 fw-semibold">{{ 'home.ctaRegister' | t }} <i class="bi bi-arrow-right" aria-hidden="true"></i></a>
              <a routerLink="/how-it-works" class="btn btn-outline-light btn-lg px-4"><i class="bi bi-diagram-3-fill" aria-hidden="true"></i>{{ 'nav.howItWorks' | t }}</a>
            </div>
            <ul class="list-unstyled d-flex flex-wrap gap-2 mb-0 hero-chips">
              @for (b of badges.slice(0, 3); track b.k) {
                <li data-bs-toggle="tooltip" data-bs-placement="bottom" [attr.data-bs-title]="'site.mk.' + b.k + 'X' | t" tabindex="0">
                  <i class="bi" [class]="'bi bi-' + b.bi" aria-hidden="true"></i>{{ 'site.mk.' + b.k + 'T' | t }}</li>
              }
            </ul>
          </div>
          <div class="col-lg-6">
            <div class="shield-stage" aria-hidden="true">
              <span class="ring r1"></span><span class="ring r2"></span><span class="ring r3"></span>
              <span class="shield-core"><i class="bi bi-shield-fill-check"></i></span>
              <div class="card border-0 shadow-lg chip-card c1">
                <span class="cc-ico"><i class="bi bi-lock-fill"></i></span>
                <span><strong class="d-block">{{ 'site.mk.b1T' | t }}</strong><small class="text-body-secondary">{{ 'site.mk.b1X' | t }}</small></span>
              </div>
              <div class="card border-0 shadow-lg chip-card c2">
                <span class="cc-ico"><i class="bi bi-person-check-fill"></i></span>
                <span><strong class="d-block">{{ 'site.mk.b2T' | t }}</strong><small class="text-body-secondary">{{ 'site.mk.b2X' | t }}</small></span>
              </div>
              <div class="card border-0 shadow-lg chip-card c3">
                <span class="cc-ico"><i class="bi bi-key-fill"></i></span>
                <span><strong class="d-block">{{ 'site.mk.b3T' | t }}</strong><small class="text-body-secondary">{{ 'site.mk.b3X' | t }}</small></span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- 4 piliers + écran du téléphone -->
    <section class="py-5 bg-body-tertiary">
      <div class="container-xl py-lg-4">
        <header class="text-center mx-auto mb-5 sec-head">
          <span class="badge rounded-pill bg-primary-subtle text-primary-emphasis sec-badge">{{ 'site.sec.pillarsTag' | t }}</span>
          <h2 class="display-6 fw-bold mt-3 mb-2">{{ 'site.sec.pillarsTitle' | t }}</h2>
          <p class="lead text-body-secondary mb-0">{{ 'site.sec.intro' | t }}</p>
        </header>
        <div class="row g-4 align-items-center">
          <div class="col-lg-7">
            <div class="row g-4">
              @for (it of pillars; track it.k) {
                <div class="col-sm-6">
                  <div class="card h-100 pillar">
                    <div class="card-body p-4">
                      <span class="p-ico mb-3"><i class="bi" [class]="'bi bi-' + it.bi" aria-hidden="true"></i></span>
                      <h3 class="h5 fw-bold mb-2">{{ 'site.mk.' + it.k + 'T' | t }}</h3>
                      <p class="text-body-secondary mb-0">{{ 'site.mk.' + it.k + 'X' | t }}</p>
                    </div>
                  </div>
                </div>
              }
            </div>
          </div>
          <div class="col-lg-5"><kf-phone-art /></div>
        </div>
      </div>
    </section>

    <!-- Parcours de l'argent (séquestre) -->
    <section class="py-5 bg-white">
      <div class="container-xl py-lg-4">
        <header class="text-center mx-auto mb-5 sec-head">
          <span class="badge rounded-pill bg-primary-subtle text-primary-emphasis sec-badge">{{ 'site.sec.flowTag' | t }}</span>
          <h2 class="display-6 fw-bold mt-3 mb-2">{{ 'site.sec.flowTitle' | t }}</h2>
          <p class="lead text-body-secondary mb-0">{{ 'site.mk.s1X' | t }}</p>
        </header>
        <ol class="flow list-unstyled row g-4 mb-0">
          @for (f of flow; track f.k; let i = $index) {
            <li class="col-md-4">
              <div class="flow-step text-center h-100">
                <span class="flow-num">{{ i + 1 }}</span>
                <span class="flow-ico"><i class="bi" [class]="'bi bi-' + f.bi" aria-hidden="true"></i></span>
                <h3 class="h5 fw-bold mt-3 mb-1">{{ 'site.mk.' + f.k | t }}</h3>
                <p class="text-body-secondary small mb-0">{{ 'site.sec.' + f.k + 'X' | t }}</p>
              </div>
            </li>
          }
        </ol>
      </div>
    </section>

    <!-- Six protections : onglets Bootstrap -->
    <section class="py-5 bg-body-tertiary">
      <div class="container-xl py-lg-4">
        <header class="text-center mx-auto mb-4 sec-head">
          <span class="badge rounded-pill bg-primary-subtle text-primary-emphasis sec-badge">{{ 'site.sec.gridTag' | t }}</span>
          <h2 class="display-6 fw-bold mt-3 mb-2">{{ 'site.sec.gridTitle' | t }}</h2>
          <p class="lead text-body-secondary mb-0">{{ 'site.sec.gridSub' | t }}</p>
        </header>
        <ul class="nav nav-pills prot-nav justify-content-center flex-wrap gap-2 mb-4" role="tablist">
          @for (p of protections; track p.k; let i = $index) {
            <li class="nav-item" role="presentation">
              <button class="nav-link" [class.active]="i === 0" [id]="'prot-tab-' + i" type="button" role="tab" data-bs-toggle="pill"
                      [attr.data-bs-target]="'#prot-pane-' + i" [attr.aria-controls]="'prot-pane-' + i" [attr.aria-selected]="i === 0">
                <i class="bi" [class]="'bi bi-' + p.bi" aria-hidden="true"></i>{{ 'securityPage.' + p.k + 'Title' | t }}
              </button>
            </li>
          }
        </ul>
        <div class="tab-content">
          @for (p of protections; track p.k; let i = $index) {
            <div class="tab-pane fade" [class.show]="i === 0" [class.active]="i === 0" [id]="'prot-pane-' + i" role="tabpanel"
                 [attr.aria-labelledby]="'prot-tab-' + i" tabindex="0">
              <div class="card prot-card border-0 shadow-lg mx-auto">
                <div class="card-body p-4 p-lg-5 d-flex flex-column flex-md-row align-items-md-center gap-4">
                  <span class="prot-ico"><i class="bi" [class]="'bi bi-' + p.bi" aria-hidden="true"></i></span>
                  <div>
                    <span class="text-uppercase small fw-semibold text-body-secondary">{{ pad(i + 1) }} / {{ pad(protections.length) }}</span>
                    <h3 class="h3 fw-bold mt-1 mb-2">{{ 'securityPage.' + p.k + 'Title' | t }}</h3>
                    <p class="fs-5 text-body-secondary mb-0">{{ 'securityPage.' + p.k + 'Text' | t }}</p>
                  </div>
                </div>
              </div>
            </div>
          }
        </div>

        <!-- Vigilance -->
        <div class="alert vigil d-flex gap-3 align-items-start mt-5 mb-0 mx-auto" role="note">
          <span class="vigil-ico"><i class="bi bi-exclamation-triangle-fill" aria-hidden="true"></i></span>
          <div>
            <h3 class="h5 fw-bold mb-1">{{ 'site.sec.warnTitle' | t }}</h3>
            <p class="mb-1">{{ 'securityPage.warning' | t }}</p>
            <p class="mb-0">{{ 'payment.noScreenshot' | t }}</p>
          </div>
        </div>
      </div>
    </section>

    <!-- Bandeau des 4 points + appel à l'action -->
    <section class="sec-band text-white">
      <div class="container-xl py-5">
        <div class="row g-4 text-center text-md-start">
          @for (b of badges; track b.k) {
            <div class="col-6 col-md-3">
              <div class="d-flex flex-column flex-md-row align-items-center gap-3">
                <span class="band-ico"><i class="bi" [class]="'bi bi-' + b.bi" aria-hidden="true"></i></span>
                <span><strong class="d-block">{{ 'site.mk.' + b.k + 'T' | t }}</strong><small class="band-sub">{{ 'site.mk.' + b.k + 'X' | t }}</small></span>
              </div>
            </div>
          }
        </div>
        <hr class="band-hr my-5">
        <div class="d-flex flex-column flex-md-row align-items-center justify-content-between gap-3">
          <p class="fs-4 fw-bold mb-0 text-center text-md-start">{{ 'site.how.asideTitle' | t }}</p>
          <div class="d-flex flex-wrap justify-content-center gap-3">
            <a routerLink="/register" class="btn btn-warning btn-lg fw-semibold px-4">{{ 'home.ctaRegister' | t }} <i class="bi bi-arrow-right" aria-hidden="true"></i></a>
            <a routerLink="/faq" class="btn btn-outline-light btn-lg px-4"><i class="bi bi-question-circle-fill" aria-hidden="true"></i>{{ 'nav.faq' | t }}</a>
          </div>
        </div>
      </div>
    </section>
  `,
  styles: `
    :host { display: block; }
    /* En-tête */
    .sec-hero { position: relative; overflow: hidden; isolation: isolate;
      background: radial-gradient(40% 60% at 75% 45%, rgba(36, 70, 127, .75), rgba(36, 70, 127, 0) 70%),
        radial-gradient(35% 50% at 90% 10%, rgba(212, 175, 55, .07), rgba(212, 175, 55, 0) 70%), linear-gradient(135deg, #0b1f42, #07152e); }
    .sec-hero::before { content: ""; position: absolute; inset: 0; z-index: -1; pointer-events: none;
      background-image: linear-gradient(rgba(255, 255, 255, .045) 1px, transparent 1px), linear-gradient(90deg, rgba(255, 255, 255, .045) 1px, transparent 1px);
      background-size: 48px 48px; -webkit-mask-image: radial-gradient(70% 80% at 30% 40%, #000, transparent); mask-image: radial-gradient(70% 80% at 30% 40%, #000, transparent); }
    .gold-badge { display: inline-flex; align-items: center; gap: .45rem; padding: .55rem 1rem; font-size: .9rem; font-weight: 600;
      color: #f1e0a8; background: rgba(212, 175, 55, .14); border: 1px solid rgba(212, 175, 55, .35); }
    .hero-title { font-family: var(--font-display); font-size: clamp(2.4rem, 5vw, 4rem); line-height: 1.06; letter-spacing: -.025em; color: #fff; }
    .text-gold { color: #e8cd78; }
    .hero-lead { max-width: 32em; color: rgba(255, 255, 255, .78); }
    .hero-chips li { display: inline-flex; align-items: center; gap: .45rem; padding: .5rem .9rem; border-radius: 999px; font-size: .9rem; font-weight: 600;
      cursor: help; background: rgba(255, 255, 255, .07); border: 1px solid rgba(255, 255, 255, .14); }
    .hero-chips li i { color: #e8cd78; }

    /* Bouclier central */
    .shield-stage { position: relative; height: 440px; display: grid; place-items: center; }
    .ring { position: absolute; border-radius: 50%; border: 1px solid rgba(169, 184, 214, .22); }
    .r1 { width: 220px; height: 220px; background: radial-gradient(circle, rgba(36, 70, 127, .65), rgba(36, 70, 127, 0) 70%); }
    .r2 { width: 320px; height: 320px; border-style: dashed; }
    .r3 { width: 420px; height: 420px; border-color: rgba(212, 175, 55, .18); }
    .shield-core { position: relative; width: 150px; height: 150px; border-radius: 40px; display: grid; place-items: center; font-size: 5rem; color: #07152e;
      background: linear-gradient(145deg, #f1e0a8, #d4af37 55%, #a8862a);
      box-shadow: 0 0 0 10px rgba(212, 175, 55, .12), 0 30px 60px -20px rgba(212, 175, 55, .55), inset 0 2px 0 rgba(255, 255, 255, .5); }
    .chip-card { position: absolute; display: flex; flex-direction: row; align-items: center; gap: .75rem; padding: .75rem 1rem; border-radius: 1rem; color: #212529; min-width: 210px; }
    .cc-ico { width: 40px; height: 40px; flex: none; border-radius: 12px; display: grid; place-items: center; color: #d4af37;
      background: linear-gradient(135deg, #24467f, #07152e); }
    .chip-card small { font-size: .78rem; }
    .c1 { top: 8%; left: 2%; }
    .c2 { top: 40%; right: 0; }
    .c3 { bottom: 6%; left: 10%; }

    /* En-têtes de section */
    .sec-head { max-width: 760px; }
    .sec-badge { padding: .55rem 1rem; font-size: .85rem; font-weight: 600; }
    .sec-head h2 { font-family: var(--font-display); letter-spacing: -.02em; }

    /* Piliers */
    .pillar { border: 1px solid var(--bs-border-color-translucent); border-radius: 1.25rem; box-shadow: 0 18px 40px -30px rgba(16, 42, 86, .5);
      transition: transform .25s, box-shadow .25s, border-color .25s; }
    .pillar:hover { transform: translateY(-5px); border-color: #bcc8de; box-shadow: 0 28px 50px -28px rgba(16, 42, 86, .55); }
    .p-ico, .flow-ico, .band-ico { display: grid; place-items: center; flex: none; }
    .p-ico { width: 56px; height: 56px; border-radius: 16px; font-size: 1.5rem; color: #d4af37; background: linear-gradient(135deg, #24467f, #07152e);
      box-shadow: 0 12px 24px -14px rgba(16, 42, 86, .9); }

    /* Parcours de l'argent */
    .flow { counter-reset: none; }
    .flow-step { position: relative; padding: 2rem 1.5rem; border-radius: 1.25rem; background: #fff; border: 1px solid var(--bs-border-color-translucent);
      box-shadow: 0 18px 40px -30px rgba(16, 42, 86, .5); }
    .flow li:not(:last-child) .flow-step::after { content: ""; position: absolute; top: 50%; right: -1.6rem; width: 1.2rem; height: 2px; z-index: 1;
      background: linear-gradient(90deg, #d4af37, #102a56); }
    .flow-num { position: absolute; top: 1rem; left: 1rem; width: 30px; height: 30px; border-radius: 50%; display: grid; place-items: center;
      font-size: .85rem; font-weight: 800; color: #07152e; background: #f1e0a8; }
    .flow-ico { width: 76px; height: 76px; margin: 0 auto; border-radius: 50%; font-size: 2rem; color: #d4af37;
      background: linear-gradient(135deg, #24467f, #07152e); box-shadow: 0 0 0 8px var(--bs-primary-bg-subtle); }

    /* Onglets des protections */
    .prot-nav .nav-link { display: inline-flex; align-items: center; gap: .5rem; padding: .6rem 1.1rem; border-radius: 999px; font-weight: 600;
      color: #495057; background: #fff; border: 1px solid var(--bs-border-color-translucent); }
    .prot-nav .nav-link:hover { color: var(--bs-primary); border-color: #bcc8de; }
    .prot-nav .nav-link.active { color: #fff; background: linear-gradient(135deg, #102a56, #07152e); border-color: transparent; box-shadow: 0 12px 24px -14px rgba(16, 42, 86, .9); }
    .prot-nav .nav-link.active i { color: #d4af37; }
    .prot-card { max-width: 900px; border-radius: 1.5rem; }
    .prot-ico { width: 96px; height: 96px; flex: none; border-radius: 28px; display: grid; place-items: center; font-size: 2.6rem; color: #d4af37;
      background: linear-gradient(135deg, #24467f, #07152e); box-shadow: 0 20px 36px -18px rgba(16, 42, 86, .9); }
    .vigil { max-width: 900px; border-radius: 1.25rem; padding: 1.25rem 1.5rem; color: #4d3d10; background: #f8f0d8; border: 1px solid #ecd99a; }
    .vigil-ico { width: 44px; height: 44px; flex: none; border-radius: 12px; display: grid; place-items: center; font-size: 1.3rem; color: #07152e; background: #d4af37; }

    /* Bandeau final */
    .sec-band { background: radial-gradient(50% 120% at 100% 0%, rgba(212, 175, 55, .12), rgba(212, 175, 55, 0) 60%), linear-gradient(135deg, #102a56, #07152e); }
    .band-ico { width: 52px; height: 52px; border-radius: 14px; font-size: 1.4rem; color: #d4af37; background: rgba(255, 255, 255, .07); border: 1px solid rgba(212, 175, 55, .3); }
    .band-sub { color: rgba(255, 255, 255, .7); }
    .band-hr { border-color: rgba(255, 255, 255, .18); opacity: 1; }

    @media (max-width: 991.98px) {
      .shield-stage { height: 380px; transform: scale(.9); }
    }
    @media (max-width: 767.98px) {
      .flow li .flow-step::after { display: none; }
    }
    @media (max-width: 575.98px) {
      .shield-stage { height: 280px; transform: none; margin: 0; }
      .chip-card, .r3 { display: none; }
      .r2 { width: 260px; height: 260px; }
      .r1 { width: 190px; height: 190px; }
      .shield-core { width: 120px; height: 120px; border-radius: 32px; font-size: 4rem; }
    }
    @media (prefers-reduced-motion: reduce) { .pillar { transition: none; } }
  `
})
export class SecurityPage {
  readonly pillars = [
    { k: 's1', bi: 'safe2-fill' }, { k: 's2', bi: 'lock-fill' }, { k: 's3', bi: 'person-vcard-fill' }, { k: 's4', bi: 'people-fill' }
  ];
  readonly badges = [
    { k: 'b1', bi: 'lock-fill' }, { k: 'b2', bi: 'person-check-fill' }, { k: 'b3', bi: 'key-fill' }, { k: 'b4', bi: 'clipboard2-check-fill' }
  ];
  readonly flow = [{ k: 'st1', bi: 'safe2-fill' }, { k: 'st2', bi: 'box-seam-fill' }, { k: 'st3', bi: 'cash-coin' }];
  readonly protections = [
    { k: 'verified', bi: 'person-vcard-fill' }, { k: 'payment', bi: 'patch-check-fill' }, { k: 'ledger', bi: 'journal-check' },
    { k: 'pin', bi: 'key-fill' }, { k: 'devices', bi: 'phone-fill' }, { k: 'dispute', bi: 'clipboard2-check-fill' }
  ];
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  constructor() {
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      const tips: { dispose(): void }[] = [];
      let alive = true;
      // Charge le JavaScript Bootstrap (onglets via data-bs-toggle, infobulles initialisées ici).
      import('bootstrap').then(bs => {
        if (!alive) { return; }
        this.host.nativeElement.querySelectorAll<HTMLElement>('[data-bs-toggle="tooltip"]').forEach(el => tips.push(new bs.Tooltip(el)));
      });
      destroyRef.onDestroy(() => { alive = false; tips.forEach(t => t.dispose()); });
    });
  }

  pad(n: number): string { return n.toString().padStart(2, '0'); }
}

type FaqCat = 'all' | 'start' | 'money' | 'tx' | 'account' | 'security';

/* =====================================================================================
 * FAQ : en-tête illustré, recherche instantanée, accordéon animé, appel vers l'assistance.
 * ===================================================================================== */
@Component({
  selector: 'kf-faq',
  imports: [TranslatePipe, RouterLink],
  template: `
    <!-- En-tête : recherche -->
    <section class="fq-hero text-white">
      <div class="container-xl position-relative py-5">
        <div class="row justify-content-center text-center py-lg-4">
          <div class="col-lg-9 col-xl-8">
            <span class="badge rounded-pill gold-badge mb-3"><i class="bi bi-patch-question-fill" aria-hidden="true"></i>FAQ</span>
            <h1 class="hero-title fw-bold mb-3">{{ 'site.faqPage.titleA' | t }} <span class="text-gold">{{ 'site.faqPage.titleB' | t }}</span></h1>
            <p class="lead hero-lead mx-auto mb-4">{{ 'site.faqIntro' | t }}</p>

            <div class="search-box mx-auto" role="search">
              <div class="input-group input-group-lg">
                <span class="input-group-text"><i class="bi bi-search" aria-hidden="true"></i></span>
                <label for="faq-q" class="visually-hidden">{{ 'site.faqPage.searchPh' | t }}</label>
                <input id="faq-q" type="search" class="form-control" [value]="query()" (input)="onSearch($any($event.target).value)" [placeholder]="'site.faqPage.searchPh' | t">
                @if (query()) {
                  <button type="button" class="btn btn-clear" (click)="onSearch('')"><i class="bi bi-x-circle-fill" aria-hidden="true"></i>{{ 'site.faqPage.clear' | t }}</button>
                }
              </div>
            </div>

            <ul class="list-unstyled d-flex flex-wrap justify-content-center gap-2 mt-4 mb-0 hero-stats">
              @for (c of catList.slice(1); track c) {
                <li><button type="button" class="stat-chip" (click)="pickCat(c); toList()"><i class="bi" [class]="'bi bi-' + catIcon[c]" aria-hidden="true"></i>{{ 'faq.cat.' + c | t }}<b>{{ countIn(c) }}</b></button></li>
              }
            </ul>
          </div>
        </div>
      </div>
    </section>

    <!-- Questions -->
    <section class="py-5 bg-body-tertiary" id="questions">
      <div class="container-xl py-lg-3">
        <div class="row g-4 g-xl-5">
          <!-- Catégories -->
          <aside class="col-lg-4 col-xl-3">
            <div class="side-sticky">
              <div class="card side-card d-none d-lg-block mb-4">
                <div class="card-body p-3">
                  <p class="side-title px-2 pt-1 mb-2">{{ 'faq.title' | t }}</p>
                  <div class="list-group list-group-flush" role="group" [attr.aria-label]="'faq.title' | t">
                    @for (c of catList; track c) {
                      <button type="button" class="list-group-item list-group-item-action cat-item" [class.active]="cat() === c" [attr.aria-pressed]="cat() === c" (click)="pickCat(c)">
                        <span class="cat-ico"><i class="bi" [class]="'bi bi-' + catIcon[c]" aria-hidden="true"></i></span>
                        <span class="flex-grow-1 text-start">{{ 'faq.cat.' + c | t }}</span>
                        <span class="badge rounded-pill cat-n">{{ countIn(c) }}</span>
                      </button>
                    }
                  </div>
                </div>
              </div>

              <!-- Mobile : catégories défilantes -->
              <div class="cats-scroll d-lg-none" role="group" [attr.aria-label]="'faq.title' | t">
                @for (c of catList; track c) {
                  <button type="button" class="btn cat-pill" [class.active]="cat() === c" [attr.aria-pressed]="cat() === c" (click)="pickCat(c)">
                    <i class="bi" [class]="'bi bi-' + catIcon[c]" aria-hidden="true"></i>{{ 'faq.cat.' + c | t }}<span class="badge rounded-pill">{{ countIn(c) }}</span>
                  </button>
                }
              </div>

              <div class="card help-mini d-none d-lg-block text-white">
                <div class="card-body p-4">
                  <span class="hm-ico mb-3"><i class="bi bi-headset" aria-hidden="true"></i></span>
                  <h2 class="h5 fw-bold text-white mb-2">{{ 'site.faqMore' | t }}</h2>
                  <p class="small hm-text mb-3">{{ 'site.faqPage.helpText' | t }}</p>
                  <a routerLink="/contact" class="btn btn-warning w-100 fw-semibold"><i class="bi bi-chat-dots-fill" aria-hidden="true"></i>{{ 'nav.contact' | t }}</a>
                </div>
              </div>
            </div>
          </aside>

          <!-- Liste -->
          <div class="col-lg-8 col-xl-9">
            <div class="d-flex align-items-center justify-content-between gap-3 mb-3">
              <h2 class="h4 fw-bold mb-0 list-head"><i class="bi" [class]="'bi bi-' + catIcon[cat()]" aria-hidden="true"></i>{{ 'faq.cat.' + cat() | t }}</h2>
              <span class="badge rounded-pill bg-primary-subtle text-primary-emphasis count-badge" aria-live="polite">{{ 'site.faqPage.count' | t: { n: visible().length } }}</span>
            </div>

            <div class="d-flex flex-column gap-3">
              @for (i of visible(); track i; let idx = $index) {
                <div class="card faq-card" [class.open]="open() === i">
                  <h3 class="m-0">
                    <button type="button" class="faq-q" (click)="toggle(i)" [attr.aria-expanded]="open() === i" [attr.aria-controls]="'faq-a' + i">
                      <span class="faq-num">{{ (idx + 1).toString().padStart(2, '0') }}</span>
                      <span class="faq-text">{{ 'faq.q' + i | t }}
                        @if (cat() === 'all') { <span class="badge rounded-pill faq-cat"><i class="bi" [class]="'bi bi-' + catIcon[catOf[i]]" aria-hidden="true"></i>{{ 'faq.cat.' + catOf[i] | t }}</span> }
                      </span>
                      <span class="faq-toggle" aria-hidden="true"><i class="bi bi-chevron-down"></i></span>
                    </button>
                  </h3>
                  <div class="faq-a" [id]="'faq-a' + i" role="region">
                    <div><div class="faq-body">
                      @for (b of blocks(i); track $index) {
                        @if (b.steps) {
                          <ol class="faq-steps">@for (s of b.lines; track $index) { <li>{{ s }}</li> }</ol>
                        } @else {
                          @for (s of b.lines; track $index) { <p>{{ s }}</p> }
                        }
                      }
                    </div></div>
                  </div>
                </div>
              } @empty {
                <div class="card empty-card text-center">
                  <div class="card-body p-5">
                    <span class="empty-ico mb-3"><i class="bi bi-search" aria-hidden="true"></i></span>
                    <p class="fw-semibold mb-3">{{ 'site.faqPage.none' | t }}</p>
                    <div class="d-flex flex-wrap justify-content-center gap-2">
                      <button type="button" class="btn btn-outline-primary" (click)="onSearch('')"><i class="bi bi-arrow-counterclockwise" aria-hidden="true"></i>{{ 'site.faqPage.clear' | t }}</button>
                      <a routerLink="/contact" class="btn btn-primary"><i class="bi bi-chat-dots-fill" aria-hidden="true"></i>{{ 'nav.contact' | t }}</a>
                    </div>
                  </div>
                </div>
              }
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- Aide -->
    <section class="py-5 bg-white">
      <div class="container-xl">
        <div class="card help-card text-white">
          <div class="card-body p-4 p-lg-5 d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-4">
            <div class="d-flex align-items-center gap-3 gap-lg-4">
              <span class="help-ico"><i class="bi bi-headset" aria-hidden="true"></i></span>
              <div><h2 class="h3 fw-bold mb-1 text-white">{{ 'site.faqMore' | t }}</h2><p class="mb-0 help-sub">{{ 'site.faqPage.helpText' | t }}</p></div>
            </div>
            <div class="d-flex flex-wrap gap-2">
              <a routerLink="/contact" class="btn btn-warning btn-lg fw-semibold px-4"><i class="bi bi-chat-dots-fill" aria-hidden="true"></i>{{ 'nav.contact' | t }}</a>
              <a routerLink="/pricing" class="btn btn-outline-light btn-lg px-4"><i class="bi bi-tag-fill" aria-hidden="true"></i>{{ 'nav.pricing' | t }}</a>
            </div>
          </div>
        </div>
      </div>
    </section>
  `,
  styles: `
    :host { display: block; }
    .fq-hero { position: relative; overflow: hidden; isolation: isolate;
      background: radial-gradient(45% 70% at 50% 0%, rgba(212, 175, 55, .14), rgba(212, 175, 55, 0) 70%), radial-gradient(50% 70% at 50% 100%, rgba(36, 70, 127, .7), rgba(36, 70, 127, 0) 70%), linear-gradient(135deg, #0b1f42, #07152e); }
    .fq-hero::before { content: ""; position: absolute; inset: 0; z-index: -1; pointer-events: none;
      background-image: linear-gradient(rgba(255, 255, 255, .045) 1px, transparent 1px), linear-gradient(90deg, rgba(255, 255, 255, .045) 1px, transparent 1px);
      background-size: 48px 48px; -webkit-mask-image: radial-gradient(60% 80% at 50% 40%, #000, transparent); mask-image: radial-gradient(60% 80% at 50% 40%, #000, transparent); }
    .gold-badge { display: inline-flex; align-items: center; gap: .45rem; padding: .55rem 1rem; font-size: .9rem; font-weight: 600;
      color: #f1e0a8; background: rgba(212, 175, 55, .14); border: 1px solid rgba(212, 175, 55, .35); }
    .hero-title { font-family: var(--font-display); font-size: clamp(2.2rem, 4.6vw, 3.6rem); line-height: 1.08; letter-spacing: -.025em; color: #fff; }
    .text-gold { color: #e8cd78; }
    .hero-lead { max-width: 36em; color: rgba(255, 255, 255, .78); }

    .search-box { max-width: 640px; padding: .45rem; border-radius: 1.25rem; background: rgba(255, 255, 255, .08); border: 1px solid rgba(255, 255, 255, .16);
      box-shadow: 0 30px 60px -30px rgba(0, 0, 0, .8); }
    .search-box .input-group { border-radius: 1rem; overflow: hidden; background: #fff; box-shadow: 0 0 0 1px rgba(16, 42, 86, .08); }
    .search-box .input-group-text { border: 0; background: #fff; color: #102a56; padding-left: 1.2rem; }
    .search-box .form-control { border: 0; box-shadow: none; padding-top: .95rem; padding-bottom: .95rem; }
    .search-box .input-group:focus-within { box-shadow: 0 0 0 4px rgba(212, 175, 55, .45); }
    .btn-clear { display: inline-flex; align-items: center; gap: .35rem; margin: .4rem; border-radius: .7rem !important; font-size: .85rem; font-weight: 600;
      color: #102a56; background: #e2e8f3; border: 0; }
    .btn-clear:hover { background: #bcc8de; }
    .stat-chip { display: inline-flex; align-items: center; gap: .5rem; padding: .5rem .6rem .5rem .9rem; border-radius: 999px; font-size: .88rem; font-weight: 600;
      color: #fff; background: rgba(255, 255, 255, .07); border: 1px solid rgba(255, 255, 255, .14); transition: background .2s, border-color .2s, transform .2s; }
    .stat-chip:hover { background: rgba(255, 255, 255, .14); border-color: rgba(212, 175, 55, .5); transform: translateY(-2px); }
    .stat-chip i { color: #e8cd78; }
    .stat-chip b { min-width: 1.6rem; padding: .1rem .45rem; border-radius: 999px; font-size: .75rem; color: #07152e; background: #e8cd78; }

    /* Colonne catégories */
    @media (min-width: 992px) { .side-sticky { position: sticky; top: 96px; } }
    .side-card, .faq-card, .empty-card { border: 1px solid rgba(16, 42, 86, .1); border-radius: 1.25rem; background: #fff;
      box-shadow: 0 1px 2px rgba(16, 42, 86, .06), 0 8px 16px -8px rgba(16, 42, 86, .12), 0 26px 50px -30px rgba(16, 42, 86, .35); }
    .side-title { font-size: .75rem; font-weight: 700; letter-spacing: .1em; text-transform: uppercase; color: #6b7a96; }
    .cat-item { display: flex; align-items: center; gap: .7rem; padding: .65rem .6rem; margin-bottom: .2rem; border: 0; border-radius: .8rem !important;
      font-weight: 600; font-size: .92rem; color: #102a56; }
    .cat-ico { width: 34px; height: 34px; flex: none; border-radius: 10px; display: grid; place-items: center; color: #102a56; background: #e2e8f3; transition: background .2s, color .2s; }
    .cat-n { color: #102a56; background: #e2e8f3; }
    .cat-item.active { color: #fff; background: linear-gradient(135deg, #24467f, #07152e); box-shadow: 0 12px 24px -14px rgba(16, 42, 86, .9); }
    .cat-item.active .cat-ico { color: #07152e; background: #d4af37; }
    .cat-item.active .cat-n { color: #07152e; background: #e8cd78; }
    .cats-scroll { display: flex; gap: .5rem; overflow-x: auto; margin: 0 -.75rem; padding: .2rem .75rem .6rem; scrollbar-width: none; }
    .cats-scroll::-webkit-scrollbar { display: none; }
    .cat-pill { flex: none; display: inline-flex; align-items: center; gap: .45rem; border-radius: 999px; padding: .5rem .9rem; font-weight: 600; font-size: .88rem;
      color: #102a56; background: #fff; border: 1px solid #bcc8de; box-shadow: 0 4px 10px -6px rgba(16, 42, 86, .35); }
    .cat-pill .badge { color: #102a56; background: #e2e8f3; }
    .cat-pill.active, .cat-pill.active:hover { color: #fff; background: #102a56; border-color: #102a56; }
    .cat-pill.active .badge { color: #07152e; background: #e8cd78; }
    .help-mini { border: 1px solid rgba(212, 175, 55, .3); border-radius: 1.25rem; overflow: hidden;
      background: radial-gradient(80% 60% at 100% 0%, rgba(212, 175, 55, .18), rgba(212, 175, 55, 0) 60%), linear-gradient(160deg, #102a56, #07152e);
      box-shadow: 0 26px 50px -28px rgba(7, 21, 46, .85); }
    .hm-ico { width: 48px; height: 48px; border-radius: 14px; display: grid; place-items: center; font-size: 1.35rem; color: #07152e; background: #d4af37; }
    .hm-text { color: rgba(255, 255, 255, .75); }

    /* Questions */
    .list-head { display: inline-flex; align-items: center; gap: .55rem; color: #102a56; font-family: var(--font-display); }
    .list-head i { color: #a8862a; }
    .count-badge { padding: .5rem .8rem; font-weight: 600; }
    .faq-card { overflow: hidden; border-left: 4px solid transparent; transition: border-color .25s, box-shadow .25s, transform .25s; }
    .faq-card:hover { border-left-color: #bcc8de; transform: translateY(-2px); }
    .faq-card.open { border-left-color: #d4af37;
      box-shadow: 0 1px 2px rgba(16, 42, 86, .06), 0 14px 24px -10px rgba(16, 42, 86, .18), 0 40px 70px -30px rgba(16, 42, 86, .45); }
    .faq-q { width: 100%; display: flex; align-items: center; gap: 1rem; padding: 1.15rem 1.3rem; background: none; border: 0; text-align: left;
      font: inherit; cursor: pointer; color: #0b1f42; }
    .faq-q:focus-visible { outline: 3px solid rgba(212, 175, 55, .6); outline-offset: -3px; border-radius: 1rem; }
    .faq-num { width: 44px; height: 44px; flex: none; border-radius: 12px; display: grid; place-items: center; font-family: var(--font-display); font-weight: 800; font-size: 1rem;
      color: #102a56; background: #f8f0d8; border: 1px solid #ecd99a; transition: background .25s, color .25s; }
    .open .faq-num { color: #d4af37; background: linear-gradient(135deg, #24467f, #07152e); border-color: transparent; }
    .faq-text { flex: 1; min-width: 0; font-weight: 700; font-size: 1.02rem; line-height: 1.4; }
    .faq-cat { display: inline-flex; align-items: center; gap: .3rem; margin-top: .4rem; padding: .3rem .6rem; font-size: .72rem; font-weight: 600;
      color: #0b1f42; background: #e2e8f3; }
    .faq-text .faq-cat { display: flex; width: fit-content; }
    .faq-toggle { width: 36px; height: 36px; flex: none; border-radius: 50%; display: grid; place-items: center; color: #102a56; background: #e2e8f3;
      transition: transform .35s, background .25s, color .25s; }
    .open .faq-toggle { transform: rotate(180deg); color: #07152e; background: #d4af37; }
    .faq-a { display: grid; grid-template-rows: 0fr; transition: grid-template-rows .4s ease; }
    .open .faq-a { grid-template-rows: 1fr; }
    .faq-a > div { overflow: hidden; }
    .faq-body { margin: 0 1.3rem 1.3rem calc(1.3rem + 44px + 1rem); padding: 1rem 1.2rem; border-radius: 1rem; color: #3f4b63; line-height: 1.65;
      background: #f6f8fc; border: 1px solid #e2e8f3; opacity: 0; transition: opacity .3s ease; }
    .open .faq-body { opacity: 1; transition-delay: .08s; }
    .faq-body p { margin: 0 0 .55rem; }
    .faq-body p:last-child, .faq-body ol:last-child { margin-bottom: 0; }
    .faq-steps { margin: .3rem 0 .7rem; padding: 0; list-style: none; counter-reset: st; display: flex; flex-direction: column; gap: .5rem; }
    .faq-steps li { counter-increment: st; position: relative; padding-left: 2.2rem; }
    .faq-steps li::before { content: counter(st); position: absolute; left: 0; top: .05rem; width: 1.55rem; height: 1.55rem; border-radius: 50%;
      display: grid; place-items: center; font-size: .75rem; font-weight: 800; color: #d4af37; background: #102a56; }
    .empty-ico { width: 64px; height: 64px; border-radius: 50%; display: inline-grid; place-items: center; font-size: 1.6rem; color: #102a56; background: #e2e8f3; }

    /* Aide */
    .help-card { border: 1px solid rgba(212, 175, 55, .3); border-radius: 1.75rem; overflow: hidden;
      background: radial-gradient(60% 120% at 100% 0%, rgba(212, 175, 55, .16), rgba(212, 175, 55, 0) 60%), linear-gradient(135deg, #102a56, #07152e);
      box-shadow: 0 0 0 6px rgba(16, 42, 86, .05), 0 40px 80px -36px rgba(7, 21, 46, .9); }
    .help-ico { width: 64px; height: 64px; flex: none; border-radius: 18px; display: grid; place-items: center; font-size: 1.8rem; color: #07152e; background: #d4af37;
      box-shadow: 0 0 0 8px rgba(212, 175, 55, .14); }
    .help-sub { color: rgba(255, 255, 255, .75); }

    @media (max-width: 575.98px) {
      .faq-q { padding: 1rem; gap: .75rem; }
      .faq-num { width: 38px; height: 38px; font-size: .9rem; }
      .faq-body { margin: 0 1rem 1rem; }
    }
    @media (prefers-reduced-motion: reduce) { .faq-a, .faq-body, .faq-toggle, .faq-card, .stat-chip { transition: none; } }
  `
})
export class FaqPage {
  private readonly i18n = inject(I18nService);
  /** Questions par catégorie, dans l'ordre d'affichage (les numéros i renvoient aux clés faq.q{i} / faq.a{i}). */
  private readonly groups: Record<Exclude<FaqCat, 'all'>, number[]> = {
    start: [8, 1, 9, 10, 31],
    money: [16, 17, 18, 19, 20, 21, 6, 22, 4, 7],
    tx: [23, 2, 24, 25, 26, 5],
    account: [11, 12, 13, 14, 15, 3],
    security: [27, 28, 29, 30]
  };
  readonly catList: FaqCat[] = ['all', 'start', 'money', 'tx', 'account', 'security'];
  /** Icône Bootstrap de chaque catégorie. */
  readonly catIcon: Record<FaqCat, string> = {
    all: 'grid-fill', start: 'rocket-takeoff-fill', money: 'wallet-fill', tx: 'bag-check-fill', account: 'person-badge-fill', security: 'shield-fill-check'
  };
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

  toList(): void {
    const smooth = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
    document.getElementById('questions')?.scrollIntoView({ behavior: smooth, block: 'start' });
  }

  private norm(s: string): string { return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(); }
}

/* =====================================================================================
 * Contact : en-tête illustré, trois canaux (e-mail, transaction en cours, FAQ),
 * questions fréquentes, rappel de vigilance. Aucun canal non encore ouvert n'est affiché comme disponible.
 * ===================================================================================== */
@Component({
  selector: 'kf-contact',
  imports: [TranslatePipe, RouterLink, GuestChatComponent],
  template: `
    <!-- En-tête -->
    <section class="ct-hero text-white">
      <div class="container-xl position-relative">
        <div class="row align-items-center g-5 py-5 my-lg-3">
          <div class="col-lg-6">
            <span class="badge rounded-pill gold-badge mb-3"><span class="live-dot" aria-hidden="true"></span>{{ 'site.assistance' | t }}</span>
            <h1 class="hero-title fw-bold mb-3">{{ 'site.contactPage.titleA' | t }} <span class="text-gold">{{ 'site.contactPage.titleB' | t }}</span></h1>
            <p class="lead hero-lead mb-4">{{ 'site.contactPage.intro' | t }}</p>
            <div class="d-flex flex-wrap gap-3">
              <button type="button" class="btn btn-warning btn-lg px-4 fw-semibold" (click)="toChannels()"><i class="bi bi-signpost-split-fill" aria-hidden="true"></i>{{ 'site.contactPage.channelsTag' | t }}</button>
              <a routerLink="/faq" class="btn btn-outline-light btn-lg px-4"><i class="bi bi-question-circle-fill" aria-hidden="true"></i>{{ 'site.contactPage.faqCta' | t }}</a>
            </div>
          </div>
          <div class="col-lg-6">
            <div class="photo-wrap mx-auto">
              <div class="photo-frame"><img src="photos/page-contact.webp" alt="" width="760" height="880" fetchpriority="high"></div>
              <div class="card float-card shadow-lg">
                <div class="card-body d-flex align-items-center gap-3 py-3 px-3">
                  <span class="fc-ico"><i class="bi bi-headset" aria-hidden="true"></i></span>
                  <span class="lh-sm"><strong class="d-block text-body-emphasis">{{ 'site.contactPage.floatTitle' | t }}</strong><small class="text-body-secondary">{{ 'site.contactPage.floatSub' | t }}</small></span>
                </div>
              </div>
              <div class="card float-chip shadow-lg">
                <div class="card-body d-flex align-items-center gap-2 py-2 px-3">
                  <span class="live-dot green" aria-hidden="true"></span><strong class="small text-body-emphasis">{{ 'site.contactPage.chatTag' | t }}</strong>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- Canaux -->
    <section class="py-5 bg-body-tertiary" id="canaux">
      <div class="container-xl py-lg-4">
        <header class="text-center mx-auto mb-5 sec-head">
          <span class="badge rounded-pill bg-primary-subtle text-primary-emphasis sec-badge"><i class="bi bi-signpost-split-fill" aria-hidden="true"></i>{{ 'site.contactPage.channelsTag' | t }}</span>
          <h2 class="display-6 fw-bold mt-3 mb-2">{{ 'site.contactPage.channelsTitle' | t }}</h2>
          <p class="lead text-body-secondary mb-0">{{ 'site.contactPage.channelsSub' | t }}</p>
        </header>

        <div class="row g-4 align-items-stretch">
          <!-- Service client par messagerie, ouvert à tous (même sans compte) : toute la carte ouvre la discussion. -->
          <div class="col-md-6 col-lg-4">
            <article class="card ch-card ch-click h-100" role="button" tabindex="0" [attr.aria-label]="'site.contactPage.chatCta' | t"
                     (click)="openChat()" (keydown.enter)="openChat()" (keydown.space)="$event.preventDefault(); openChat()">
              <div class="card-body p-4 p-xl-5 d-flex flex-column">
                <div class="d-flex justify-content-between align-items-start mb-4">
                  <span class="ch-ico"><i class="bi bi-chat-dots-fill" aria-hidden="true"></i></span>
                  <span class="badge rounded-pill bg-success-subtle text-success-emphasis ch-tag"><span class="live-dot green" aria-hidden="true"></span>{{ 'site.contactPage.chatTag' | t }}</span>
                </div>
                <h3 class="h4 fw-bold mb-2">{{ 'site.contactPage.chatTitle' | t }}</h3>
                <p class="text-body-secondary mb-0">{{ 'site.contactPage.chatText' | t }}</p>
                @if (email) {
                  <p class="small mt-3 mb-0"><i class="bi bi-envelope-fill text-primary me-1" aria-hidden="true"></i>{{ 'contact.email' | t }}
                    <a class="fw-semibold text-break" [href]="'mailto:' + email" (click)="$event.stopPropagation()">{{ email }}</a></p>
                }
                <div class="mt-auto pt-4">
                  <span class="btn btn-primary btn-lg w-100"><i class="bi bi-chat-text-fill" aria-hidden="true"></i>{{ 'site.contactPage.chatCta' | t }}</span>
                </div>
              </div>
            </article>
          </div>

          <div class="col-md-6 col-lg-4">
            <article class="card ch-card ch-featured h-100 text-white">
              <span class="glow" aria-hidden="true"></span>
              <div class="card-body p-4 p-xl-5 d-flex flex-column position-relative">
                <div class="mb-4"><span class="ch-ico gold"><i class="bi bi-shield-fill-exclamation" aria-hidden="true"></i></span></div>
                <h3 class="h4 fw-bold mb-2 text-white">{{ 'site.contactPage.txTitle' | t }}</h3>
                <p class="mb-0 on-dark">{{ 'contact.users' | t }}</p>
                <div class="mt-auto pt-4">
                  <a [routerLink]="session.isAuthenticated() ? '/app' : '/login'" class="btn btn-warning btn-lg w-100 fw-semibold">{{ 'site.contactPage.txCta' | t }} <i class="bi bi-arrow-right" aria-hidden="true"></i></a>
                </div>
              </div>
            </article>
          </div>

          <div class="col-md-12 col-lg-4">
            <article class="card ch-card h-100">
              <div class="card-body p-4 p-xl-5 d-flex flex-column">
                <div class="mb-4"><span class="ch-ico"><i class="bi bi-lightning-charge-fill" aria-hidden="true"></i></span></div>
                <h3 class="h4 fw-bold mb-2">{{ 'site.contactPage.faqTitle' | t }}</h3>
                <p class="text-body-secondary mb-0">{{ 'site.faqIntro' | t }}</p>
                <div class="mt-auto pt-4">
                  <a routerLink="/faq" class="btn btn-outline-primary btn-lg w-100">{{ 'site.contactPage.faqCta' | t }} <i class="bi bi-arrow-right" aria-hidden="true"></i></a>
                </div>
              </div>
            </article>
          </div>
        </div>
      </div>
    </section>

    <kf-guest-chat [open]="chatOpen()" (closed)="chatOpen.set(false)" />

    <!-- Questions fréquentes -->
    <section class="py-5 bg-white">
      <div class="container-xl py-lg-4">
        <div class="row g-5 align-items-center">
          <div class="col-lg-5">
            <span class="badge rounded-pill bg-primary-subtle text-primary-emphasis sec-badge"><i class="bi bi-patch-question-fill" aria-hidden="true"></i>{{ 'site.contactPage.topTag' | t }}</span>
            <h2 class="display-6 fw-bold mt-3 mb-3 q-title">{{ 'site.contactPage.topTitle' | t }}</h2>
            <p class="lead text-body-secondary mb-4">{{ 'site.faqIntro' | t }}</p>
            <a routerLink="/faq" class="btn btn-primary btn-lg px-4"><i class="bi bi-list-ul" aria-hidden="true"></i>{{ 'site.contactPage.allFaq' | t }}</a>
          </div>
          <div class="col-lg-7">
            <div class="d-flex flex-column gap-3">
              @for (i of topQuestions; track i) {
                <a routerLink="/faq" class="card q-card text-decoration-none">
                  <div class="card-body d-flex align-items-center gap-3 p-3 p-sm-4">
                    <span class="q-num">{{ i.toString().padStart(2, '0') }}</span>
                    <span class="flex-grow-1 min-w-0">
                      <strong class="d-block text-body-emphasis mb-1">{{ 'faq.q' + i | t }}</strong>
                      <small class="d-block text-body-secondary q-a">{{ 'faq.a' + i | t }}</small>
                    </span>
                    <span class="q-go" aria-hidden="true"><i class="bi bi-arrow-right"></i></span>
                  </div>
                </a>
              }
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- Vigilance -->
    <section class="pb-5 bg-white">
      <div class="container-xl">
        <div class="card vigil-card text-white">
          <div class="card-body p-4 p-lg-5">
            <div class="row g-4 align-items-center">
              <div class="col-md-auto text-center">
                <div class="shield-rings mx-auto"><i class="bi bi-shield-fill-check" aria-hidden="true"></i></div>
              </div>
              <div class="col-md">
                <span class="badge rounded-pill gold-badge mb-3"><i class="bi bi-exclamation-triangle-fill" aria-hidden="true"></i>{{ 'site.sec.warnTitle' | t }}</span>
                <p class="warn-text mb-4">{{ 'securityPage.warning' | t }}</p>
                <div class="d-flex flex-wrap gap-2 mb-4">
                  <span class="no-chip"><i class="bi bi-key-fill" aria-hidden="true"></i>{{ 'site.contactPage.noPassword' | t }}</span>
                  <span class="no-chip"><i class="bi bi-grid-3x3-gap-fill" aria-hidden="true"></i>PIN</span>
                  <span class="no-chip"><i class="bi bi-chat-square-dots-fill" aria-hidden="true"></i>{{ 'site.contactPage.noSms' | t }}</span>
                </div>
                <a routerLink="/security" class="btn btn-outline-light btn-lg px-4">{{ 'site.how.securityLink' | t }} <i class="bi bi-arrow-right" aria-hidden="true"></i></a>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  `,
  styles: `
    :host { display: block; }
    .ct-hero { position: relative; overflow: hidden; isolation: isolate;
      background: radial-gradient(40% 60% at 78% 45%, rgba(36, 70, 127, .7), rgba(36, 70, 127, 0) 70%), linear-gradient(135deg, #0b1f42, #07152e); }
    .ct-hero::before { content: ""; position: absolute; inset: 0; z-index: -1; pointer-events: none;
      background-image: linear-gradient(rgba(255, 255, 255, .045) 1px, transparent 1px), linear-gradient(90deg, rgba(255, 255, 255, .045) 1px, transparent 1px);
      background-size: 48px 48px; -webkit-mask-image: radial-gradient(70% 80% at 30% 40%, #000, transparent); mask-image: radial-gradient(70% 80% at 30% 40%, #000, transparent); }
    .gold-badge { display: inline-flex; align-items: center; gap: .5rem; padding: .55rem 1rem; font-size: .9rem; font-weight: 600;
      color: #f1e0a8; background: rgba(212, 175, 55, .14); border: 1px solid rgba(212, 175, 55, .35); }
    .live-dot { width: 8px; height: 8px; border-radius: 50%; background: #e8cd78; box-shadow: 0 0 0 0 rgba(232, 205, 120, .7); animation: ct-pulse 2s infinite; display: inline-block; flex: none; }
    .live-dot.green { background: #22a06b; box-shadow: 0 0 0 0 rgba(34, 160, 107, .6); }
    @keyframes ct-pulse { 70% { box-shadow: 0 0 0 8px rgba(0, 0, 0, 0); } 100% { box-shadow: 0 0 0 0 rgba(0, 0, 0, 0); } }
    .hero-title { font-family: var(--font-display); font-size: clamp(2.3rem, 4.6vw, 3.8rem); line-height: 1.07; letter-spacing: -.025em; color: #fff; }
    .text-gold { color: #e8cd78; }
    .hero-lead { max-width: 32em; color: rgba(255, 255, 255, .78); }
    .photo-wrap { position: relative; max-width: 460px; padding: 0 1.5rem 1.5rem; }
    .photo-frame { border-radius: 2rem; overflow: hidden; aspect-ratio: 760 / 760; border: 1px solid rgba(255, 255, 255, .18);
      box-shadow: 0 0 0 10px rgba(255, 255, 255, .05), 0 40px 80px -30px rgba(0, 0, 0, .75); }
    .photo-frame img { width: 100%; height: 100%; object-fit: cover; display: block; }
    .float-card, .float-chip { position: absolute; border: 1px solid rgba(16, 42, 86, .08); border-radius: 1rem; }
    .float-card { left: 0; bottom: 0; max-width: 290px; }
    .float-chip { right: 0; top: 1.5rem; border-radius: 999px; }
    .fc-ico { width: 44px; height: 44px; flex: none; border-radius: 12px; display: grid; place-items: center; font-size: 1.25rem; color: #d4af37;
      background: linear-gradient(135deg, #24467f, #07152e); }

    .sec-head { max-width: 760px; }
    .sec-badge { display: inline-flex; align-items: center; gap: .4rem; padding: .55rem 1rem; font-size: .85rem; font-weight: 600; }
    .sec-head h2, .q-title { font-family: var(--font-display); letter-spacing: -.02em; }

    /* Cartes : bordure fine + ombres superposées */
    .ch-card, .q-card { border: 1px solid rgba(16, 42, 86, .1); border-radius: 1.5rem; background: #fff;
      box-shadow: 0 1px 2px rgba(16, 42, 86, .06), 0 8px 16px -8px rgba(16, 42, 86, .12), 0 30px 60px -30px rgba(16, 42, 86, .35);
      transition: transform .25s, box-shadow .25s, border-color .25s; }
    .ch-card { border-top: 4px solid #102a56; overflow: hidden; }
    .ch-click { cursor: pointer; }
    .ch-card:hover, .ch-click:focus-visible { transform: translateY(-6px);
      box-shadow: 0 1px 2px rgba(16, 42, 86, .06), 0 14px 24px -10px rgba(16, 42, 86, .18), 0 40px 70px -30px rgba(16, 42, 86, .45); }
    .ch-click:focus-visible { outline: 3px solid rgba(212, 175, 55, .6); outline-offset: 3px; }
    .ch-ico { width: 60px; height: 60px; border-radius: 18px; display: grid; place-items: center; font-size: 1.6rem; color: #d4af37;
      background: linear-gradient(135deg, #24467f, #07152e); box-shadow: 0 12px 24px -14px rgba(16, 42, 86, .9); }
    .ch-ico.gold { color: #07152e; background: linear-gradient(135deg, #f1e0a8, #d4af37); box-shadow: 0 12px 24px -12px rgba(212, 175, 55, .8); }
    .ch-tag { display: inline-flex; align-items: center; gap: .4rem; padding: .45rem .75rem; }
    .ch-featured { position: relative; isolation: isolate; border: 1px solid rgba(212, 175, 55, .35); border-top: 4px solid #d4af37;
      background: radial-gradient(80% 60% at 100% 0%, rgba(212, 175, 55, .16), rgba(212, 175, 55, 0) 60%), linear-gradient(160deg, #102a56, #07152e);
      box-shadow: 0 30px 60px -28px rgba(7, 21, 46, .85); }
    .ch-featured:hover { box-shadow: 0 40px 70px -28px rgba(7, 21, 46, .95); }
    .on-dark { color: rgba(255, 255, 255, .78); }
    .glow { position: absolute; z-index: 0; width: 240px; height: 240px; right: -80px; bottom: -100px; border-radius: 50%; pointer-events: none;
      background: radial-gradient(circle, rgba(212, 175, 55, .28), transparent 65%); filter: blur(10px); animation: ct-drift 9s ease-in-out infinite alternate; }
    @keyframes ct-drift { to { transform: translate(-60px, -50px) scale(1.2); } }
    @media (min-width: 992px) { .ch-featured { transform: translateY(-12px); } .ch-featured:hover { transform: translateY(-18px); } }

    /* Questions */
    .q-card { border-radius: 1.25rem; border-left: 4px solid transparent; }
    .q-card:hover { transform: translateX(6px); border-left-color: #d4af37;
      box-shadow: 0 1px 2px rgba(16, 42, 86, .06), 0 14px 24px -10px rgba(16, 42, 86, .18), 0 34px 60px -30px rgba(16, 42, 86, .45); }
    .q-num { width: 52px; height: 52px; flex: none; border-radius: 14px; display: grid; place-items: center;
      font-family: var(--font-display); font-weight: 800; font-size: 1.15rem; color: #102a56; background: #f8f0d8; border: 1px solid #ecd99a; }
    .min-w-0 { min-width: 0; }
    .q-a { line-height: 1.5; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
    .q-go { width: 38px; height: 38px; flex: none; border-radius: 50%; display: grid; place-items: center; color: #102a56; background: #e2e8f3;
      transition: background .25s, color .25s, transform .25s; }
    .q-card:hover .q-go { background: #102a56; color: #d4af37; transform: rotate(-45deg); }

    /* Vigilance */
    .vigil-card { position: relative; overflow: hidden; border: 1px solid rgba(212, 175, 55, .3); border-radius: 1.75rem;
      background: radial-gradient(50% 90% at 0% 50%, rgba(212, 175, 55, .14), rgba(212, 175, 55, 0) 60%), linear-gradient(135deg, #102a56, #07152e);
      box-shadow: 0 0 0 6px rgba(16, 42, 86, .05), 0 40px 80px -36px rgba(7, 21, 46, .9); }
    .shield-rings { position: relative; width: 150px; height: 150px; border-radius: 50%; display: grid; place-items: center; font-size: 3.6rem; color: #d4af37;
      background: radial-gradient(circle, rgba(212, 175, 55, .18), rgba(212, 175, 55, 0) 70%);
      box-shadow: inset 0 0 0 1px rgba(212, 175, 55, .35), 0 0 0 16px rgba(212, 175, 55, .06), 0 0 0 32px rgba(212, 175, 55, .03); }
    .warn-text { font-family: var(--font-display); font-weight: 700; font-size: clamp(1.25rem, 2.3vw, 1.75rem); line-height: 1.35; color: #fff; max-width: 34em; }
    .no-chip { display: inline-flex; align-items: center; gap: .45rem; padding: .45rem .85rem; border-radius: 999px; font-size: .88rem; font-weight: 600;
      color: #fff; background: rgba(220, 53, 69, .16); border: 1px solid rgba(255, 120, 130, .35); text-decoration: line-through; text-decoration-color: rgba(255, 140, 150, .9); }
    .no-chip i { color: #ff9aa4; }

    @media (max-width: 575.98px) { .float-chip { display: none; } .photo-wrap { padding: 0 .5rem 1.5rem; } .shield-rings { width: 120px; height: 120px; font-size: 2.8rem; } }
    @media (prefers-reduced-motion: reduce) { .glow, .live-dot { animation: none; } .ch-card, .q-card, .q-go { transition: none; } }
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
    <div class="card card-body nf"><span class="eyebrow">404</span><h1>{{ 'common.notFound' | t }}</h1><a routerLink="/" class="btn btn-primary">{{ 'common.backHome' | t }}</a></div>
  `
})
export class NotFoundPage {}
