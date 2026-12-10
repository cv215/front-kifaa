import { Injectable, Signal, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../environments/environment';

/**
 * Photos de profil. L'API exige le jeton d'accès, donc une balise <img src> directe ne marche pas :
 * chaque photo est chargée une fois avec HttpClient puis servie depuis une URL blob: mise en cache.
 */
@Injectable({ providedIn: 'root' })
export class PhotoService {
  private readonly http = inject(HttpClient);
  private readonly cache = new Map<string, { version: string; url: ReturnType<typeof signal<string | null>> }>();

  /** URL affichable de la photo de `userCode` (null tant qu'elle charge, ou s'il n'y en a pas). */
  url(userCode: string, version: number | boolean | null | undefined): Signal<string | null> {
    const key = String(version ?? '');
    const hit = this.cache.get(userCode);
    if (hit && hit.version === key) {
      return hit.url;
    }
    if (hit?.url()) {
      URL.revokeObjectURL(hit.url()!);
    }
    const url = signal<string | null>(null);
    this.cache.set(userCode, { version: key, url });
    if (version) {
      this.http.get(`${environment.apiBase}/users/${encodeURIComponent(userCode)}/photo`, { responseType: 'blob' })
        .subscribe({ next: b => url.set(URL.createObjectURL(b)), error: () => url.set(null) });
    }
    return url;
  }

  /** Après un changement de sa propre photo : force le rechargement. */
  forget(userCode: string): void {
    const hit = this.cache.get(userCode);
    if (hit?.url()) {
      URL.revokeObjectURL(hit.url()!);
    }
    this.cache.delete(userCode);
  }

  clear(): void {
    for (const code of [...this.cache.keys()]) {
      this.forget(code);
    }
  }
}
