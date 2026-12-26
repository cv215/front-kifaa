import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { environment } from '../../environments/environment';
import { SessionService } from './session.service';

export type HealthStatus = 'UP' | 'DEGRADED' | 'DOWN' | 'DISABLED' | 'UNKNOWN';
export interface HealthIncident {
  id: number | null; component: string; severity: 'WARNING' | 'CRITICAL'; title: string; detail: string | null;
  startedAt: string; lastSeenAt: string; resolvedAt: string | null; checks: number; acknowledged: boolean; durationMinutes: number;
}
export interface HealthSummary { overall: HealthStatus; checkedAt: string | null; openIncidents: HealthIncident[]; }
export interface HealthCheck { code: string; status: HealthStatus; value: string; detail: string | null; }
export interface HealthReport {
  summary: HealthSummary; checks: HealthCheck[];
  uptime24h: { available: number; healthy: number; samples: number }; uptime7d: { available: number; healthy: number; samples: number };
  componentUptime24h: Record<string, number>;
  timeline: { from: string; status: HealthStatus | null }[];
  hours: { hour: string; dbAvgMs: number | null; dbMaxMs: number | null; errors: number; heapMax: number | null; cpuMax: number | null; samples: number }[];
  days: { day: string; available: number; downMinutes: number; degradedMinutes: number; errors: number; dbAvgMs: number | null; samples: number }[];
  incidents: HealthIncident[];
  errors: { at: string; method: string; path: string; type: string; message: string; reference: string | null }[];
  errors24h: number; incidents7d: number;
  analysis: { level: 'ok' | 'info' | 'warning' | 'danger'; text: string }[];
  runtime: { startedAt: string; uptimeMinutes: number; java: string; processors: number; heapMaxMb: number; totalErrors: number };
}

/**
 * État de santé pour la console : interrogé chaque minute (super administrateur et administrateurs seulement).
 * Serveur injoignable (réseau coupé, serveur arrêté, passerelle en erreur) : « unreachable » s'allume.
 */
@Injectable({ providedIn: 'root' })
export class HealthService {
  private http = inject(HttpClient);
  private session = inject(SessionService);
  readonly summary = signal<HealthSummary | null>(null);
  readonly unreachable = signal(false);
  private timer: ReturnType<typeof setInterval> | null = null;

  readonly allowed = computed(() => {
    const r = this.session.user()?.roles ?? [];
    return r.includes('SUPER_ADMIN') || r.includes('ADMIN');
  });
  readonly level = computed<HealthStatus>(() => this.unreachable() ? 'DOWN' : this.summary()?.overall ?? 'UNKNOWN');
  readonly openCount = computed(() => this.summary()?.openIncidents.length ?? 0);

  start(): void {
    if (this.timer || !this.allowed()) { return; }
    this.refresh();
    this.timer = setInterval(() => { if (!document.hidden) { this.refresh(); } }, 60_000);
  }

  stop(): void {
    if (this.timer) { clearInterval(this.timer); this.timer = null; }
  }

  refresh(): void {
    if (!this.allowed()) { return; }
    this.http.get<HealthSummary>(`${environment.apiBase}/admin/health/summary`).subscribe({
      next: s => { this.summary.set(s); this.unreachable.set(false); },
      error: (e: HttpErrorResponse) => this.unreachable.set(e.status === 0 || e.status >= 502)
    });
  }

  /** Le rapport complet met aussi à jour le bandeau. */
  setFromReport(r: HealthReport): void {
    this.summary.set(r.summary);
    this.unreachable.set(false);
  }

  markUnreachable(e: HttpErrorResponse): void {
    this.unreachable.set(e.status === 0 || e.status >= 502);
  }
}
