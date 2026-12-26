import { Component, computed, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { filter, map } from 'rxjs';
import { SessionService } from './core/session.service';
import { I18nService } from './core/i18n.service';
import { TranslatePipe } from './shared/pipes';
import { IconComponent } from './shared/icon';
import { ThemeService } from './core/theme.service';
import { VisitTrackerService } from './core/visit-tracker.service';
import { BackNavService } from './core/back-nav.service';
import { SeoService } from './core/seo.service';
import { VisitorInviteComponent } from './shared/visitor-invite';

type Layout = 'user' | 'admin' | 'auth' | 'public';

/**
 * Racine : trois mises en page.
 * - user   : espace connecté (/app) — menu latéral, géré par UserShell ;
 * - auth   : connexion / inscription — en-tête réduit (retour à l'accueil, langue) ;
 * - admin  : console d'administration (/admin) — menu latéral sombre, géré par AdminShell ;
 * - public : site vitrine — barre de navigation et pied de page sombre.
 */
@Component({
  selector: 'kf-root',
  host: { '(window:scroll)': 'onScroll()' },
  imports: [RouterOutlet, RouterLink, RouterLinkActive, TranslatePipe, IconComponent, VisitorInviteComponent],
  template: `
    @switch (layout()) {
      @case ('user') { <router-outlet /> }
      @case ('admin') { <router-outlet /> }

      @case ('auth') {
        <div class="auth-layout">
          <main class="auth-main"><router-outlet /></main>
          @if (!bareAuth()) {
          <footer class="auth-foot">
            <span>© KIFAA · {{ 'site.region' | t }}</span>
            <a routerLink="/security">{{ 'nav.security' | t }}</a>
            <a routerLink="/faq">{{ 'nav.faq' | t }}</a>
            <a routerLink="/contact">{{ 'site.assistance' | t }}</a>
            <a routerLink="/privacy">{{ 'privacy.link' | t }}</a>
            <a routerLink="/terms">{{ 'legal.termsShort' | t }}</a>
            <a routerLink="/legal">{{ 'legal.noticeTitle' | t }}</a>
          </footer>
          }
        </div>
      }

      @default {
        <div class="d-flex flex-column min-vh-100">
        <header class="site-top" [class.scrolled]="scrolled()">
          <nav class="navbar navbar-expand-xl" aria-label="Navigation principale">
            <div class="container-xl">
              <a routerLink="/" class="navbar-brand kf-brand" (click)="menuOpen.set(false)">
                <span class="brand-mark"><kf-icon name="shield" [size]="22" /></span><span class="wordmark">KIFAA</span>
              </a>
              <button class="navbar-toggler kf-toggler" type="button" (click)="menuOpen.set(!menuOpen())"
                      [attr.aria-expanded]="menuOpen()" aria-controls="main-nav" aria-label="Menu">
                <i class="bi" [class.bi-list]="!menuOpen()" [class.bi-x-lg]="menuOpen()" aria-hidden="true"></i>
              </button>
              <div id="main-nav" class="collapse navbar-collapse" [class.show]="menuOpen()">
                <ul class="navbar-nav mx-xl-auto" (click)="menuOpen.set(false)">
                  <li class="nav-item"><a class="nav-link" routerLink="/" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: true }" ariaCurrentWhenActive="page">{{ 'nav.home' | t }}</a></li>
                  <li class="nav-item"><a class="nav-link" routerLink="/features" routerLinkActive="active" ariaCurrentWhenActive="page">{{ 'nav.features' | t }}</a></li>
                  <li class="nav-item"><a class="nav-link" routerLink="/pricing" routerLinkActive="active" ariaCurrentWhenActive="page">{{ 'nav.pricing' | t }}</a></li>
                  <li class="nav-item"><a class="nav-link" routerLink="/security" routerLinkActive="active" ariaCurrentWhenActive="page">{{ 'nav.security' | t }}</a></li>
                  <li class="nav-item"><a class="nav-link" routerLink="/about" routerLinkActive="active" ariaCurrentWhenActive="page">{{ 'nav.about' | t }}</a></li>
                </ul>
                <div class="nav-actions">
                  <div class="lang-pick" (click)="$event.stopPropagation()">
                    <button type="button" class="btn btn-light lang-btn" (click)="langOpen.set(!langOpen())" [attr.aria-expanded]="langOpen()" aria-haspopup="listbox">
                      <span class="flag" [class.fr]="i18n.lang() === 'fr'" [class.en]="i18n.lang() === 'en'" aria-hidden="true"></span>
                      {{ i18n.lang() === 'fr' ? 'FR' : 'EN' }}
                      <i class="bi bi-chevron-down small" aria-hidden="true"></i>
                    </button>
                    @if (langOpen()) {
                      <ul class="dropdown-menu show shadow border-0 lang-menu" role="listbox">
                        <li><button type="button" class="dropdown-item" role="option" [class.active]="i18n.lang() === 'fr'" [attr.aria-selected]="i18n.lang() === 'fr'" (click)="i18n.use('fr'); langOpen.set(false)"><span class="flag fr" aria-hidden="true"></span>Français</button></li>
                        <li><button type="button" class="dropdown-item" role="option" [class.active]="i18n.lang() === 'en'" [attr.aria-selected]="i18n.lang() === 'en'" (click)="i18n.use('en'); langOpen.set(false)"><span class="flag en" aria-hidden="true"></span>English</button></li>
                      </ul>
                    }
                  </div>
                  <span class="nav-sep d-none d-xl-block" aria-hidden="true"></span>
                  @if (!session.isAuthenticated()) {
                    <a routerLink="/login" class="btn btn-link nav-login" (click)="menuOpen.set(false)"><i class="bi bi-box-arrow-in-right" aria-hidden="true"></i>{{ 'site.auth.signIn' | t }}</a>
                    <a routerLink="/register" class="btn btn-primary nav-cta" (click)="menuOpen.set(false)">{{ 'site.auth.signUp' | t }}<i class="bi bi-arrow-right" aria-hidden="true"></i></a>
                  } @else if (session.isStaff()) {
                    <a routerLink="/admin" class="btn btn-primary nav-cta" (click)="menuOpen.set(false)"><i class="bi bi-speedometer2" aria-hidden="true"></i>{{ 'admin.console.open' | t }}</a>
                  } @else {
                    <a routerLink="/app" class="btn btn-primary nav-cta" (click)="menuOpen.set(false)"><i class="bi bi-person-circle" aria-hidden="true"></i>{{ 'site.mySpace' | t }}</a>
                  }
                </div>
              </div>
            </div>
          </nav>
        </header>
        <main class="flex-grow-1" [class.container]="!fullBleed()"><router-outlet /></main>
        <footer class="site-foot text-white">
          <div class="container-xl py-5">
            <div class="row g-4">
              <div class="col-12 col-lg-5">
                <a routerLink="/" class="foot-logo d-inline-flex align-items-center gap-2 text-white text-decoration-none">
                  <kf-icon name="shield" [size]="30" class="foot-mark" /><span>KIFAA</span>
                </a>
                <p class="mt-3 mb-2 text-white-50">{{ 'common.slogan' | t }}</p>
                <p class="small text-white-50 mb-0">{{ 'common.notABank' | t }}</p>
              </div>
              <div class="col-6 col-md-4 col-lg-3">
                <h6 class="foot-h">{{ 'site.footA' | t }}</h6>
                <ul class="list-unstyled foot-list">
                  <li><a routerLink="/how-it-works">{{ 'nav.howItWorks' | t }}</a></li>
                  <li><a routerLink="/features">{{ 'nav.features' | t }}</a></li>
                  <li><a routerLink="/pricing">{{ 'nav.pricing' | t }}</a></li>
                  <li><a routerLink="/security">{{ 'nav.security' | t }}</a></li>
                  <li><a routerLink="/about">{{ 'nav.about' | t }}</a></li>
                </ul>
              </div>
              <div class="col-6 col-md-4 col-lg-2">
                <h6 class="foot-h">{{ 'site.footB' | t }}</h6>
                <ul class="list-unstyled foot-list">
                  <li><a routerLink="/faq">{{ 'nav.faq' | t }}</a></li>
                  <li><a routerLink="/contact">{{ 'nav.contact' | t }}</a></li>
                </ul>
              </div>
              <div class="col-12 col-md-4 col-lg-2">
                <h6 class="foot-h">{{ 'site.footC' | t }}</h6>
                <ul class="list-unstyled foot-list">
                  <li><a routerLink="/privacy">{{ 'privacy.link' | t }}</a></li>
                  <li><a routerLink="/terms">{{ 'legal.termsShort' | t }}</a></li>
                  <li><a routerLink="/legal">{{ 'legal.noticeTitle' | t }}</a></li>
                </ul>
              </div>
            </div>
            <hr class="border-secondary my-4">
            <div class="d-flex flex-wrap justify-content-between gap-2 small text-white-50">
              <span>© {{ year }} KIFAA · {{ 'site.region' | t }}</span>
              <span>Français / English</span>
            </div>
          </div>
        </footer>
        </div>
        <kf-visitor-invite />
      }
    }
  `,
  styles: `
    /* ----- Site public ----- */
    .site-top { position: sticky; top: 0; z-index: 1030; background: rgba(255, 255, 255, .9);
      -webkit-backdrop-filter: saturate(180%) blur(12px); backdrop-filter: saturate(180%) blur(12px);
      border-bottom: 1px solid var(--bs-border-color-translucent); }
    .site-top.scrolled { background: rgba(255, 255, 255, .97); box-shadow: 0 8px 28px -18px rgba(11, 31, 66, .45); }
    .site-top .navbar { padding: .7rem 0; }
    .kf-brand { display: inline-flex; align-items: center; gap: .6rem; margin-right: 1.5rem; }
    .brand-mark { width: 42px; height: 42px; border-radius: 12px; display: grid; place-items: center; color: var(--kf-gold);
      background: linear-gradient(135deg, #24467f, #07152e); box-shadow: 0 8px 16px -8px rgba(16, 42, 86, .7); }
    .wordmark { font-family: var(--font-display); font-size: 1.65rem; font-weight: 900; letter-spacing: -.01em; color: #0b1f42; }
    .site-top .nav-link { position: relative; font-size: .97rem; font-weight: 600; color: #495057; padding: .5rem 1rem; border-radius: 999px; }
    .site-top .nav-link:hover, .site-top .nav-link:focus-visible { color: var(--bs-primary); background: var(--bs-tertiary-bg); }
    .site-top .nav-link.active { color: var(--bs-primary); background: var(--bs-primary-bg-subtle); }
    .site-top .nav-link.active::after { content: ""; position: absolute; left: 50%; bottom: -.7rem; width: 26px; height: 3px; margin-left: -13px; border-radius: 3px; background: var(--kf-gold); }
    .nav-actions { display: flex; align-items: center; gap: .5rem; }
    .nav-sep { width: 1px; height: 26px; margin: 0 .35rem; background: var(--bs-border-color); }
    .nav-actions .btn { font-weight: 600; border-radius: 10px; padding: .6rem 1.15rem; white-space: nowrap; }
    .nav-actions .nav-login { display: inline-flex; margin: 0; align-items: center; gap: .45rem; font-size: 1rem; color: #212529; text-decoration: none; }
    .nav-login:hover { color: var(--bs-primary); background: var(--bs-tertiary-bg); }
    .nav-cta { box-shadow: 0 8px 18px -10px rgba(16, 42, 86, .8); }
    .lang-pick { position: relative; }
    .lang-btn { gap: .45rem; padding: .5rem .8rem !important; font-size: .9rem; border: 1px solid var(--bs-border-color); background: #fff; }
    .lang-menu { position: absolute; right: 0; top: calc(100% + .4rem); min-width: 160px; padding: .35rem; border-radius: 12px; }
    .lang-menu .dropdown-item { display: flex; align-items: center; gap: .6rem; border-radius: 8px; font-size: .92rem; padding: .5rem .7rem; }
    .flag { width: 22px; height: 15px; border-radius: 3px; flex: none; box-shadow: 0 0 0 1px rgba(0, 0, 0, .08); }
    .flag.fr { background: linear-gradient(90deg, #102a56 0 33.3%, #fff 33.3% 66.6%, #dc3545 66.6%); }
    .flag.en { background:
      linear-gradient(90deg, transparent 42%, #dc3545 42% 58%, transparent 58%),
      linear-gradient(180deg, transparent 38%, #dc3545 38% 62%, transparent 62%),
      linear-gradient(90deg, transparent 38%, #fff 38% 62%, transparent 62%),
      linear-gradient(180deg, transparent 32%, #fff 32% 68%, transparent 68%), #102a56; }
    .kf-toggler { border: 1px solid var(--bs-border-color); border-radius: 10px; padding: .3rem .6rem; font-size: 1.5rem; line-height: 1; color: #212529; }
    .kf-toggler:focus { box-shadow: 0 0 0 .2rem rgba(16, 42, 86, .25); }
    @media (max-width: 1199.98px) {
      .site-top .navbar-collapse { margin-top: .8rem; padding: .8rem 0 .4rem; border-top: 1px solid var(--bs-border-color); }
      .site-top .navbar-nav { gap: .15rem; }
      .site-top .nav-link { border-radius: 10px; padding: .7rem 1rem; }
      .site-top .nav-link.active::after { left: 0; top: 25%; bottom: auto; width: 3px; height: 50%; margin-left: 0; }
      .nav-actions { flex-wrap: wrap; margin-top: .8rem; }
      .nav-actions .nav-login, .nav-actions .nav-cta { flex: 1 1 200px; }
      .lang-menu { right: auto; left: 0; }
    }
    .site-foot { background: linear-gradient(180deg, #0b1f42, #07152e); border-top: 3px solid var(--kf-gold); }
    .foot-mark { color: var(--kf-gold); }
    .foot-logo span { font-family: var(--font-display); font-size: 1.5rem; font-weight: 800; letter-spacing: .02em; }
    .foot-h { margin: 0 0 .9rem; font-size: .78rem; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; color: rgba(255, 255, 255, .55); }
    .foot-list li + li { margin-top: .55rem; }
    .foot-list a { color: rgba(255, 255, 255, .85); text-decoration: none; font-size: .92rem; }
    .foot-list a:hover { color: #fff; text-decoration: underline; }

    /* ----- Authentification ----- */
    .auth-layout { min-height: 100vh; display: flex; flex-direction: column; background: var(--bg); }
    .auth-top { display: flex; align-items: center; justify-content: flex-end; gap: 1rem; padding: 1.4rem clamp(1rem, 4vw, 3.8rem); background: var(--surface); }
    .auth-top-actions { display: flex; align-items: center; gap: 1rem; font-size: .85rem; }
    .back { color: var(--ink-600); text-decoration: none; white-space: nowrap; }
    @media (max-width: 560px) { .back-label, .sep { display: none; } .back { font-size: 1.2rem; } }
    .back:hover { color: var(--ink-900); }
    .sep { width: 1px; height: 16px; background: var(--ink-600); opacity: .5; }
    .auth-main { flex: 1; display: grid; align-content: center; width: 100%; max-width: 1340px; margin: 0 auto; padding: 2.4rem clamp(1rem, 4vw, 3.8rem); }
    .auth-foot { display: flex; flex-wrap: wrap; gap: .5rem 1.2rem; padding: 1.4rem clamp(1rem, 4vw, 3.8rem) 2rem; font-size: .78rem; color: var(--ink-600); }
    .auth-foot a { color: var(--ink-600); text-decoration: none; }
    .auth-foot a:hover { color: var(--ink-900); }
  `
})
export class App {
  readonly session = inject(SessionService);
  readonly i18n = inject(I18nService);
  /** Instancié dès le démarrage pour appliquer le thème mémorisé sur toutes les pages. */
  private readonly theme = inject(ThemeService);
  readonly menuOpen = signal(false);
  /** Ombre de la barre de navigation dès que la page défile. */
  readonly scrolled = signal(false);
  onScroll(): void { this.scrolled.set(window.scrollY > 8); }
  readonly year = new Date().getFullYear();
  private readonly router = inject(Router);

  constructor() {
    inject(VisitTrackerService).start();
    inject(BackNavService); // historique interne pour les boutons « Retour »
    inject(SeoService); // titre, description, indexation et adresse canonique de chaque page
  }
  private readonly url = toSignal(this.router.events.pipe(
    filter((e): e is NavigationEnd => e instanceof NavigationEnd), map(e => e.urlAfterRedirects)), { initialValue: '' });

  readonly layout = computed<Layout>(() => {
    const u = this.url().split('?')[0];
    if (this.session.isAuthenticated() && !this.session.isStaff() && /^\/app(\/|$)/.test(u)) { return 'user'; }
    if (this.session.isAuthenticated() && this.session.isStaff() && /^\/admin(\/|$)/.test(u)) { return 'admin'; }
    if (/^\/(login|register|forgot-password|change-password)$/.test(u)) { return 'auth'; }
    return 'public';
  });
  /** Les pages vitrines gèrent leurs propres bandes pleine largeur. */
  readonly langOpen = signal(false);
  /** Connexion et Inscription : page épurée, sans pied de page. */
  readonly bareAuth = computed(() => /^\/(login|register|forgot-password)$/.test(this.url().split(/[?#]/)[0]));
  readonly fullBleed = computed(() => /^\/(how-it-works|pricing|security|faq|contact|features|about)?$/.test(this.url().split('?')[0]));
}
