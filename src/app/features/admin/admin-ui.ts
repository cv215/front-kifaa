/** Aides d'affichage partagées par les pages de la console d'administration. */

export type Tone = 'green' | 'amber' | 'red' | 'blue' | 'gray';

/** Couleur d'état d'un statut (transaction, paiement, utilisateur, KYC, demande) — couleur + libellé, jamais la couleur seule. */
export function statusTone(status: string | null | undefined): Tone {
  switch (status) {
    case 'COMPLETED': case 'ACTIVE': case 'VERIFIED': case 'APPROVED': case 'CONFIRMED': return 'green';
    case 'PENDING_ACCEPTANCE': case 'AWAITING_PAYMENT': case 'PENDING': case 'PENDING_APPROVAL': case 'PENDING_VALIDATION': case 'DRAFT': return 'amber';
    case 'DISPUTED': case 'SUSPENDED': case 'CLOSED': case 'REJECTED': case 'FAILED': case 'UNKNOWN': return 'red';
    case 'FUNDED': case 'SHIPPED': case 'RECEIVED': return 'blue';
    default: return 'gray';
  }
}

/** Icône d'une entrée du journal d'audit, d'après le domaine de l'action. */
export function auditIcon(action: string): string {
  const a = action.toUpperCase();
  if (a.includes('LOGIN') || a.includes('PASSWORD') || a.includes('DEVICE') || a.includes('PIN')) { return 'lock'; }
  if (a.includes('MESSAGE') || a.includes('ATTACHMENT')) { return 'send'; }
  if (a.includes('PHOTO')) { return 'camera'; }
  if (a.includes('KYC') || a.includes('DOCUMENT') || a.includes('VERIFICATION')) { return 'idCard'; }
  if (a.includes('DISPUTE')) { return 'scale'; }
  if (a.includes('PAYMENT') || a.includes('PAYOUT') || a.includes('TRANSFER') || a.includes('LEDGER')) { return 'wallet'; }
  if (a.includes('COMMISSION') || a.includes('FEE') || a.includes('CONFIG') || a.includes('CHANGE')) { return 'settings'; }
  if (a.includes('TX') || a.includes('TRANSACTION')) { return 'receipt'; }
  if (a.includes('USER') || a.includes('STAFF') || a.includes('ROLE')) { return 'user'; }
  return 'clock';
}

/** USER_LOGIN_UNBLOCKED → « User login unblocked » : lisible, sans perdre le code exact (affiché en infobulle). */
export function auditLabel(action: string): string {
  const s = action.replace(/[_.]+/g, ' ').trim().toLowerCase();
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** Initiales pour un avatar à partir d'un e-mail ou d'un nom. */
export function initialsOf(text: string | null | undefined): string {
  if (!text) { return '?'; }
  const base = text.includes('@') ? text.split('@')[0] : text;
  const parts = base.split(/[\s._-]+/).filter(Boolean);
  return ((parts[0]?.charAt(0) ?? '') + (parts[1]?.charAt(0) ?? '')).toUpperCase() || base.slice(0, 2).toUpperCase();
}

/** Rôles que le super administrateur peut confier à un membre du personnel (même liste que l'API). */
export const STAFF_ROLES = ['ADMIN', 'VERIFICATION_AGENT', 'FINANCE_AGENT', 'DISPUTE_AGENT', 'SUPPORT', 'AUDITOR',
  'CHAT_AGENT', 'ACTIVITY_VIEWER', 'MARKETING'];
