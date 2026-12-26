import { Component, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environments/environment';
import { I18nService } from '../../core/i18n.service';
import { errorMessage } from '../../core/api';
import { DateTimePipe, FcfaPipe, TranslatePipe } from '../../shared/pipes';

interface ReferralView { referralCode: string; directReferrals: number; referees: { displayName: string; joinedAt: string }[];
  referralBalance: number; rewardsActive: boolean; }

@Component({
  selector: 'kf-referral',
  imports: [TranslatePipe, FcfaPipe, DateTimePipe],
  template: `
    @if (error()) { <div class="alert alert-danger">{{ error() }}</div> }
    @if (r(); as r) {
      <div class="grid grid-3">
        <div class="stat"><div class="label">{{ 'referral.myCode' | t }}</div><div class="value mono">{{ r.referralCode }}</div></div>
        <div class="stat"><div class="label">{{ 'referral.count' | t }}</div><div class="value">{{ r.directReferrals }}</div></div>
        <div class="stat"><div class="label">{{ 'wallet.referral' | t }}</div><div class="value">{{ r.referralBalance | fcfa }}</div></div>
      </div>
      @if (!r.rewardsActive) { <div class="alert alert-info" style="margin-top:1rem">{{ 'referral.notActive' | t }}</div> }
      <div class="card card-body" style="margin-top:1rem">
        <h2>{{ 'referral.referees' | t }}</h2>
        <ul>
          @for (x of r.referees; track $index) { <li>{{ x.displayName }} — {{ x.joinedAt | dt }}</li> }
          @empty { <li class="muted">{{ 'common.empty' | t }}</li> }
        </ul>
      </div>
    }
  `
})
export class ReferralPage {
  readonly r = signal<ReferralView | null>(null);
  readonly error = signal<string | null>(null);

  constructor() {
    const i18n = inject(I18nService);
    inject(HttpClient).get<ReferralView>(`${environment.apiBase}/referrals/me`)
      .subscribe({ next: v => this.r.set(v), error: e => this.error.set(errorMessage(e, i18n)) });
  }
}
