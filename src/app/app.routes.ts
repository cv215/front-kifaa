import { Routes } from '@angular/router';
import { authGuard, guestGuard, staffGuard, userGuard, permGuard } from './core/guards';

export const routes: Routes = [
  // Site public
  { path: '', loadComponent: () => import('./features/public/home.page').then(m => m.HomePage) },
  { path: 'how-it-works', loadComponent: () => import('./features/public/info.pages').then(m => m.HowItWorksPage) },
  { path: 'security', loadComponent: () => import('./features/public/info.pages').then(m => m.SecurityPage) },
  { path: 'faq', loadComponent: () => import('./features/public/info.pages').then(m => m.FaqPage) },
  { path: 'contact', loadComponent: () => import('./features/public/info.pages').then(m => m.ContactPage) },
  { path: 'terms', loadComponent: () => import('./features/public/legal.pages').then(m => m.TermsPage) },
  { path: 'legal', loadComponent: () => import('./features/public/legal.pages').then(m => m.LegalNoticePage) },
  { path: 'privacy', loadComponent: () => import('./features/public/privacy.page').then(m => m.PrivacyPage) },
  { path: 'features', loadComponent: () => import('./features/public/about-features.pages').then(m => m.FeaturesPage) },
  { path: 'about', loadComponent: () => import('./features/public/about-features.pages').then(m => m.AboutPage) },
  { path: 'pricing', loadComponent: () => import('./features/public/pricing.page').then(m => m.PricingPage) },
  { path: 'unsubscribe', loadComponent: () => import('./features/public/unsubscribe.page').then(m => m.UnsubscribePage) },
  { path: 'confirm-email', loadComponent: () => import('./features/public/unsubscribe.page').then(m => m.ConfirmEmailPage) },

  // Authentification
  { path: 'login', canActivate: [guestGuard], loadComponent: () => import('./features/auth/login.page').then(m => m.LoginPage) },
  { path: 'register', canActivate: [guestGuard], loadComponent: () => import('./features/auth/register.page').then(m => m.RegisterPage) },
  { path: 'forgot-password', canActivate: [guestGuard], loadComponent: () => import('./features/auth/forgot-password.page').then(m => m.ForgotPasswordPage) },
  { path: 'account-deleted', loadComponent: () => import('./features/user/delete-account.page').then(m => m.AccountDeletedPage) },
  { path: 'change-password', loadComponent: () => import('./features/auth/change-password.page').then(m => m.ChangePasswordPage) },

  // Espace utilisateur (client / fournisseur / entreprise)
  {
    path: 'app', canActivate: [authGuard, userGuard],
    loadComponent: () => import('./features/user/user-shell').then(m => m.UserShell),
    children: [
      { path: '', loadComponent: () => import('./features/user/dashboard.page').then(m => m.DashboardPage) },
      { path: 'verification', data: { title: 'kyc.title', subtitle: 'shell.sub.verification' },
        loadComponent: () => import('./features/user/verification.page').then(m => m.VerificationPage) },
      { path: 'transactions', data: { title: 'nav.transactions', subtitle: 'shell.sub.transactions' },
        loadComponent: () => import('./features/user/transactions.page').then(m => m.TransactionsPage) },
      { path: 'transactions/new', data: { title: 'tx.new', subtitle: 'tx.newIntro', parent: '/app/transactions', parentTitle: 'nav.transactions' },
        loadComponent: () => import('./features/user/new-transaction.page').then(m => m.NewTransactionPage) },
      { path: 'transactions/:id', data: { title: 'shell.txDetail', subtitle: 'shell.sub.txDetail', parent: '/app/transactions', parentTitle: 'nav.transactions' },
        loadComponent: () => import('./features/user/transaction-detail.page').then(m => m.TransactionDetailPage) },
      { path: 'wallet', data: { title: 'nav.wallet', subtitle: 'shell.sub.wallet' },
        loadComponent: () => import('./features/user/wallet.page').then(m => m.WalletPage) },
      { path: 'transfer', data: { title: 'nav.transfer', subtitle: 'shell.sub.transfer', parent: '/app/wallet', parentTitle: 'nav.wallet' },
        loadComponent: () => import('./features/user/transfer.page').then(m => m.TransferPage) },
      { path: 'deposit', data: { title: 'nav.deposit', subtitle: 'shell.sub.deposit', parent: '/app/wallet', parentTitle: 'nav.wallet' },
        loadComponent: () => import('./features/user/deposit.page').then(m => m.DepositPage) },
      { path: 'payouts', data: { title: 'nav.payouts', subtitle: 'shell.sub.payouts', parent: '/app/wallet', parentTitle: 'nav.wallet' },
        loadComponent: () => import('./features/user/payouts.page').then(m => m.PayoutsPage) },
      { path: 'messages', data: { space: 'user', title: 'chat.title', subtitle: 'chat.subUser' },
        loadComponent: () => import('./features/chat/chat.page').then(m => m.ChatPage) },
      { path: 'messages/:id', data: { space: 'user', title: 'chat.title', subtitle: 'chat.subUser', parent: '/app/messages', parentTitle: 'chat.title' },
        loadComponent: () => import('./features/chat/chat.page').then(m => m.ChatPage) },
      { path: 'referral', data: { title: 'nav.referral', subtitle: 'shell.sub.referral' },
        loadComponent: () => import('./features/user/referral.page').then(m => m.ReferralPage) },
      { path: 'security', data: { title: 'shell.nav.profile', subtitle: 'shell.sub.security' },
        loadComponent: () => import('./features/user/security.page').then(m => m.SecuritySettingsPage) },
      { path: 'delete-account', data: { title: 'deletion.title', subtitle: 'deletion.subtitle', parent: '/app/security', parentTitle: 'shell.nav.profile' },
        loadComponent: () => import('./features/user/delete-account.page').then(m => m.DeleteAccountPage) }
    ]
  },

  // Administration
  {
    path: 'admin', canActivate: [authGuard, staffGuard],
    loadComponent: () => import('./features/admin/admin-shell').then(m => m.AdminShell),
    children: [
      { path: '', data: { title: 'admin.nav.dashboard', hideHead: true },
        loadComponent: () => import('./features/admin/admin-dashboard.page').then(m => m.AdminDashboardPage) },
      { path: 'health', canActivate: [permGuard], data: { roles: ['SUPER_ADMIN', 'ADMIN'], title: 'admin.nav.health', subtitle: 'admin.sub.health' },
        loadComponent: () => import('./features/admin/admin-health.page').then(m => m.AdminHealthPage) },
      { path: 'analytics', canActivate: [permGuard], data: { perms: ['DASHBOARD_ADMIN'], title: 'admin.nav.analytics', subtitle: 'admin.sub.analytics' },
        loadComponent: () => import('./features/admin/admin-analytics.page').then(m => m.AdminAnalyticsPage) },
      { path: 'users', canActivate: [permGuard], data: { perms: ['USER_READ'], title: 'admin.nav.users', subtitle: 'admin.sub.users' },
        loadComponent: () => import('./features/admin/admin-users.page').then(m => m.AdminUsersPage) },
      { path: 'verifications', canActivate: [permGuard], data: { perms: ['KYC_REVIEW'], title: 'admin.nav.verifications', subtitle: 'admin.sub.verifications' },
        loadComponent: () => import('./features/admin/admin-verifications.page').then(m => m.AdminVerificationsPage) },
      { path: 'transactions', canActivate: [permGuard], data: { perms: ['TX_READ_ALL'], title: 'admin.nav.transactions', subtitle: 'admin.sub.transactions' },
        loadComponent: () => import('./features/admin/admin-transactions.page').then(m => m.AdminTransactionsPage) },
      { path: 'disputes', canActivate: [permGuard], data: { perms: ['DISPUTE_MANAGE'], title: 'admin.nav.disputes', subtitle: 'admin.sub.disputes' },
        loadComponent: () => import('./features/admin/admin-disputes.page').then(m => m.AdminDisputesPage) },
      { path: 'rules', canActivate: [permGuard], data: { perms: ['CONFIG_REQUEST', 'CONFIG_APPROVE', 'AUDIT_READ'], title: 'admin.nav.rules', subtitle: 'admin.sub.rules' },
        loadComponent: () => import('./features/admin/admin-rules.page').then(m => m.AdminRulesPage) },
      { path: 'finance', canActivate: [permGuard], data: { roles: ['SUPER_ADMIN'], perms: ['CONFIG_APPROVE', 'AUDIT_READ'], title: 'admin.nav.finance', subtitle: 'admin.sub.finance' },
        loadComponent: () => import('./features/admin/admin-finance.page').then(m => m.AdminFinancePage) },
      { path: 'changes', canActivate: [permGuard], data: { perms: ['CONFIG_REQUEST', 'CONFIG_APPROVE'], title: 'admin.nav.changes', subtitle: 'admin.sub.changes' },
        loadComponent: () => import('./features/admin/admin-changes.page').then(m => m.AdminChangesPage) },
      { path: 'reconciliation', canActivate: [permGuard], data: { perms: ['FINANCE_READ'], title: 'admin.nav.reconciliation', subtitle: 'admin.sub.reconciliation' },
        loadComponent: () => import('./features/admin/admin-reconciliation.page').then(m => m.AdminReconciliationPage) },
      // Crédit / débit manuel d'un compte : Super Admin uniquement (aussi contrôlé côté serveur).
      { path: 'adjust', canActivate: [permGuard], data: { roles: ['SUPER_ADMIN'], title: 'admin.nav.adjust', subtitle: 'admin.sub.adjust' },
        loadComponent: () => import('./features/admin/admin-adjust.page').then(m => m.AdminAdjustPage) },
      // Messagerie : ouverte à tout le personnel (le super administrateur peut écrire à chacun) ;
      // la boîte du service client et l'envoi du premier message dépendent des permissions SUPPORT_CHAT / CHAT_ANYONE.
      { path: 'messages', data: { space: 'admin', title: 'admin.nav.messages', subtitle: 'admin.sub.messages' },
        loadComponent: () => import('./features/chat/chat.page').then(m => m.ChatPage) },
      { path: 'messages/:id', data: { space: 'admin', title: 'admin.nav.messages', subtitle: 'admin.sub.messages' },
        loadComponent: () => import('./features/chat/chat.page').then(m => m.ChatPage) },
      // Discussions ouvertes par des visiteurs non inscrits (page Contact).
      { path: 'messages/visitor/:gid', data: { space: 'admin', title: 'admin.nav.messages', subtitle: 'admin.sub.messages' },
        loadComponent: () => import('./features/chat/chat.page').then(m => m.ChatPage) },
      { path: 'activity', canActivate: [permGuard], data: { perms: ['USER_ACTIVITY_READ'], title: 'admin.nav.activity', subtitle: 'admin.sub.activity' },
        loadComponent: () => import('./features/admin/admin-activity.page').then(m => m.AdminActivityPage) },
      { path: 'leads', canActivate: [permGuard], data: { perms: ['LEADS_MANAGE'], title: 'admin.nav.leads', subtitle: 'admin.sub.leads' },
        loadComponent: () => import('./features/admin/admin-leads.page').then(m => m.AdminLeadsPage) },
      { path: 'staff/:id', canActivate: [permGuard], data: { perms: ['STAFF_MANAGE'], title: 'admin.staff.title', subtitle: 'admin.sub.staff' },
        loadComponent: () => import('./features/admin/admin-staff-detail.page').then(m => m.AdminStaffDetailPage) },
      { path: 'audit', canActivate: [permGuard], data: { perms: ['AUDIT_READ'], title: 'admin.nav.audit', subtitle: 'admin.sub.audit' },
        loadComponent: () => import('./features/admin/admin-audit.page').then(m => m.AdminAuditPage) }
    ]
  },

  { path: '**', loadComponent: () => import('./features/public/info.pages').then(m => m.NotFoundPage) }
];
