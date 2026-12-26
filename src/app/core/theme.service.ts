import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs';

export type Theme = 'light' | 'dark';

const THEME_KEY = 'kifaa.theme';

/**
 * Mode clair / sombre de l'interface.
 * Choix mémorisé sur l'appareil ; à défaut, préférence du système.
 * Le mode sombre ne s'applique qu'aux espaces connectés (/app, /admin), où se trouve le bouton de bascule :
 * le site public et les pages de connexion, conçus pour un fond clair, restent toujours en clair.
 * Appliqué via les attributs data-theme (variables KIFAA) et data-bs-theme (Bootstrap) de <html>, cf. styles.css.
 */
@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly router = inject(Router);
  /** Préférence choisie (affichée par le bouton de bascule). */
  readonly theme = signal<Theme>(this.initial());
  private readonly inApp = signal(ThemeService.isAppUrl(location.pathname));
  /** Thème réellement appliqué à la page affichée. */
  readonly applied = computed<Theme>(() => (this.inApp() ? this.theme() : 'light'));

  constructor() {
    this.router.events.pipe(filter(e => e instanceof NavigationEnd))
      .subscribe(e => this.inApp.set(ThemeService.isAppUrl((e as NavigationEnd).urlAfterRedirects)));
    effect(() => {
      const t = this.applied();
      const html = document.documentElement;
      html.dataset['theme'] = t;
      // Mode sombre natif de Bootstrap 5.3 : champs, listes, tableaux, menus et fenêtres suivent le thème.
      html.setAttribute('data-bs-theme', t);
      html.style.colorScheme = t;
    });
  }

  toggle(): void {
    this.set(this.theme() === 'dark' ? 'light' : 'dark');
  }

  set(t: Theme): void {
    this.theme.set(t);
    try { localStorage.setItem(THEME_KEY, t); } catch { /* stockage indisponible */ }
  }

  private static isAppUrl(url: string): boolean {
    return /^\/(app|admin)(\/|\?|#|$)/.test(url);
  }

  private initial(): Theme {
    try {
      const saved = localStorage.getItem(THEME_KEY);
      if (saved === 'light' || saved === 'dark') { return saved; }
    } catch { /* ignore */ }
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
}
