import { Component, computed, inject, signal } from '@angular/core';
import { PushService } from '../core/push.service';
import { SessionService } from '../core/session.service';
import { I18nService } from '../core/i18n.service';
import { IconComponent } from './icon';
import { TranslatePipe } from './pipes';

const LATER_KEY = 'kifaa.push.later';

/** Aperçu d'une notification telle qu'elle apparaît sur le téléphone (illustration, pas de donnée réelle). */
@Component({
  selector: 'kf-push-preview',
  imports: [TranslatePipe],
  template: `
    <div class="np" aria-hidden="true">
      <img src="icons/icon-192.png" alt="" width="34" height="34" />
      <div class="np-t"><span class="np-h"><strong>KIFAA</strong><small>{{ 'push.now' | t }}</small></span>
        <strong class="np-s">{{ 'push.sampleTitle' | t }}</strong><span class="np-b">{{ 'push.sampleBody' | t }}</span></div>
    </div>
  `,
  styles: `
    .np { display: flex; gap: .65rem; align-items: flex-start; padding: .7rem .8rem; border-radius: 18px; width: 100%; max-width: 340px;
      background: rgba(255,255,255,.96); color: #212529; box-shadow: 0 10px 30px -12px rgba(33, 37, 41,.45), 0 1px 3px rgba(33, 37, 41,.12); }
    .np img { border-radius: 9px; flex: none; }
    .np-t { display: flex; flex-direction: column; min-width: 0; font-size: .8rem; line-height: 1.3; }
    .np-h { display: flex; justify-content: space-between; gap: .5rem; font-size: .72rem; color: #6c757d; }
    .np-h strong { color: #212529; letter-spacing: .02em; }
    .np-s { font-size: .84rem; }
    .np-b { color: #343a40; overflow: hidden; text-overflow: ellipsis; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; }
  `
})
export class PushPreviewComponent {}

/** Bandeau d'invitation (espace utilisateur) : visible tant que les notifications ne sont pas activées sur cet appareil. */
@Component({
  selector: 'kf-push-banner',
  imports: [TranslatePipe, IconComponent, PushPreviewComponent],
  template: `
    @if (visible()) {
      <section class="pb" role="region" [attr.aria-label]="'push.bannerTitle' | t">
        <span class="pb-ico"><kf-icon name="bell" [size]="22" /></span>
        <div class="pb-txt">
          <strong>{{ 'push.bannerTitle' | t }}</strong>
          <span>{{ (push.state() === 'ios-install' ? 'push.iosInstall' : 'push.bannerText') | t }}</span>
          @if (failed()) { <span class="pb-err" role="alert">{{ 'push.failed' | t }}</span> }
        </div>
        <kf-push-preview class="pb-prev" />
        <div class="pb-act">
          @if (push.state() === 'off') {
            <button class="btn btn-primary" (click)="enable()" [disabled]="push.busy()"><kf-icon name="bell" [size]="16" />{{ 'push.enable' | t }}</button>
          }
          <button class="btn btn-outline-primary" (click)="later()">{{ 'push.later' | t }}</button>
        </div>
      </section>
    }
  `,
  styles: `
    .pb { display: grid; grid-template-columns: auto 1fr auto auto; align-items: center; gap: .9rem 1rem; padding: .9rem 1rem; margin-bottom: 1rem;
      border-radius: 18px; border: 1px solid color-mix(in srgb, var(--brand) 30%, var(--line));
      background: linear-gradient(120deg, color-mix(in srgb, var(--brand) 10%, var(--surface)), var(--surface) 60%); }
    .pb-ico { width: 44px; height: 44px; border-radius: 14px; display: grid; place-items: center; background: var(--brand); color: #fff; }
    .pb-txt { display: flex; flex-direction: column; gap: .2rem; min-width: 0; }
    .pb-txt strong { font-size: .98rem; }
    .pb-txt span { font-size: .84rem; color: var(--ink-600); }
    .pb-err { color: var(--red-700, #dc3545) !important; font-weight: 600; }
    .pb-act { display: flex; gap: .5rem; flex-wrap: wrap; }
    .pb-act .btn { display: inline-flex; align-items: center; gap: .4rem; }
    @media (max-width: 1100px) { .pb-prev { display: none; } .pb { grid-template-columns: auto 1fr auto; } }
    @media (max-width: 640px) { .pb { grid-template-columns: auto 1fr; } .pb-act { grid-column: 1 / -1; } .pb-act .btn { flex: 1; justify-content: center; } }
  `
})
export class PushBannerComponent {
  readonly push = inject(PushService);
  private session = inject(SessionService);
  private readonly dismissed = signal(localStorage.getItem(LATER_KEY) !== null && Date.now() - Number(localStorage.getItem(LATER_KEY)) < 7 * 864e5);
  readonly failed = signal(false);
  readonly visible = computed(() => !this.dismissed() && (this.push.state() === 'off' || this.push.state() === 'ios-install'));

  async enable(): Promise<void> {
    this.failed.set(false);
    try { await this.push.enable(this.session.user()?.userCode ?? ''); } catch { this.failed.set(true); }
  }

  /** Rappel dans 7 jours ; le réglage reste disponible dans Paramètres › Sécurité. */
  later(): void {
    localStorage.setItem(LATER_KEY, String(Date.now()));
    this.dismissed.set(true);
  }
}

/** Réglage « Notifications sur cet appareil » (page Sécurité) : état, activation, essai, aide si bloqué. */
@Component({
  selector: 'kf-push-settings',
  imports: [TranslatePipe, IconComponent, PushPreviewComponent],
  template: `
    <div class="card card-body ps">
      <h2><kf-icon name="bell" [size]="20" />{{ 'push.settingsTitle' | t }}</h2>
      <p class="muted small">{{ 'push.settingsText' | t }}</p>
      <kf-push-preview />
      <div class="st" [attr.data-s]="push.state()">
        <span class="dot"></span><strong>{{ 'push.state.' + push.state() | t }}</strong>
      </div>
      @switch (push.state()) {
        @case ('on') {
          <div class="kf-row">
            <button class="btn btn-outline-primary" (click)="test()" [disabled]="push.busy() || testing()"><kf-icon name="send" [size]="16" />{{ 'push.test' | t }}</button>
            <button class="btn btn-outline-primary" (click)="push.disable()" [disabled]="push.busy()">{{ 'push.disable' | t }}</button>
          </div>
          @if (sent()) { <p class="small ok">{{ 'push.testSent' | t }}</p> }
        }
        @case ('off') {
          <button class="btn btn-primary" (click)="enable()" [disabled]="push.busy()"><kf-icon name="bell" [size]="16" />{{ 'push.enable' | t }}</button>
        }
        @default { <p class="small help">{{ 'push.help.' + push.state() | t }}</p> }
      }
      @if (failed()) { <p class="small err" role="alert">{{ 'push.failed' | t }}</p> }
    </div>
  `,
  styles: `
    .ps { display: flex; flex-direction: column; gap: .75rem; align-items: flex-start; }
    .ps h2 { display: flex; align-items: center; gap: .5rem; margin: 0; }
    .ps p { margin: 0; }
    .st { display: inline-flex; align-items: center; gap: .5rem; padding: .35rem .75rem; border-radius: 999px; border: 1px solid var(--line); font-size: .85rem; }
    .dot { width: 9px; height: 9px; border-radius: 50%; background: var(--ink-400); }
    .st[data-s="on"] .dot { background: var(--brand); box-shadow: 0 0 0 3px color-mix(in srgb, var(--brand) 20%, transparent); }
    .st[data-s="denied"] .dot { background: #dc3545; }
    .kf-row { display: flex; gap: .5rem; flex-wrap: wrap; }
    .btn { display: inline-flex; align-items: center; gap: .4rem; }
    .ok { color: var(--brand); font-weight: 600; }
    .err { color: var(--red-700, #dc3545); font-weight: 600; }
    .help { padding: .6rem .8rem; border-radius: 12px; background: var(--bg); border: 1px solid var(--line); }
  `
})
export class PushSettingsComponent {
  readonly push = inject(PushService);
  private session = inject(SessionService);
  private i18n = inject(I18nService);
  readonly testing = signal(false);
  readonly sent = signal(false);
  readonly failed = signal(false);

  async enable(): Promise<void> {
    this.failed.set(false);
    try { await this.push.enable(this.session.user()?.userCode ?? ''); } catch { this.failed.set(true); }
  }

  async test(): Promise<void> {
    this.testing.set(true);
    this.sent.set(false);
    try { await this.push.test(this.i18n.lang()); this.sent.set(true); } catch { this.failed.set(true); } finally { this.testing.set(false); }
  }
}
