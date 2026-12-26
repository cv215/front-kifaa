import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, firstValueFrom, tap } from 'rxjs';
import { environment } from '../../environments/environment';
import { LoginResponse, TokenResponse, UserSummary } from './models';
import { I18nService } from './i18n.service';
import { PhotoService } from './photo.service';
import { PushService } from './push.service';

const REFRESH_KEY = 'kifaa.refresh';
const DEVICE_KEY = 'kifaa.deviceId';
const REMEMBER_KEY = 'kifaa.remember';

/**
 * État d'authentification. Le jeton d'accès reste en mémoire ; le jeton de rafraîchissement est conservé
 * en sessionStorage (limité à l'onglet), ou en localStorage si l'utilisateur a coché « Se souvenir de moi ». Les permissions affichées ne sont qu'une commodité d'interface :
 * toutes les autorisations sont contrôlées côté serveur.
 */
@Injectable({ providedIn: 'root' })
export class SessionService {
  private http = inject(HttpClient);
  private router = inject(Router);
  private i18n = inject(I18nService);
  private photos = inject(PhotoService);
  private push = inject(PushService);

  private accessToken: string | null = null;
  readonly user = signal<UserSummary | null>(null);
  readonly mustChangePassword = signal(false);
  readonly isAuthenticated = computed(() => this.user() !== null);
  readonly isStaff = computed(() => this.user()?.accountType === 'STAFF');
  readonly isSandbox = computed(() => this.user()?.financialEnvironment === 'SANDBOX');

  get token(): string | null {
    return this.accessToken;
  }

  deviceId(): string {
    let id = this.storage(localStorage)?.getItem(DEVICE_KEY) ?? null;
    if (!id) {
      id = crypto.randomUUID();
      this.storage(localStorage)?.setItem(DEVICE_KEY, id);
    }
    return id;
  }

  deviceLabel(): string {
    return navigator.userAgent.slice(0, 200);
  }

  hasPermission(p: string): boolean {
    return this.user()?.permissions.includes(p) ?? false;
  }

  /** restoreAccount : reconnexion pendant le délai de grâce d'une suppression demandée = récupération du compte. */
  login(identifier: string, password: string, restoreAccount = false): Observable<LoginResponse> {
    return this.http.post<LoginResponse>(`${environment.apiBase}/auth/login`,
      { identifier, password, deviceId: this.deviceId(), deviceLabel: this.deviceLabel(), ...(restoreAccount ? { restoreAccount: true } : {}) })
      .pipe(tap(r => { if (r.tokens) { this.apply(r.tokens); } }));
  }

  verifyDevice(identifier: string, code: string): Observable<TokenResponse> {
    return this.http.post<TokenResponse>(`${environment.apiBase}/auth/device/verify`,
      { identifier, code, deviceId: this.deviceId(), deviceLabel: this.deviceLabel() })
      .pipe(tap(t => this.apply(t)));
  }

  register(payload: Record<string, unknown>): Observable<TokenResponse> {
    return this.http.post<TokenResponse>(`${environment.apiBase}/auth/register`,
      { ...payload, deviceId: this.deviceId(), deviceLabel: this.deviceLabel() })
      .pipe(tap(t => this.apply(t)));
  }

  changePassword(currentPassword: string, newPassword: string): Observable<TokenResponse> {
    return this.http.post<TokenResponse>(`${environment.apiBase}/auth/change-password`, { currentPassword, newPassword })
      .pipe(tap(t => this.apply(t)));
  }

  /** Mot de passe oublié : la réponse est la même que le compte existe ou non. */
  forgotPassword(identifier: string): Observable<{ channel: 'EMAIL' | 'SMS' }> {
    return this.http.post<{ channel: 'EMAIL' | 'SMS' }>(`${environment.apiBase}/auth/password/forgot`, { identifier });
  }

  /** Réinitialisation par code ; toutes les sessions du compte sont fermées côté serveur. */
  resetPassword(identifier: string, code: string, newPassword: string): Observable<void> {
    return this.http.post<void>(`${environment.apiBase}/auth/password/reset`, { identifier, code, newPassword });
  }

  /** Tente de restaurer la session au chargement de l'application. */
  async restore(): Promise<void> {
    const refresh = this.refreshStore()?.getItem(REFRESH_KEY);
    if (!refresh) { return; }
    try {
      await firstValueFrom(this.refresh());
    } catch {
      this.clear();
    }
  }

  refresh(): Observable<TokenResponse> {
    const refreshToken = this.refreshStore()?.getItem(REFRESH_KEY) ?? '';
    return this.http.post<TokenResponse>(`${environment.apiBase}/auth/refresh`, { refreshToken })
      .pipe(tap(t => this.apply(t)));
  }

  reloadUser(): Promise<UserSummary> {
    return firstValueFrom(this.http.get<UserSummary>(`${environment.apiBase}/users/me`).pipe(tap(u => this.user.set(u))));
  }

  setUser(u: UserSummary): void {
    this.user.set(u);
  }

  async logout(): Promise<void> {
    try {
      // Cet appareil ne doit plus recevoir les notifications de ce compte.
      if (this.accessToken) { await this.push.detach(); }
      if (this.accessToken) { await firstValueFrom(this.http.post(`${environment.apiBase}/auth/logout`, {})); }
    } finally {
      this.clear();
      await this.router.navigateByUrl('/');
    }
  }

  clear(): void {
    this.accessToken = null;
    this.user.set(null);
    this.mustChangePassword.set(false);
    this.storage(sessionStorage)?.removeItem(REFRESH_KEY);
    this.storage(localStorage)?.removeItem(REFRESH_KEY);
    this.storage(localStorage)?.removeItem(REMEMBER_KEY);
    this.storage(sessionStorage)?.removeItem('kf-ops'); // opérations suivies (OperationWatcher) : propres à ce compte
    this.photos.clear();
  }

  private apply(t: TokenResponse): void {
    this.accessToken = t.accessToken;
    this.refreshStore()?.setItem(REFRESH_KEY, t.refreshToken);
    this.user.set(t.user);
    this.mustChangePassword.set(t.mustChangePassword);
    if (t.user.preferredLanguage) { this.i18n.use(t.user.preferredLanguage); }
  }

  /** « Se souvenir de moi » : à appeler avant la connexion. Décoché, la session se termine avec l'onglet. */
  setRemember(remember: boolean): void {
    const ls = this.storage(localStorage);
    if (remember) { ls?.setItem(REMEMBER_KEY, '1'); } else { ls?.removeItem(REMEMBER_KEY); ls?.removeItem(REFRESH_KEY); }
  }

  private refreshStore(): Storage | null {
    return this.storage(localStorage)?.getItem(REMEMBER_KEY) === '1' ? this.storage(localStorage) : this.storage(sessionStorage);
  }

  private storage(s: Storage): Storage | null {
    try { return s; } catch { return null; }
  }
}
