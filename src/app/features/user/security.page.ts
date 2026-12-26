import { Component, inject, input, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { SessionService } from '../../core/session.service';
import { I18nService } from '../../core/i18n.service';
import { errorMessage } from '../../core/api';
import { DateTimePipe, TranslatePipe } from '../../shared/pipes';
import { ProfilePhotoComponent } from './profile-photo';
import { ProfileInfoComponent } from './profile-info';
import { PushSettingsComponent } from '../../shared/push-ui';
import { ConfirmDialogComponent } from '../../shared/confirm-dialog';
import { RevealToggleComponent } from '../../shared/reveal-toggle';
import { IconComponent } from '../../shared/icon';
import { FcfaPipe } from '../../shared/pipes';

interface SessionRow { id: number; deviceId: string; ipAddress: string | null; userAgent: string | null; createdAt: string; lastUsedAt: string;
  expiresAt: string; revokedAt: string | null; current: boolean; }
interface DeletionCheck { allowed: boolean; transactionsInProgress: number; available: number; blocked: number; pendingPayout: number;
  referral: number; graceDays: number; }
interface DeviceRow { id: number; deviceId: string; label: string | null; createdAt: string; lastSeenAt: string; trusted: boolean; }

/** Vérification e-mail/téléphone, PIN financier, sessions, appareils, déconnexion globale. */
@Component({
  selector: 'kf-security-settings',
  imports: [FormsModule, RouterLink, TranslatePipe, DateTimePipe, FcfaPipe, ProfilePhotoComponent, ProfileInfoComponent, PushSettingsComponent,
    ConfirmDialogComponent, IconComponent, RevealToggleComponent],
  template: `
    @if (welcome()) { <div class="alert alert-success">{{ 'security.welcome' | t }}</div> }
    @if (error()) { <div class="alert alert-danger" role="alert">{{ error() }}</div> }
    @if (info()) { <div class="alert alert-success">{{ info() }}</div> }

    @if (session.user(); as u) {
      <kf-profile-photo />
      <kf-profile-info />
      <div class="grid grid-2">
        <div class="card card-body">
          <h2>{{ 'security.contacts' | t }}</h2>
          <!-- Seule l'adresse e-mail est vérifiée : le numéro est une simple coordonnée (pas de code SMS). -->
          @for (target of ['EMAIL']; track target) {
            <div style="margin-bottom:1rem">
              <strong>{{ 'auth.email' | t }}</strong> : {{ u.email }}
              @if (u.emailVerified) { <span class="badge bg-success-subtle text-success-emphasis">{{ 'security.verified' | t }}</span> }
              @else {
                <span class="badge bg-warning-subtle text-warning-emphasis">{{ 'security.notVerified' | t }}</span>
                <div class="d-flex flex-wrap align-items-center gap-2" style="margin-top:.4rem">
                  <input style="width:8rem" inputmode="numeric" maxlength="6" [placeholder]="'auth.code' | t" [(ngModel)]="codes[target]">
                  <button class="btn btn-sm btn-primary" (click)="verify(target)" [disabled]="busy()">{{ 'common.confirm' | t }}</button>
                  <button class="btn btn-sm btn-outline-primary" (click)="resend(target)" [disabled]="busy()">{{ 'security.resend' | t }}</button>
                </div>
              }
            </div>
          }
          <div style="margin-bottom:1rem"><strong>{{ 'auth.phone' | t }}</strong> : {{ u.phone }}</div>
          <p class="hint">{{ 'security.otpHint' | t }}</p>
        </div>

        <div class="card card-body">
          <h2>{{ 'security.pin' | t }}</h2>
          <p class="muted small">{{ 'security.pinExplain' | t }}</p>
          @if (u.pinSet) { <p><span class="badge bg-success-subtle text-success-emphasis">{{ 'security.pinSet' | t }}</span></p> }
          <div class="field"><label for="cp">{{ 'auth.currentPassword' | t }}</label>
            <div class="input-icon"><kf-icon name="lock" [size]="18" />
              <input id="cp" [type]="showPinPw() ? 'text' : 'password'" [(ngModel)]="pinPassword" autocomplete="current-password">
              <kf-reveal-toggle [(shown)]="showPinPw" controls="cp" /></div></div>
          <div class="field"><label for="np">{{ 'security.newPin' | t }}</label>
            <div class="input-icon"><kf-icon name="key" [size]="18" />
              <input id="np" [type]="showPin() ? 'text' : 'password'" inputmode="numeric" maxlength="6" [(ngModel)]="pin" autocomplete="off" class="pin-input">
              <kf-reveal-toggle [(shown)]="showPin" controls="np" showKey="security.showPin" hideKey="security.hidePin" /></div></div>
          <button class="btn btn-outline-primary" (click)="setPin()" [disabled]="busy() || !pinPassword || pin.length < 4">{{ 'common.save' | t }}</button>
          <p style="margin-top:1rem"><a routerLink="/change-password">{{ 'auth.changePasswordTitle' | t }}</a></p>
        </div>
      </div>

      <kf-push-settings />

      <div class="card card-body table-wrap">
        <div class="d-flex flex-wrap align-items-center gap-2 spread"><h2>{{ 'security.sessions' | t }}</h2>
          <button class="btn btn-danger btn-sm" (click)="logoutAll()" [disabled]="busy()">{{ 'security.logoutAll' | t }}</button></div>
        <table>
          <thead><tr><th>{{ 'security.device' | t }}</th><th>IP</th><th>{{ 'security.created' | t }}</th><th>{{ 'security.lastUsed' | t }}</th><th>{{ 'common.status' | t }}</th></tr></thead>
          <tbody>
            @for (s of sessions(); track s.id) {
              <tr><td class="small">{{ s.userAgent ?? s.deviceId }}</td><td class="mono small">{{ s.ipAddress }}</td>
                <td>{{ s.createdAt | dt }}</td><td>{{ s.lastUsedAt | dt }}</td>
                <td>@if (s.current) { <span class="badge bg-success-subtle text-success-emphasis">{{ 'security.current' | t }}</span> }
                    @else if (s.revokedAt) { <span class="badge">{{ 'security.revoked' | t }}</span> }
                    @else { <span class="badge bg-primary-subtle text-primary-emphasis">{{ 'security.active' | t }}</span> }</td></tr>
            }
          </tbody>
        </table>
      </div>

      <div class="card card-body table-wrap">
        <h2>{{ 'security.devices' | t }}</h2>
        <table><tbody>
          @for (d of devices(); track d.id) {
            <tr><td class="small">{{ d.label ?? d.deviceId }}</td><td>{{ d.lastSeenAt | dt }}</td>
              <td>@if (d.trusted) { <button class="btn btn-sm btn-outline-primary" (click)="revokeDevice(d.id)">{{ 'security.revokeDevice' | t }}</button> }
                  @else { <span class="badge">{{ 'security.revoked' | t }}</span> }</td></tr>
          }
        </tbody></table>
      </div>

      @if (u.accountType !== 'STAFF') {
        <section class="card card-body danger-zone" aria-labelledby="dz-title">
          <div class="dz-text">
            <h2 id="dz-title"><kf-icon name="trash" [size]="20" />{{ 'deletion.title' | t }}</h2>
            <p class="muted small">{{ 'deletion.intro' | t }}</p>
          </div>
          <button type="button" class="btn btn-danger" (click)="askDeletion()" [disabled]="busy()">{{ 'deletion.button' | t }}</button>
        </section>
      }

      <kf-confirm-dialog [open]="deletionAsk()" tone="danger" icon="trash" [busy]="busy()"
                         [heading]="(deletionCheck()?.allowed ? 'deletion.confirmTitle' : 'deletion.blockedTitle') | t"
                         [confirmLabel]="'deletion.confirmButton' | t" [cancelLabel]="(deletionCheck()?.allowed ? 'common.cancel' : 'common.close') | t"
                         [hideConfirm]="!deletionCheck()?.allowed" (confirmed)="startDeletion()" (cancelled)="deletionAsk.set(false)">
        @if (deletionCheck(); as c) {
          @if (c.allowed) {
            <p>{{ 'deletion.confirmText' | t: { days: c.graceDays } }}</p>
            <ul class="dz-list">
              <li>{{ 'deletion.point1' | t }}</li>
              <li>{{ 'deletion.point2' | t: { days: c.graceDays } }}</li>
              <li>{{ 'deletion.point3' | t }}</li>
            </ul>
            <p class="small">{{ 'deletion.codeNotice' | t }}</p>
          } @else {
            <p>{{ 'deletion.blockedText' | t }}</p>
            <ul class="dz-list">
              @if (c.transactionsInProgress > 0) { <li>{{ 'deletion.blockedTx' | t: { n: c.transactionsInProgress } }}</li> }
              @if (c.available + c.blocked + c.pendingPayout + c.referral > 0) {
                <li>{{ 'deletion.blockedBalance' | t: { amount: ((c.available + c.blocked + c.pendingPayout + c.referral) | fcfa) } }}</li>
              }
            </ul>
          }
        }
        @if (dialogError()) { <div class="alert alert-danger" role="alert">{{ dialogError() }}</div> }
      </kf-confirm-dialog>
    }
  `,
  styles: `
    .danger-zone { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 1rem;
      border: 1px solid color-mix(in srgb, var(--red-700, #dc3545) 28%, transparent); }
    .danger-zone h2 { display: flex; align-items: center; gap: .5rem; color: var(--red-700, #dc3545); margin-bottom: .3rem; }
    .dz-text { flex: 1 1 320px; }
    .dz-text p { margin: 0; }
    .pin-input { letter-spacing: .3em; }
    .dz-list { margin: .6rem 0; padding-left: 1.2rem; }
    .dz-list li { margin: .25rem 0; }
  `
})
export class SecuritySettingsPage {
  readonly welcome = input<string>();
  readonly session = inject(SessionService);
  private http = inject(HttpClient);
  private i18n = inject(I18nService);
  readonly sessions = signal<SessionRow[]>([]);
  readonly devices = signal<DeviceRow[]>([]);
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);
  readonly info = signal<string | null>(null);
  readonly showPin = signal(false);
  readonly showPinPw = signal(false);
  readonly deletionAsk = signal(false);
  readonly deletionCheck = signal<DeletionCheck | null>(null);
  readonly dialogError = signal<string | null>(null);
  private router = inject(Router);
  codes: Record<string, string> = {};
  pin = '';
  pinPassword = '';

  constructor() {
    this.load();
  }

  load(): void {
    this.http.get<SessionRow[]>(`${environment.apiBase}/users/me/sessions`).subscribe({ next: s => this.sessions.set(s), error: () => {} });
    this.http.get<DeviceRow[]>(`${environment.apiBase}/users/me/devices`).subscribe({ next: d => this.devices.set(d), error: () => {} });
    this.session.reloadUser().catch(() => {});
  }

  verify(target: string): void {
    this.run(this.http.post(`${environment.apiBase}/auth/otp/verify`, { target, code: this.codes[target] ?? '' }), 'security.verifiedOk');
  }

  resend(target: string): void {
    this.run(this.http.post(`${environment.apiBase}/auth/otp/send`, { target }), 'security.codeSent');
  }

  setPin(): void {
    this.run(this.http.put(`${environment.apiBase}/users/me/pin`, { currentPassword: this.pinPassword, pin: this.pin }), 'security.pinSaved');
    this.pin = '';
    this.pinPassword = '';
  }

  revokeDevice(id: number): void {
    this.run(this.http.delete(`${environment.apiBase}/users/me/devices/${id}`), 'common.done');
  }

  logoutAll(): void {
    this.http.post(`${environment.apiBase}/auth/logout-all`, {}).subscribe({
      next: () => { this.session.clear(); location.assign('/login'); },
      error: e => this.error.set(errorMessage(e, this.i18n))
    });
  }

  /** Clic sur « Supprimer mon compte » : on vérifie d'abord ce qui pourrait l'empêcher, puis on demande confirmation. */
  askDeletion(): void {
    this.busy.set(true);
    this.error.set(null);
    this.dialogError.set(null);
    this.http.get<DeletionCheck>(`${environment.apiBase}/users/me/deletion`).subscribe({
      next: c => { this.busy.set(false); this.deletionCheck.set(c); this.deletionAsk.set(true); },
      error: e => { this.busy.set(false); this.error.set(errorMessage(e, this.i18n)); }
    });
  }

  /** Confirmé : code envoyé par e-mail, puis page de saisie du code. */
  startDeletion(): void {
    this.busy.set(true);
    this.dialogError.set(null);
    this.http.post<{ sentTo: string }>(`${environment.apiBase}/users/me/deletion/code`, {}).subscribe({
      next: r => {
        this.busy.set(false);
        this.deletionAsk.set(false);
        this.router.navigate(['/app/delete-account'], { state: { sentTo: r.sentTo } });
      },
      error: e => { this.busy.set(false); this.dialogError.set(errorMessage(e, this.i18n)); }
    });
  }

  private run(obs: Observable<unknown>, okKey: string): void {
    this.busy.set(true);
    this.error.set(null);
    this.info.set(null);
    obs.subscribe({
      next: () => { this.busy.set(false); this.info.set(this.i18n.t(okKey)); this.load(); },
      error: e => { this.busy.set(false); this.error.set(errorMessage(e, this.i18n)); }
    });
  }
}
