import { Injectable, inject } from '@angular/core';
import { Location } from '@angular/common';
import { NavigationEnd, NavigationStart, Router } from '@angular/router';
import { filter } from 'rxjs';

/** Pages vers lesquelles « Retour » ne renvoie jamais (on prend alors la page parente). */
const NEVER_BACK_TO = ['/login', '/register', '/forgot-password', '/change-password'];

/**
 * Historique de navigation interne à l'application, pour le bouton « Retour » :
 * - si l'on est arrivé ici depuis une autre page de KIFAA, Retour y ramène (comme le bouton du navigateur,
 *   en conservant filtres et position) ;
 * - sinon (lien direct, nouvel onglet, page juste après la connexion), Retour mène à la page parente logique.
 */
@Injectable({ providedIn: 'root' })
export class BackNavService {
  private readonly router = inject(Router);
  private readonly location = inject(Location);
  private readonly stack: string[] = [];
  private popstate = false;

  constructor() {
    this.router.events.pipe(filter(e => e instanceof NavigationStart)).subscribe(e => {
      this.popstate = (e as NavigationStart).navigationTrigger === 'popstate';
    });
    this.router.events.pipe(filter((e): e is NavigationEnd => e instanceof NavigationEnd)).subscribe(e => {
      const url = e.urlAfterRedirects;
      const top = this.stack[this.stack.length - 1];
      if (url === top) { return; }
      if (this.popstate && this.stack[this.stack.length - 2] === url) { this.stack.pop(); return; }
      this.stack.push(url);
      if (this.stack.length > 50) { this.stack.shift(); }
    });
  }

  /** Page précédente utilisable, ou null. */
  previous(): string | null {
    const prev = this.stack[this.stack.length - 2];
    if (!prev) { return null; }
    const path = prev.split('?')[0];
    return NEVER_BACK_TO.some(p => path === p || path.startsWith(p + '/')) ? null : prev;
  }

  back(fallback: string): void {
    if (this.previous()) {
      this.location.back();
    } else {
      void this.router.navigateByUrl(fallback);
    }
  }
}
