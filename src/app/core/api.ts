import { HttpErrorResponse } from '@angular/common/http';
import { ApiError } from './models';
import { I18nService } from './i18n.service';
import { fcfa } from '../shared/pipes';

/** Clé d'idempotence par opération financière : un double clic ne crée jamais deux opérations. */
export function newIdempotencyKey(): string {
  return crypto.randomUUID();
}

/** Message d'erreur précis et traduit à partir du code d'erreur stable renvoyé par l'API. */
export function errorMessage(err: unknown, i18n: I18nService): string {
  if (err instanceof HttpErrorResponse) {
    const body = err.error as ApiError | null;
    if (err.status === 0) { return i18n.t('errors.NETWORK'); }
    if (err.status === 502 || err.status === 503 || err.status === 504) { return i18n.t('errors.UNAVAILABLE'); }
    if (body?.code) {
      const key = 'errors.' + body.code;
      const translated = i18n.t(key, moneyDetails(body.details, i18n));
      // Erreur serveur : la référence permet à l'assistance de retrouver la trace exacte dans les journaux.
      if (translated !== key) {
        // Motif donné par le prestataire de paiement (refus immédiat) : montré tel quel à la personne concernée.
        const withReason = body.details?.['reason'] ? `${translated} ${i18n.t('errors.reasonLabel')} ${body.details['reason']}` : translated;
        return body.details?.['reference'] ? `${withReason} (${i18n.t('errors.reference')} ${body.details['reference']})` : withReason;
      }
      if (body.fieldErrors) {
        return Object.entries(body.fieldErrors).map(([f, m]) => `${f}: ${m}`).join(' · ');
      }
      return body.message;
    }
  }
  return i18n.t('errors.INTERNAL_ERROR');
}

/** Montants renvoyés dans les détails d'erreur (ex. « max » : montant possible) : écrits en FCFA selon la langue. */
const MONEY_DETAILS = ['max'];
function moneyDetails(details: Record<string, string> | null | undefined, i18n: I18nService): Record<string, string> | undefined {
  if (!details) { return undefined; }
  const out: Record<string, string> = { ...details };
  for (const k of MONEY_DETAILS) {
    if (/^\d+$/.test(out[k] ?? '')) { out[k] = fcfa(Number(out[k]), i18n.lang()); }
  }
  return out;
}

/** Code d'erreur stable renvoyé par l'API (pour adapter l'affichage, ex. lien vers l'assistance). */
export function errorCode(err: unknown): string | null {
  return err instanceof HttpErrorResponse ? (err.error as ApiError | null)?.code ?? null : null;
}
