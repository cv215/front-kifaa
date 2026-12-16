/**
 * Textes juridiques de KIFAA (CGU et politique de confidentialité), en français et en anglais.
 * Ils décrivent le fonctionnement réel de l'application ; les valeurs entre accolades viennent de GET /public/legal
 * ({company}, {hours}, {min}, {years}, {grace}, {visits}, {backups}, {dpo}, {host}) pour rester exactes.
 * Toute modification du texte doit s'accompagner d'une nouvelle LegalProperties.TERMS_VERSION côté backend.
 * Projet rédigé à partir des lois n° 2010/021 (commerce électronique) et n° 2024/017 (données personnelles) :
 * à faire relire par un juriste avant la mise en ligne.
 */
export interface LegalSection { h: string; p: string[] }

export const TERMS: Record<'fr' | 'en', LegalSection[]> = {
  fr: [
    { h: '1. Objet et acceptation', p: [
      'Les présentes conditions générales d’utilisation (CGU) régissent l’accès à la plateforme KIFAA et son utilisation. KIFAA est éditée par {company} ; son identité complète figure dans les Mentions légales.',
      'La création d’un compte suppose l’acceptation des présentes CGU et de la politique de confidentialité : la version acceptée et sa date sont enregistrées. Ces documents restent consultables, imprimables et enregistrables à tout moment depuis le site.',
      'Langues proposées : français et anglais. En cas de différence entre les deux versions, la version française prévaut.'] },
    { h: '2. Le service KIFAA', p: [
      'KIFAA est un service de transaction sécurisée entre un client et un fournisseur : le paiement du client est bloqué sur la plateforme et n’est versé au fournisseur qu’après la confirmation de réception par le client et l’expiration d’un délai de sécurité.',
      'KIFAA propose aussi un portefeuille : dépôt, retrait et transfert entre utilisateurs.',
      'KIFAA n’est pas une banque. Les paiements par Mobile Money (MTN Mobile Money, Orange Money) sont traités par l’intermédiaire de Notch Pay, prestataire de paiement.',
      'KIFAA n’est ni le vendeur ni l’acheteur des biens et services échangés ; leur description, leur qualité et leur conformité relèvent du fournisseur, sous réserve de la procédure de litige prévue à l’article 7.'] },
    { h: '3. Compte utilisateur', p: [
      'Le compte est ouvert par une personne physique majeure et capable, ou par une entreprise représentée par une personne habilitée. Les informations fournies doivent être exactes et tenues à jour.',
      'Étapes : inscription, vérification de l’adresse e-mail par un code, choix d’un PIN financier, puis vérification d’identité (pièces justificatives) avant toute opération d’argent.',
      'Le mot de passe et le PIN financier sont personnels et confidentiels. Une connexion depuis un nouvel appareil est confirmée par un code envoyé par e-mail. Toute utilisation suspecte doit être signalée sans délai à l’assistance.'] },
    { h: '4. Étapes d’une transaction', p: [
      '1. L’une des parties crée la transaction : description, montant, délai et mode de livraison.',
      '2. L’autre partie l’accepte : un accord se valide toujours à deux.',
      '3. Le client paie. Le montant total et les frais sont récapitulés avant la confirmation, qui peut être corrigée ou annulée jusque-là. Les fonds sont alors bloqués.',
      '4. Le fournisseur livre ; le client confirme la réception.',
      '5. Un délai de sécurité de {hours} h s’ouvre à la confirmation de réception ; à son expiration, sans litige, les fonds sont versés au fournisseur.',
      'Chaque étape est horodatée et consultable dans l’historique de la transaction.'] },
    { h: '5. Prix et frais', p: [
      'Les montants sont exprimés en francs CFA (XAF). Les frais et commissions applicables sont publiés sur la page Tarifs et affichés avant chaque confirmation ; aucun frais n’est prélevé sans avoir été affiché.',
      'Les règles de frais sont versionnées et approuvées avant d’entrer en vigueur ; une opération est soumise aux règles en vigueur au moment de sa confirmation.'] },
    { h: '6. Portefeuille : dépôts, retraits, transferts', p: [
      'Les dépôts et retraits passent par Mobile Money via Notch Pay. Le retrait minimal est de {min} FCFA.',
      'Un retrait ou un transfert est confirmé par le PIN financier ; un nouveau moyen de retrait est vérifié par un code envoyé par e-mail.',
      'Une opération peut être refusée si le solde est insuffisant, si les règles financières ne sont pas actives ou si l’opérateur la refuse. Les délais de traitement dépendent de l’opérateur.'] },
    { h: '7. Litiges entre client et fournisseur', p: [
      'Pendant le délai de sécurité, le client peut ouvrir un litige. Les fonds restent bloqués pendant son examen.',
      'Un agent KIFAA examine les éléments fournis par les deux parties et rend une décision motivée répartissant les fonds. Un remboursement est crédité sur le portefeuille KIFAA du client.',
      'Les conditions de retour, d’échange ou de rétractation éventuelle d’un bien ou d’un service sont celles convenues entre le client et le fournisseur dans la transaction. La procédure KIFAA ne prive aucune partie de ses recours légaux.'] },
    { h: '8. Usages interdits', p: [
      'Il est interdit d’utiliser KIFAA pour des biens ou services illicites, pour frauder, pour blanchir des capitaux ou financer le terrorisme, sous une fausse identité, ou pour contourner les frais de la plateforme.',
      'KIFAA peut demander des justificatifs, suspendre une opération ou un compte et informer les autorités compétentes lorsque la loi l’impose.'] },
    { h: '9. Responsabilité', p: [
      'KIFAA fournit le service avec diligence mais ne répond pas de la qualité des biens et services échangés, ni des interruptions des opérateurs (Notch Pay, MTN, Orange, réseaux) ou des cas de force majeure.',
      'La responsabilité de chaque partie s’apprécie dans les limites prévues par la loi applicable.'] },
    { h: '10. Données personnelles', p: [
      'Les données sont traitées conformément à la politique de confidentialité, conformément à la loi n° 2024/017 du 23 décembre 2024 relative à la protection des données à caractère personnel.'] },
    { h: '11. Clôture du compte', p: [
      'L’utilisateur peut supprimer son compte depuis son espace, lorsqu’aucune transaction n’est en cours et que ses soldes sont à zéro. Le compte est désactivé immédiatement, récupérable pendant {grace} jours, puis ses données personnelles sont anonymisées.',
      'Les écritures financières, transactions et journaux sont conservés pour les durées légales ; les pièces d’identité sont détruites {years} ans après la clôture.',
      'KIFAA peut suspendre ou clôturer un compte en cas de manquement grave aux présentes CGU, après en avoir informé l’utilisateur sauf urgence ou obligation légale.'] },
    { h: '12. Archivage et preuve', p: [
      'Les transactions, paiements, confirmations et décisions sont enregistrés et archivés électroniquement par KIFAA ; ils restent consultables dans votre espace.',
      'Sur demande adressée à l’assistance, un document récapitulant une opération est fourni dans les dix jours suivant sa conclusion.',
      'Les enregistrements électroniques de la plateforme font foi entre les parties, sauf preuve contraire.'] },
    { h: '13. Modification des CGU', p: [
      'La version en vigueur est datée en tête de page. En cas de modification substantielle, les utilisateurs en sont informés avant son entrée en vigueur.'] },
    { h: '14. Droit applicable et litiges', p: [
      'Les présentes CGU sont soumises au droit camerounais et aux textes communautaires applicables. En cas de différend avec KIFAA, une solution amiable est recherchée en priorité auprès de l’assistance ; à défaut, les juridictions camerounaises compétentes peuvent être saisies.'] }
  ],
  en: [
    { h: '1. Purpose and acceptance', p: [
      'These terms of use govern access to and use of the KIFAA platform. KIFAA is published by {company}; its full identity is given in the Legal notice.',
      'Creating an account requires accepting these terms and the privacy policy: the accepted version and its date are recorded. These documents can be viewed, printed and saved at any time from the website.',
      'Available languages: French and English. In case of discrepancy, the French version prevails.'] },
    { h: '2. The KIFAA service', p: [
      'KIFAA is a secured transaction service between a client and a supplier: the client’s payment is held on the platform and released to the supplier only after the client confirms receipt and a security period expires.',
      'KIFAA also provides a wallet: deposits, withdrawals and transfers between users.',
      'KIFAA is not a bank. Mobile Money payments (MTN Mobile Money, Orange Money) are processed through Notch Pay, a payment service provider.',
      'KIFAA is neither the seller nor the buyer of the goods and services exchanged; their description, quality and conformity are the supplier’s responsibility, subject to the dispute procedure in section 7.'] },
    { h: '3. User account', p: [
      'An account is opened by an adult with legal capacity, or by a business represented by an authorised person. The information provided must be accurate and kept up to date.',
      'Steps: sign-up, email verification with a code, choice of a financial PIN, then identity verification (supporting documents) before any money operation.',
      'Your password and financial PIN are personal and confidential. Signing in from a new device is confirmed by a code sent by email. Any suspicious use must be reported to support without delay.'] },
    { h: '4. Steps of a transaction', p: [
      '1. One party creates the transaction: description, amount, delivery time and method.',
      '2. The other party accepts it: an agreement is always validated by both.',
      '3. The client pays. The total amount and fees are summarised before confirmation, which can be corrected or cancelled until then. The funds are then held.',
      '4. The supplier delivers; the client confirms receipt.',
      '5. A {hours}-hour security period starts at the confirmation of receipt; when it ends without a dispute, the funds are released to the supplier.',
      'Each step is time-stamped and can be consulted in the transaction history.'] },
    { h: '5. Prices and fees', p: [
      'Amounts are in CFA francs (XAF). Applicable fees and commissions are published on the Pricing page and shown before each confirmation; no fee is charged without being displayed.',
      'Fee rules are versioned and approved before taking effect; an operation is subject to the rules in force when it is confirmed.'] },
    { h: '6. Wallet: deposits, withdrawals, transfers', p: [
      'Deposits and withdrawals go through Mobile Money via Notch Pay. The minimum withdrawal is {min} FCFA.',
      'A withdrawal or transfer is confirmed with the financial PIN; a new withdrawal method is verified with a code sent by email.',
      'An operation may be refused if the balance is insufficient, if the financial rules are not active, or if the operator refuses it. Processing times depend on the operator.'] },
    { h: '7. Disputes between client and supplier', p: [
      'During the security period, the client may open a dispute. The funds remain held while it is examined.',
      'A KIFAA agent reviews the evidence provided by both parties and issues a reasoned decision allocating the funds. A refund is credited to the client’s KIFAA wallet.',
      'Return, exchange or any withdrawal conditions for goods or services are those agreed between client and supplier in the transaction. The KIFAA procedure does not deprive any party of its legal remedies.'] },
    { h: '8. Prohibited uses', p: [
      'KIFAA must not be used for illegal goods or services, fraud, money laundering or terrorist financing, under a false identity, or to bypass platform fees.',
      'KIFAA may request supporting documents, suspend an operation or an account, and inform the competent authorities where required by law.'] },
    { h: '9. Liability', p: [
      'KIFAA provides the service with due care but is not liable for the quality of the goods and services exchanged, nor for outages of operators (Notch Pay, MTN, Orange, networks) or force majeure.',
      'Each party’s liability is assessed within the limits set by applicable law.'] },
    { h: '10. Personal data', p: [
      'Data is processed as described in the privacy policy, in accordance with Law No. 2024/017 of 23 December 2024 on the protection of personal data.'] },
    { h: '11. Closing the account', p: [
      'Users can delete their account from their space when no transaction is in progress and balances are zero. The account is deactivated immediately, recoverable for {grace} days, then its personal data is anonymised.',
      'Financial records, transactions and logs are kept for the legal periods; identity documents are destroyed {years} years after closure.',
      'KIFAA may suspend or close an account in case of serious breach of these terms, after informing the user except in an emergency or where the law requires otherwise.'] },
    { h: '12. Archiving and evidence', p: [
      'Transactions, payments, confirmations and decisions are recorded and archived electronically by KIFAA; they remain available in your space.',
      'On request to support, a document summarising an operation is provided within ten days of its conclusion.',
      'The platform’s electronic records are binding between the parties unless proven otherwise.'] },
    { h: '13. Changes to these terms', p: [
      'The version in force is dated at the top of the page. Users are informed of any substantial change before it takes effect.'] },
    { h: '14. Governing law and disputes', p: [
      'These terms are governed by Cameroonian law and applicable community texts. In case of disagreement with KIFAA, an amicable solution is first sought with support; failing that, the competent Cameroonian courts may be seized.'] }
  ]
};

export const PRIVACY: Record<'fr' | 'en', LegalSection[]> = {
  fr: [
    { h: 'Responsable du traitement', p: [
      '{company} (voir Mentions légales) est responsable des traitements de données réalisés par KIFAA. Contact pour toute question sur vos données : {dpo}.'] },
    { h: 'Données traitées', p: [
      'Compte : nom, prénom, e-mail, numéro de téléphone, pays, ville, langue, type de compte ; pour une entreprise : raison sociale, numéro RCCM, numéro de contribuable.',
      'Vérification d’identité : pièces d’identité, justificatifs et photo, stockés chiffrés.',
      'Opérations : transactions, paiements, retraits, transferts, coordonnées de retrait (chiffrées), litiges et messages échangés.',
      'Sécurité : identifiant et nom de l’appareil, adresse IP et date des connexions, journal des actions sensibles.',
      'Avec votre accord seulement : mesure d’audience anonyme, coordonnées laissées pour recevoir nos informations, notifications sur l’appareil.'] },
    { h: 'Pourquoi et sur quelle base', p: [
      'Fournir le service que vous demandez (compte, transactions, paiements, assistance), sur la base de votre acceptation des CGU.',
      'Respecter nos obligations légales : vérification d’identité, prévention de la fraude, du blanchiment de capitaux et du financement du terrorisme, comptabilité.',
      'Protéger les comptes : détection des connexions inhabituelles, codes de confirmation, journaux de sécurité.',
      'Mesurer l’audience, vous recontacter ou vous envoyer des notifications : uniquement avec votre consentement, retirable à tout moment.'] },
    { h: 'Destinataires', p: [
      'Le personnel KIFAA habilité, selon son rôle ; chaque consultation d’une pièce d’identité est journalisée.',
      'Les prestataires nécessaires au service : Notch Pay (paiements), l’hébergeur ({host}), le prestataire d’envoi des e-mails et les services de notification des navigateurs.',
      'Les autorités, lorsque la loi l’exige. Vos données ne sont jamais vendues ni louées.'] },
    { h: 'Transferts hors du Cameroun', p: [
      'Certains prestataires (envoi d’e-mails, notifications) peuvent traiter des données hors du Cameroun. Ces transferts sont limités au nécessaire et réalisés dans les conditions prévues par la loi n° 2024/017.'] },
    { h: 'Durées de conservation', p: [
      'Compte : pendant toute la relation. Après une demande de suppression, le compte est anonymisé au bout de {grace} jours.',
      'Pièces d’identité : {years} ans après la clôture du compte, puis destruction automatique.',
      'Transactions et écritures financières : pendant les durées légales de conservation des documents comptables et financiers.',
      'Pages vues (mesure d’audience) : {visits} jours. Coordonnées de prospection : jusqu’à votre désinscription.',
      'Sauvegardes chiffrées : {backups} jours.'] },
    { h: 'Sécurité', p: [
      'Connexion chiffrée (HTTPS), mots de passe et codes stockés sous forme hachée, pièces d’identité et coordonnées de retrait chiffrées, accès réservés aux personnes habilitées et journalisés, sauvegardes chiffrées quotidiennes.'] },
    { h: 'Vos droits', p: [
      'Vous disposez d’un droit d’accès, de rectification, d’effacement et d’opposition, du droit à la portabilité de vos données et du droit de retirer votre consentement à tout moment.',
      'Pour les exercer : {dpo}, ou la page Contact. La suppression du compte se fait aussi directement depuis votre espace. Une réponse vous est apportée dans les meilleurs délais.',
      'Vous pouvez aussi saisir l’Autorité de protection des données à caractère personnel prévue par la loi n° 2024/017.'] },
    { h: 'Mineurs', p: [
      'KIFAA est réservé aux personnes majeures. Aucune donnée n’est sciemment collectée auprès de mineurs.'] }
  ],
  en: [
    { h: 'Data controller', p: [
      '{company} (see Legal notice) is the controller of the personal data processed by KIFAA. Contact for any question about your data: {dpo}.'] },
    { h: 'Data processed', p: [
      'Account: last name, first name, email, phone number, country, city, language, account type; for a business: company name, RCCM number, taxpayer number.',
      'Identity verification: identity documents, supporting documents and photo, stored encrypted.',
      'Operations: transactions, payments, withdrawals, transfers, withdrawal details (encrypted), disputes and messages exchanged.',
      'Security: device identifier and name, IP address and time of sign-ins, log of sensitive actions.',
      'Only with your consent: anonymous audience measurement, contact details left to receive our news, device notifications.'] },
    { h: 'Why and on what basis', p: [
      'Providing the service you ask for (account, transactions, payments, support), based on your acceptance of the terms of use.',
      'Meeting our legal obligations: identity verification, prevention of fraud, money laundering and terrorist financing, accounting.',
      'Protecting accounts: detection of unusual sign-ins, confirmation codes, security logs.',
      'Measuring audience, contacting you or sending notifications: only with your consent, which can be withdrawn at any time.'] },
    { h: 'Recipients', p: [
      'Authorised KIFAA staff, according to their role; every access to an identity document is logged.',
      'Providers needed for the service: Notch Pay (payments), the host ({host}), the email delivery provider and browser notification services.',
      'Authorities, where required by law. Your data is never sold or rented.'] },
    { h: 'Transfers outside Cameroon', p: [
      'Some providers (email delivery, notifications) may process data outside Cameroon. These transfers are limited to what is necessary and carried out under the conditions of Law No. 2024/017.'] },
    { h: 'Retention periods', p: [
      'Account: for the whole relationship. After a deletion request, the account is anonymised after {grace} days.',
      'Identity documents: {years} years after the account is closed, then automatically destroyed.',
      'Transactions and financial records: for the legal retention periods of accounting and financial records.',
      'Page views (audience measurement): {visits} days. Marketing contact details: until you unsubscribe.',
      'Encrypted backups: {backups} days.'] },
    { h: 'Security', p: [
      'Encrypted connection (HTTPS), passwords and codes stored hashed, identity documents and withdrawal details encrypted, access restricted to authorised staff and logged, daily encrypted backups.'] },
    { h: 'Your rights', p: [
      'You have the right of access, rectification, erasure and objection, the right to data portability and the right to withdraw your consent at any time.',
      'To exercise them: {dpo}, or the Contact page. You can also delete your account directly from your space. You will receive an answer as soon as possible.',
      'You may also refer to the personal data protection authority established by Law No. 2024/017.'] },
    { h: 'Minors', p: [
      'KIFAA is reserved for adults. No data is knowingly collected from minors.'] }
  ]
};
