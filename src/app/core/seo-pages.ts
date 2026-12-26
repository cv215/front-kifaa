/**
 * Référencement : titre, description et indexation de chaque page.
 * Fichier sans dépendance Angular : il est lu aussi par scripts/seo-build.mjs (pages HTML statiques,
 * sitemap.xml, robots.txt générés après la compilation). Une seule source pour les deux.
 *
 * Règles : titre ≤ 60 caractères, description ≤ 160, mots que les gens tapent réellement
 * (paiement sécurisé, tiers de confiance, Mobile Money, Cameroun) ; uniquement des affirmations
 * déjà présentes dans les textes de l'application.
 */
export interface SeoPage {
  path: string;
  title: { fr: string; en: string };
  description: { fr: string; en: string };
  /** Présente dans sitemap.xml et ouverte aux moteurs. */
  index: boolean;
  /** Priorité relative dans le sitemap (0 à 1). */
  priority?: number;
}

export const SITE_NAME = 'KIFAA';

export const SEO_PAGES: SeoPage[] = [
  {
    path: '', index: true, priority: 1,
    title: {
      fr: 'KIFAA — Paiement sécurisé et tiers de confiance au Cameroun',
      en: 'KIFAA — Secure payments and trusted escrow in Cameroon'
    },
    description: {
      fr: 'Achetez et vendez en confiance au Cameroun : KIFAA garde le paiement jusqu’à la réception du bien. Pour vos ventes WhatsApp, Facebook ou en personne.',
      en: 'Buy and sell safely in Cameroon: KIFAA holds the payment until the goods are received. For deals made on WhatsApp, Facebook or in person.'
    }
  },
  {
    path: 'how-it-works', index: true, priority: 0.9,
    title: { fr: 'Comment ça marche : paiement sécurisé en 7 étapes | KIFAA', en: 'How it works: secure payment in 7 steps | KIFAA' },
    description: {
      fr: 'De l’accord à la libération des fonds : paiement bloqué, livraison, confirmation de réception et délai de sécurité. Chaque étape est validée et horodatée.',
      en: 'From agreement to release of funds: payment held, delivery, receipt confirmation and a safety period. Every step is validated and time-stamped.'
    }
  },
  {
    path: 'features', index: true, priority: 0.7,
    title: { fr: 'Fonctionnalités : paiement protégé, Mobile Money, suivi | KIFAA', en: 'Features: protected payment, Mobile Money, tracking | KIFAA' },
    description: {
      fr: 'Paiement bloqué jusqu’à la réception, portefeuille MTN Mobile Money et Orange Money, suivi de livraison, litiges encadrés et code PIN : les outils de KIFAA.',
      en: 'Payment held until receipt, MTN Mobile Money and Orange Money wallet, delivery tracking, supervised disputes and PIN code: the KIFAA toolkit.'
    }
  },
  {
    path: 'about', index: true, priority: 0.6,
    title: { fr: 'À propos de KIFAA : la confiance au cœur de chaque transaction', en: 'About KIFAA: trust at the heart of every transaction' },
    description: {
      fr: 'KIFAA se place entre l’acheteur et le vendeur : le paiement est bloqué puis versé après la confirmation de réception. Notre mission et nos principes.',
      en: 'KIFAA stands between buyer and seller: the payment is held, then paid once receipt is confirmed. Our mission and principles.'
    }
  },
  {
    path: 'pricing', index: true, priority: 0.8,
    title: { fr: 'Tarifs et frais : dépôt, retrait, transaction | KIFAA', en: 'Pricing and fees: deposit, withdrawal, transaction | KIFAA' },
    description: {
      fr: 'Des frais clairs, connus avant de payer. Simulez les frais de votre transaction, de vos dépôts et retraits Mobile Money et de vos transferts sur KIFAA.',
      en: 'Clear fees, known before you pay. Estimate the fees of your transaction, Mobile Money deposits and withdrawals, and transfers on KIFAA.'
    }
  },
  {
    path: 'security', index: true, priority: 0.7,
    title: { fr: 'Sécurité : identités vérifiées, paiements protégés | KIFAA', en: 'Security: verified identities, protected payments | KIFAA' },
    description: {
      fr: 'Identités vérifiées, paiements confirmés par le prestataire, PIN financier, contrôle des appareils et litiges encadrés : comment KIFAA protège votre argent.',
      en: 'Verified identities, provider-confirmed payments, financial PIN, device control and supervised disputes: how KIFAA protects your money.'
    }
  },
  {
    path: 'faq', index: true, priority: 0.8,
    title: { fr: 'Questions fréquentes : paiement, Mobile Money, retrait | KIFAA', en: 'FAQ: payments, Mobile Money, withdrawals | KIFAA' },
    description: {
      fr: 'Toutes les réponses sur KIFAA : fonctionnement, dépôt et retrait MTN Mobile Money et Orange Money, vérification d’identité, litiges et sécurité.',
      en: 'All answers about KIFAA: how it works, MTN Mobile Money and Orange Money deposits and withdrawals, identity checks, disputes and security.'
    }
  },
  {
    path: 'contact', index: true, priority: 0.6,
    title: { fr: 'Contact et assistance | KIFAA', en: 'Contact and support | KIFAA' },
    description: {
      fr: 'Une question sur KIFAA ou une transaction en cours ? Écrivez au service client, même sans compte, ou consultez les réponses immédiates.',
      en: 'A question about KIFAA or an ongoing transaction? Write to customer support, even without an account, or check the instant answers.'
    }
  },
  {
    path: 'register', index: true, priority: 0.7,
    title: { fr: 'Créer un compte gratuit | KIFAA', en: 'Create a free account | KIFAA' },
    description: {
      fr: 'Ouvrez votre compte KIFAA pour sécuriser vos achats et vos ventes au Cameroun : client, fournisseur ou entreprise.',
      en: 'Open your KIFAA account to secure your purchases and sales in Cameroon: client, supplier or business.'
    }
  },
  {
    path: 'login', index: true, priority: 0.4,
    title: { fr: 'Connexion | KIFAA', en: 'Sign in | KIFAA' },
    description: { fr: 'Connectez-vous à votre espace KIFAA.', en: 'Sign in to your KIFAA space.' }
  },
  {
    path: 'terms', index: true, priority: 0.3,
    title: { fr: 'Conditions générales d’utilisation | KIFAA', en: 'Terms of use | KIFAA' },
    description: { fr: 'Conditions générales d’utilisation du service KIFAA.', en: 'Terms of use of the KIFAA service.' }
  },
  {
    path: 'legal', index: true, priority: 0.2,
    title: { fr: 'Mentions légales | KIFAA', en: 'Legal notice | KIFAA' },
    description: { fr: 'Mentions légales du site KIFAA : éditeur, hébergeur et contact.', en: 'Legal notice of the KIFAA website: publisher, host and contact.' }
  },
  {
    path: 'privacy', index: true, priority: 0.3,
    title: { fr: 'Confidentialité et cookies | KIFAA', en: 'Privacy and cookies | KIFAA' },
    description: {
      fr: 'Données personnelles et stockage dans le navigateur : ce que KIFAA enregistre, pourquoi, combien de temps, et vos droits.',
      en: 'Personal data and browser storage: what KIFAA records, why, for how long, and your rights.'
    }
  }
];

/** Pages jamais indexées (espaces connectés, liens à usage unique, etc.) : tout le reste. */
export function seoFor(path: string): SeoPage | undefined {
  const clean = path.split(/[?#]/)[0].replace(/^\/+|\/+$/g, '');
  return SEO_PAGES.find(p => p.path === clean);
}
