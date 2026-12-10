import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../environments/environment';

/** Identité légale de l'éditeur et valeurs appliquées par l'application (GET /public/legal). */
export interface LegalInfo {
  companyName?: string; legalForm?: string; shareCapital?: string; headOffice?: string; rccm?: string; taxId?: string;
  email?: string; phone?: string; publicationDirector?: string; dataProtectionEmail?: string;
  hostingProvider?: string; hostingAddress?: string; authorization?: string;
  kycRetentionYears: number; termsVersion: string; securityWindowHours: number; minWithdrawal: number;
  deletionGraceDays: number; visitRetentionDays: number; backupRetentionDays: number; complete: boolean;
}

@Injectable({ providedIn: 'root' })
export class LegalService {
  private readonly http = inject(HttpClient);
  readonly info = signal<LegalInfo | null>(null);
  private loading = false;

  load(): void {
    if (this.info() || this.loading) { return; }
    this.loading = true;
    this.http.get<LegalInfo>(`${environment.apiBase}/public/legal`).subscribe({
      next: i => this.info.set(i),
      error: () => { this.loading = false; }
    });
  }
}
