import { Component, computed, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { filter, map } from 'rxjs';
import { SessionService } from './core/session.service';
import { I18nService } from './core/i18n.service';
import { TranslatePipe } from './shared/pipes';
import { IconComponent } from './shared/icon';
import { ThemeToggle } from './shared/theme-toggle';
import { WorldMapBg } from './shared/world-map-bg';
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
  imports: [RouterOutlet, RouterLink, RouterLinkActive, TranslatePipe, IconComponent, ThemeToggle, WorldMapBg, VisitorInviteComponent],
  template: `
    @switch (layout()) {
      @case ('user') { <router-outlet /> }
      @case ('admin') { <router-outlet /> }

      @case ('auth') {
        <div class="auth-layout">
          <kf-world-map-bg />
          <header class="auth-top">
            <a routerLink="/" class="logo"><kf-icon name="shield" [size]="26" [stroke]="2" /><span class="wordmark">KIFAA</span></a>
            <div class="auth-top-actions">
              <a routerLink="/" class="back" [attr.aria-label]="'site.backHome' | t">← <span class="back-label">{{ 'site.backHome' | t }}</span></a>
              <span class="sep" aria-hidden="true"></span>
              <span class="lang">
                <button type="button" [class.on]="i18n.lang() === 'fr'" (click)="i18n.use('fr')" aria-label="Français">FR</button> /
                <button type="button" [class.on]="i18n.lang() === 'en'" (click)="i18n.use('en')" aria-label="English">EN</button>
              </span>
              <kf-theme-toggle />
            </div>
          </header>
          <main class="auth-main"><router-outlet /></main>
          <footer class="auth-foot">
            <span>© KIFAA · {{ 'site.region' | t }}</span>
            <a routerLink="/security">{{ 'nav.security' | t }}</a>
            <a routerLink="/faq">{{ 'nav.faq' | t }}</a>
            <a routerLink="/contact">{{ 'site.assistance' | t }}</a>
            <a routerLink="/privacy">{{ 'privacy.link' | t }}</a>
            <a routerLink="/terms">{{ 'legal.termsShort' | t }}</a>
            <a routerLink="/legal">{{ 'legal.noticeTitle' | t }}</a>
          </footer>
        </div>
      }

      @default {
        <header class="site-top">
          <a routerLink="/" class="logo" (click)="menuOpen.set(false)"><kf-icon name="shield" [size]="26" [stroke]="2" /><span class="wordmark">KIFAA</span></a>
          <button class="menu-toggle" type="button" (click)="menuOpen.set(!menuOpen())"
                  [attr.aria-expanded]="menuOpen()" aria-controls="main-nav">
            <span aria-hidden="true">☰</span><span class="sr-only">Menu</span>
          </button>
          <nav id="main-nav" [class.open]="menuOpen()" (click)="menuOpen.set(false)">
            <a routerLink="/how-it-works" routerLinkActive="active">{{ 'nav.howItWorks' | t }}</a>
            <a routerLink="/security" routerLinkActive="active">{{ 'nav.security' | t }}</a>
            <a routerLink="/pricing" routerLinkActive="active">{{ 'nav.pricing' | t }}</a>
            <a routerLink="/faq" routerLinkActive="active">{{ 'nav.faq' | t }}</a>
            <span class="lang">
              <button type="button" [class.on]="i18n.lang() === 'fr'" (click)="i18n.use('fr')" aria-label="Français">FR</button> /
              <button type="button" [class.on]="i18n.lang() === 'en'" (click)="i18n.use('en')" aria-label="English">EN</button>
            </span>
            <kf-theme-toggle (click)="$event.stopPropagation()" />
            @if (!session.isAuthenticated()) {
              <a routerLink="/login" class="btn btn-ghost">{{ 'nav.login' | t }}</a>
              <a routerLink="/register" class="btn btn-primary">{{ 'site.createAccount' | t }}</a>
            } @else if (session.isStaff()) {
              <a routerLink="/admin" class="btn btn-primary">{{ 'admin.console.open' | t }}</a>
            } @else {
              <a routerLink="/app" class="btn btn-primary">{{ 'site.mySpace' | t }}</a>
            }
          </nav>
        </header>
        <main [class.container]="!fullBleed()"><router-outlet /></main>
        <footer class="site-foot">
          <p class="foot-title"><strong>KIFAA</strong> <span aria-hidden="true">/</span> {{ 'common.slogan' | t }}</p>
          <p class="foot-links">
            <span>{{ 'site.region' | t }} · Français / English</span>
            <a routerLink="/contact">{{ 'nav.contact' | t }}</a>
            <a routerLink="/faq">{{ 'nav.faq' | t }}</a>
            <a routerLink="/security">{{ 'nav.security' | t }}</a>
            <a routerLink="/privacy">{{ 'privacy.link' | t }}</a>
            <a routerLink="/terms">{{ 'legal.termsShort' | t }}</a>
            <a routerLink="/legal">{{ 'legal.noticeTitle' | t }}</a>
          </p>
          <p class="foot-legal">{{ 'common.notABank' | t }}</p>
        </footer>
        <kf-visitor-invite />
      }
    }
  `,
  styles: `
    /* ----- Site public ----- */
    .logo { display: inline-flex; align-items: center; gap: .7rem; text-decoration: none; color: var(--brand); }
    .site-top { display: flex; align-items: center; gap: 1.5rem; padding: 1.1rem clamp(1rem, 4vw, 3.4rem); background: var(--surface);
      border-bottom: 1px solid var(--line); position: sticky; top: 0; z-index: 20; }
    .site-top nav { display: flex; align-items: center; gap: .3rem; margin-left: auto; flex-wrap: wrap; }
    .site-top nav > a:not(.btn) { color: var(--ink-600); text-decoration: none; font-size: .85rem; padding: .5rem .75rem; border-radius: 6px; }
    .site-top nav > a:not(.btn):hover, .site-top nav > a.active { color: var(--ink-900); background: var(--bg); }
    .site-top nav .btn { margin-left: .4rem; }
    .lang { font-size: .82rem; color: var(--ink-600); padding: 0 .6rem; white-space: nowrap; }
    .lang button { background: none; border: 0; padding: .2rem; font: inherit; color: var(--ink-600); cursor: pointer; }
    .lang button.on { color: var(--ink-900); font-weight: 700; }
    .menu-toggle { display: none; margin-left: auto; background: var(--surface); color: var(--ink-900); border: 1px solid var(--line); border-radius: 8px; padding: .4rem .7rem; font-size: 1.1rem; cursor: pointer; }
    @media (max-width: 980px) {
      .menu-toggle { display: block; }
      .site-top { flex-wrap: wrap; }
      .site-top nav { display: none; width: 100%; flex-direction: column; align-items: stretch; margin: 0; }
      .site-top nav.open { display: flex; }
      .site-top nav .btn { margin: .3rem 0 0; }
    }
    .site-foot { background: var(--deep); border-top: 1px solid var(--line); color: #fff; padding: 2.2rem clamp(1rem, 4vw, 3.4rem) 2.4rem; }
    .foot-title { font-family: var(--font-display); font-size: 1.15rem; margin: 0 0 .5rem; }
    .foot-title span { margin: 0 .4rem; color: var(--on-dark); }
    .foot-links { display: flex; flex-wrap: wrap; gap: .4rem 1rem; font-size: .78rem; color: var(--on-dark); margin: 0 0 .4rem; }
    .foot-links a { color: var(--on-dark); text-decoration: none; padding-left: 1rem; border-left: 1px solid #3A5560; }
    .foot-links a:hover { color: #fff; }
    .foot-legal { font-size: .74rem; color: #93AFAA; margin: 0; }

    /* ----- Authentification ----- */
    .auth-layout { min-height: 100vh; display: flex; flex-direction: column; background: var(--bg); }
    .auth-top { display: flex; align-items: center; justify-content: space-between; gap: 1rem; padding: 1.4rem clamp(1rem, 4vw, 3.8rem); background: var(--surface); }
    .auth-top-actions { display: flex; align-items: center; gap: 1rem; font-size: .85rem; }
    .back { color: var(--ink-600); text-decoration: none; white-space: nowrap; }
    @media (max-width: 560px) { .back-label, .sep { display: none; } .back { font-size: 1.2rem; } }
    .back:hover { color: var(--ink-900); }
    .sep { width: 1px; height: 16px; background: var(--ink-600); opacity: .5; }
    .auth-main { flex: 1; width: 100%; max-width: 1340px; margin: 0 auto; padding: 2.4rem clamp(1rem, 4vw, 3.8rem); }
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
  readonly fullBleed = computed(() => /^\/(how-it-works|pricing|security|faq|contact)?$/.test(this.url().split('?')[0]));
}
