import { Pipe, PipeTransform, inject } from '@angular/core';
import { I18nService } from '../core/i18n.service';

@Pipe({ name: 't', pure: false })
export class TranslatePipe implements PipeTransform {
  private i18n = inject(I18nService);

  transform(key: string, params?: Record<string, string | number>): string {
    return this.i18n.t(key, params);
  }
}

/** Formateurs créés une seule fois (le pipe est réévalué à chaque rafraîchissement de l'écran). */
const FCFA_FORMAT: Record<string, Intl.NumberFormat> = {
  fr: new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 }),
  en: new Intl.NumberFormat('en-GB', { maximumFractionDigits: 0 })
};

/** Montant en FCFA, séparateurs selon la langue (aussi utilisable hors gabarit). */
export function fcfa(value: number, lang: string): string {
  return (FCFA_FORMAT[lang] ?? FCFA_FORMAT['fr']).format(value) + ' FCFA';
}

/** Montant en FCFA, séparateurs selon la langue. */
@Pipe({ name: 'fcfa', pure: false })
export class FcfaPipe implements PipeTransform {
  private i18n = inject(I18nService);

  transform(value: number | null | undefined): string {
    if (value === null || value === undefined) { return '—'; }
    return fcfa(value, this.i18n.lang());
  }
}

@Pipe({ name: 'dt', pure: false })
export class DateTimePipe implements PipeTransform {
  private i18n = inject(I18nService);

  transform(value: string | null | undefined): string {
    if (!value) { return '—'; }
    const locale = this.i18n.lang() === 'fr' ? 'fr-FR' : 'en-GB';
    return new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));
  }
}

export const SHARED_PIPES = [TranslatePipe, FcfaPipe, DateTimePipe] as const;
