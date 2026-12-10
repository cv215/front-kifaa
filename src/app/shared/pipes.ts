import { Pipe, PipeTransform, inject } from '@angular/core';
import { I18nService } from '../core/i18n.service';

@Pipe({ name: 't', pure: false })
export class TranslatePipe implements PipeTransform {
  private i18n = inject(I18nService);

  transform(key: string, params?: Record<string, string | number>): string {
    return this.i18n.t(key, params);
  }
}

/** Montant en FCFA, séparateurs selon la langue. */
@Pipe({ name: 'fcfa', pure: false })
export class FcfaPipe implements PipeTransform {
  private i18n = inject(I18nService);

  transform(value: number | null | undefined): string {
    if (value === null || value === undefined) { return '—'; }
    const locale = this.i18n.lang() === 'fr' ? 'fr-FR' : 'en-GB';
    return new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(value) + ' FCFA';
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
