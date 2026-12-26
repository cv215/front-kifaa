export interface UserSummary {
  id: number;
  userCode: string;
  referralCode: string;
  email: string;
  phone: string;
  firstName: string | null;
  lastName: string | null;
  accountType: 'INDIVIDUAL' | 'BUSINESS' | 'STAFF';
  activeMode: 'CLIENT' | 'SUPPLIER' | null;
  emailVerified: boolean;
  phoneVerified: boolean;
  pinSet: boolean;
  roles: string[];
  permissions: string[];
  preferredLanguage: 'fr' | 'en';
  kycStatus: 'NONE' | 'DRAFT' | 'PENDING' | 'VERIFIED' | 'REJECTED';
  financialEnvironment: 'LIVE' | 'SANDBOX';
  /** Change à chaque nouvelle photo de profil ; null sans photo. */
  photoVersion: number | null;
  city: string | null;
  /** Raison sociale (comptes entreprise uniquement). */
  companyName?: string | null;
}

export interface TokenResponse {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  mustChangePassword: boolean;
  user: UserSummary;
}

export interface LoginResponse {
  deviceVerificationRequired: boolean;
  verificationChannel: 'SMS' | 'EMAIL' | null;
  tokens: TokenResponse | null;
}

export interface ApiError {
  status: number;
  code: string;
  message: string;
  fieldErrors?: Record<string, string>;
  /** Valeurs utiles au message (ex. minutes de blocage). */
  details?: Record<string, string>;
}

export interface Page<T> {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

export interface Balances {
  available: number;
  blocked: number;
  pendingPayout: number;
  referral: number;
  salesRevenue: number;
  incomingInProgress: number;
  environment: string;
}

export interface HistoryLine {
  entryId: number;
  journalReference: string;
  journalType: string;
  account: string;
  direction: 'DEBIT' | 'CREDIT';
  amount: number;
  relatedReference: string | null;
  description: string | null;
  createdAt: string;
}

export interface TxSummary {
  id: number;
  reference: string;
  type: 'PURCHASE' | 'SERVICE';
  status: string;
  myRole: 'CLIENT' | 'SUPPLIER' | 'OBSERVER';
  counterpartyName: string;
  counterpartyCode: string;
  amount: number;
  myTotal: number;
  createdAt: string;
  /** Description des conditions en vigueur, tronquée. */
  title: string | null;
  /** L'autre partie a une photo de profil. */
  counterpartyPhoto: boolean;
}

export interface TermsView {
  versionNo: number;
  amount: number;
  description: string;
  deliveryMode: string;
  shippingDelayDays: number;
  proposedByUserCode: string;
  clientAcceptedAt: string | null;
  supplierAcceptedAt: string | null;
  commissionCategory: string;
  commissionRuleVersion: number;
  commissionRate: number;
  commissionTotal: number;
  clientFee: number;
  supplierFee: number;
  clientTotal: number;
  supplierNet: number;
  createdAt: string;
}

export interface EventView { kind: string; label: string; actor: string; comment: string | null; at: string; }

export interface DisputeView {
  id: number; status: string; reason: string; openedBy: string; decisionType: string | null;
  decisionReason: string | null; clientRefund: number | null; supplierAmount: number | null;
  platformAmount: number | null; createdAt: string; decidedAt: string | null;
}

export interface TxDetail {
  summary: TxSummary;
  clientCode: string;
  supplierCode: string;
  clientName: string;
  supplierName: string;
  currentTerms: TermsView;
  termsHistory: TermsView[];
  timeline: EventView[];
  disputes: DisputeView[];
  releaseEligibleAt: string | null;
  environment: string;
  proofs: ProofView[];
}

/** Photo de preuve de livraison (reçu d’expédition, colis, arrivée, remise au client). */
export type ProofKind = 'SHIPPING_RECEIPT' | 'PARCEL' | 'ARRIVAL' | 'WITH_CLIENT' | 'ON_SITE';
export interface ProofView {
  id: number; kind: ProofKind; note: string | null; contentType: string; sizeBytes: number; uploadedBy: string; createdAt: string;
}

export interface PaymentView {
  reference: string; purpose: string; transactionId: number | null; method: string; amount: number; fee: number;
  total: number; status: string; environment: string; instructions: string | null;
  /** Code à composer si la demande de confirmation n'apparaît pas sur le téléphone (paiement en attente). */
  ussdCode: string | null;
  /** Page de paiement de l'opérateur (Orange Money…) : le client doit l'ouvrir, aucune demande n'arrive sur le téléphone. */
  checkoutUrl: string | null; createdAt: string; confirmedAt: string | null;
  /** Motif d'échec donné par le prestataire (SasPay), quand il en fournit un. */
  failureReason?: string | null;
}

export interface RecipientView { userCode: string; displayName: string; hasPhoto: boolean; accountType: string; }

export interface VerificationView {
  id: number; userId: number; profileType: 'CLIENT' | 'SUPPLIER' | 'BUSINESS'; status: string;
  rejectionReason: string | null; submittedAt: string | null; reviewedAt: string | null;
  requiredDocuments: string[]; documents: { id: number; documentType: string; contentType: string; sizeBytes: number; createdAt: string }[];
}
