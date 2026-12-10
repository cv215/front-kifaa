import { Injectable, signal } from '@angular/core';
import { FR } from '../i18n/fr';
import { EN } from '../i18n/en';

export type Lang = 'fr' | 'en';
type Dict = { [k: string]: string | Dict };

const LANG_KEY = 'kifaa.lang';

/** Internationalisation FR/EN de toute l'interface, changement de langue à chaud. */
@Injectable({ providedIn: 'root' })
export class I18nService {
  private readonly dicts: Record<Lang, Dict> = { fr: FR, en: EN };
  readonly lang = signal<Lang>(this.initial());

  use(lang: Lang): void {
    this.lang.set(lang);
    try { localStorage.setItem(LANG_KEY, lang); } catch { /* stockage indisponible */ }
    document.documentElement.lang = lang;
  }

  t(key: string, params?: Record<string, string | number>): string {
    let node: string | Dict | undefined = this.dicts[this.lang()];
    for (const part of key.split('.')) {
      if (node === undefined || typeof node === 'string') { return key; }
      node = node[part];
    }
    if (typeof node !== 'string') { return key; }
    return params ? node.replace(/\{(\w+)\}/g, (_, p) => String(params[p] ?? '')) : node;
  }

  private initial(): Lang {
    try {
      const saved = localStorage.getItem(LANG_KEY);
      if (saved === 'fr' || saved === 'en') { return saved; }
    } catch { /* ignore */ }
    return navigator.language?.startsWith('en') ? 'en' : 'fr';
  }
}
