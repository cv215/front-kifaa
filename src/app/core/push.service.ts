import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../environments/environment';

/**
 * Notifications push « comme WhatsApp » : le téléphone ou l'ordinateur affiche l'alerte même quand KIFAA est fermé.
 *  - unsupported : navigateur sans Web Push ; insecure : site non HTTPS (localhost excepté) ;
 *  - ios-install : iPhone/iPad, il faut d'abord ajouter KIFAA à l'écran d'accueil ;
 *  - denied : refusé dans le navigateur (à réautoriser dans ses réglages) ; off / on.
 * À la déconnexion, l'appareil est désabonné : un autre utilisateur du même navigateur ne reçoit rien.
 */
export type PushState = 'unsupported' | 'insecure' | 'ios-install' | 'denied' | 'off' | 'on';
const OWNER_KEY = 'kifaa.push.owner';

@Injectable({ providedIn: 'root' })
export class PushService {
  private http = inject(HttpClient);
  private router = inject(Router);
  readonly state = signal<PushState>('off');
  readonly busy = signal(false);
  private listening = false;

  private get supported(): boolean {
    return typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  }

  private get isIos(): boolean {
    return /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  }

  private get standalone(): boolean {
    return window.matchMedia?.('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone === true;
  }

  /** État réel de cet appareil pour l'utilisateur connecté ; réabonne en silence le même utilisateur après reconnexion. */
  async refresh(userCode: string): Promise<void> {
    this.listen();
    if (!window.isSecureContext) { this.state.set('insecure'); return; }
    if (!this.supported) { this.state.set(this.isIos && !this.standalone ? 'ios-install' : 'unsupported'); return; }
    if (Notification.permission === 'denied') { this.state.set('denied'); return; }
    try {
      const reg = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
      const sub = await reg.pushManager.getSubscription();
      if (Notification.permission !== 'granted') { this.state.set('off'); return; }
      if (sub) {
        const r = await firstValueFrom(this.http.post<{ subscribed: boolean }>(`${environment.apiBase}/push/subscriptions/status`, { endpoint: sub.endpoint }));
        if (r.subscribed) { this.state.set('on'); return; }
      }
      if (localStorage.getItem(OWNER_KEY) === userCode) { await this.subscribe(reg); this.state.set('on'); return; }
      this.state.set('off');
    } catch {
      this.state.set('off');
    }
  }

  /** À appeler depuis un clic : le navigateur demande l'autorisation. */
  async enable(userCode: string): Promise<PushState> {
    if (!this.supported || !window.isSecureContext) { return this.state(); }
    this.busy.set(true);
    try {
      const perm = await Notification.requestPermission();
      if (perm !== 'granted') { this.state.set(perm === 'denied' ? 'denied' : 'off'); return this.state(); }
      const reg = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
      await navigator.serviceWorker.ready;
      await this.subscribe(reg);
      localStorage.setItem(OWNER_KEY, userCode);
      this.state.set('on');
    } catch {
      this.state.set('off');
      throw new Error('push');
    } finally {
      this.busy.set(false);
    }
    return this.state();
  }

  async disable(): Promise<void> {
    this.busy.set(true);
    try { await this.detach(); } finally { this.busy.set(false); }
  }

  /** Déconnexion : retire l'abonnement côté serveur (jeton encore valide) puis dans le navigateur. */
  async detach(): Promise<void> {
    localStorage.removeItem(OWNER_KEY);
    if (!this.supported) { return; }
    try {
      const reg = await navigator.serviceWorker.getRegistration('/');
      const sub = await reg?.pushManager.getSubscription();
      if (sub) {
        await firstValueFrom(this.http.post(`${environment.apiBase}/push/subscriptions/remove`, { endpoint: sub.endpoint })).catch(() => undefined);
        await sub.unsubscribe().catch(() => undefined);
      }
    } catch { /* rien à retirer */ }
    if (this.state() === 'on') { this.state.set('off'); }
  }

  test(lang: string): Promise<unknown> {
    return firstValueFrom(this.http.post(`${environment.apiBase}/push/test?lang=${lang === 'en' ? 'en' : 'fr'}`, {}));
  }

  private async subscribe(reg: ServiceWorkerRegistration): Promise<void> {
    const { publicKey } = await firstValueFrom(this.http.get<{ publicKey: string }>(`${environment.apiBase}/push/public-key`));
    const key = b64ToBytes(publicKey);
    let sub = await reg.pushManager.getSubscription();
    if (sub && !sameKey(sub.options.applicationServerKey, key)) { await sub.unsubscribe(); sub = null; }
    sub ??= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
    const j = sub.toJSON();
    await firstValueFrom(this.http.post(`${environment.apiBase}/push/subscriptions`, { endpoint: j.endpoint, keys: { p256dh: j.keys?.['p256dh'], auth: j.keys?.['auth'] } }));
  }

  /** Clic sur une notification alors que KIFAA est ouvert : on va à la page concernée. */
  private listen(): void {
    if (this.listening || !this.supported) { return; }
    this.listening = true;
    navigator.serviceWorker.addEventListener('message', (e: MessageEvent) => {
      const url = e.data?.url;
      if (e.data?.type === 'kifaa-open' && typeof url === 'string' && url.startsWith('/') && !url.startsWith('//')) {
        this.router.navigateByUrl(url);
      }
    });
  }
}

function b64ToBytes(b64: string): Uint8Array<ArrayBuffer> {
  const s = atob(b64.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (b64.length % 4)) % 4));
  const out = new Uint8Array(new ArrayBuffer(s.length));
  for (let i = 0; i < s.length; i++) { out[i] = s.charCodeAt(i); }
  return out;
}

function sameKey(a: ArrayBuffer | null, b: Uint8Array): boolean {
  if (!a) { return false; }
  const x = new Uint8Array(a);
  return x.length === b.length && x.every((v, i) => v === b[i]);
}
