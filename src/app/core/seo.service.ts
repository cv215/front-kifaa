import { DOCUMENT, Injectable, effect, inject, signal } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';
import { NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs';
import { I18nService } from './i18n.service';
import { SITE_NAME, seoFor } from './seo-pages';

/**
 * Met à jour à chaque navigation le titre de l'onglet, la description, l'indexation (robots),
 * l'adresse canonique et les balises de partage (WhatsApp, Facebook…).
 * Les pages statiques produites au build (scripts/seo-build.mjs) portent déjà ces balises
 * pour les robots qui n'exécutent pas JavaScript ; ce service les tient à jour dans l'application.
 */
@Injectable({ providedIn: 'root' })
export class SeoService {
  private router = inject(Router);
  private title = inject(Title);
  private meta = inject(Meta);
  private doc = inject(DOCUMENT);
  private i18n = inject(I18nService);
  private readonly url = signal('/');

  constructor() {
    this.router.events.pipe(filter(e => e instanceof NavigationEnd))
      .subscribe(e => this.url.set((e as NavigationEnd).urlAfterRedirects));
    effect(() => this.apply(this.url(), this.i18n.lang()));
  }

  private apply(url: string, lang: 'fr' | 'en'): void {
    const page = seoFor(url);
    if (!page) {
      // Espaces connectés, liens à usage unique, page introuvable : jamais dans les résultats.
      this.title.setTitle(SITE_NAME);
      this.meta.updateTag({ name: 'robots', content: 'noindex, nofollow' });
      this.meta.removeTag('name="description"');
      this.canonical(null);
      return;
    }
    const title = page.title[lang];
    const description = page.description[lang];
    const href = this.doc.location.origin + '/' + page.path;
    this.title.setTitle(title);
    this.meta.updateTag({ name: 'description', content: description });
    this.meta.updateTag({ name: 'robots', content: page.index ? 'index, follow' : 'noindex, nofollow' });
    this.meta.updateTag({ property: 'og:title', content: title });
    this.meta.updateTag({ property: 'og:description', content: description });
    this.meta.updateTag({ property: 'og:url', content: href });
    this.meta.updateTag({ name: 'twitter:title', content: title });
    this.meta.updateTag({ name: 'twitter:description', content: description });
    this.canonical(href);
  }

  private canonical(href: string | null): void {
    let link = this.doc.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!href) { link?.remove(); return; }
    if (!link) {
      link = this.doc.createElement('link');
      link.rel = 'canonical';
      this.doc.head.appendChild(link);
    }
    link.href = href;
  }
}
