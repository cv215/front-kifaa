import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../environments/environment';
import { SessionService } from './session.service';

export interface TrendPoint { date: string; transactions: number; volume: number; signups: number; }

export interface AdminDashboard {
  environment: string; users: number; transactionsByStatus: Record<string, number>; pendingVerifications: number;
  openDisputes: number; pendingConfigChanges: number; platformCommissionBalance?: number; providerFeesAbsorbed?: number; transferFeesUnallocated?: number; paymentsToReconcile: number;
  ledgerGlobalImbalance: number; usersByType: Record<string, number>; trend: TrendPoint[];
}

/** File « À traiter » de la console : chaque entrée n'apparaît qu'aux rôles qui peuvent agir dessus. */
export interface QueueItem { key: string; icon: string; link: string; count: number; tone: 'red' | 'amber' | 'blue'; }

/**
 * Données partagées de la console d'administration (menu, cloche, tableau de bord) :
 * un seul appel à /admin/dashboard, rafraîchi à chaque navigation. Toutes les valeurs viennent de l'API.
 */
@Injectable({ providedIn: 'root' })
export class AdminDataService {
  private readonly http = inject(HttpClient);
  private readonly session = inject(SessionService);

  readonly dashboard = signal<AdminDashboard | null>(null);
  readonly loading = signal(false);
  readonly failed = signal<unknown>(null);
  readonly updatedAt = signal<Date | null>(null);

  readonly queue = computed<QueueItem[]>(() => {
    const d = this.dashboard();
    if (!d) { return []; }
    const can = (p: string) => this.session.hasPermission(p);
    const items: (QueueItem & { allowed: boolean })[] = [
      { key: 'disputes', icon: 'scale', link: '/admin/disputes', count: d.openDisputes, tone: 'red', allowed: can('DISPUTE_MANAGE') },
      { key: 'kyc', icon: 'idCard', link: '/admin/verifications', count: d.pendingVerifications, tone: 'amber', allowed: can('KYC_REVIEW') },
      { key: 'changes', icon: 'check', link: '/admin/changes', count: d.pendingConfigChanges, tone: 'blue',
        allowed: can('CONFIG_REQUEST') || can('CONFIG_APPROVE') },
      { key: 'reconcile', icon: 'wallet', link: '/admin/reconciliation', count: d.paymentsToReconcile, tone: 'amber', allowed: can('FINANCE_READ') }
    ];
    return items.filter(i => i.allowed).map(({ allowed, ...i }) => i);
  });
  readonly pendingTotal = computed(() => this.queue().reduce((s, i) => s + i.count, 0));

  refresh(): void {
    if (!this.session.hasPermission('DASHBOARD_ADMIN') || this.loading()) { return; }
    this.loading.set(true);
    this.http.get<AdminDashboard>(`${environment.apiBase}/admin/dashboard`).subscribe({
      next: d => { this.dashboard.set(d); this.failed.set(null); this.updatedAt.set(new Date()); this.loading.set(false); },
      error: e => { this.failed.set(e); this.loading.set(false); }
    });
  }

  clear(): void {
    this.dashboard.set(null);
    this.updatedAt.set(null);
  }
}
