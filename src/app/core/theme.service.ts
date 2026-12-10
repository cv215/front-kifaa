import { Injectable, effect, signal } from '@angular/core';

export type Theme = 'light' | 'dark';

const THEME_KEY = 'kifaa.theme';

/**
 * Mode clair / sombre de toute l'interface.
 * Choix mémorisé sur l'appareil ; à défaut, préférence du système.
 * Appliqué via l'attribut data-theme de <html> (les couleurs sont des variables CSS, cf. styles.css).
 */
@Injectable({ providedIn: 'root' })
export class ThemeService {
  readonly theme = signal<Theme>(this.initial());

  constructor() {
    effect(() => {
      const t = this.theme();
      document.documentElement.dataset['theme'] = t;
      document.documentElement.style.colorScheme = t;
    });
  }

  toggle(): void {
    this.set(this.theme() === 'dark' ? 'light' : 'dark');
  }

  set(t: Theme): void {
    this.theme.set(t);
    try { localStorage.setItem(THEME_KEY, t); } catch { /* stockage indisponible */ }
  }

  private initial(): Theme {
    try {
      const saved = localStorage.getItem(THEME_KEY);
      if (saved === 'light' || saved === 'dark') { return saved; }
    } catch { /* ignore */ }
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
}
