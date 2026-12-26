import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, effect, inject, input, output, signal, untracked, viewChild } from '@angular/core';
import { HttpClient, HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { environment } from '../../environments/environment';
import { I18nService } from '../core/i18n.service';
import { errorMessage } from '../core/api';
import { TranslatePipe } from './pipes';
import { IconComponent } from './icon';

interface GuestMessage { id: number; mine: boolean; senderName: string | null; body: string; createdAt: string; read: boolean; }
interface GuestSession { id: number; firstName: string; closed: boolean; messages: GuestMessage[]; hasMore: boolean; }

const TOKEN_KEY = 'kf.guestChat';
const POLL_MS = 4000;

/**
 * Service client pour les visiteurs non inscrits, façon WhatsApp (page Contact).
 * Le jeton de la discussion reste dans ce navigateur : le visiteur retrouve sa discussion en revenant.
 */
@Component({
  selector: 'kf-guest-chat',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, TranslatePipe, IconComponent],
  template: `
    @if (open()) {
      <div class="backdrop" (click)="closed.emit()" aria-hidden="true"></div>
      <section class="gpanel" role="dialog" aria-modal="true" [attr.aria-label]="'guestChat.title' | t">
        <header class="head">
          <span class="av"><kf-icon name="headphones" [size]="20" /></span>
          <div class="gpeer"><strong>{{ 'chat.supportName' | t }}</strong><small>{{ 'guestChat.sub' | t }}</small></div>
          <button type="button" class="x" (click)="closed.emit()" [attr.aria-label]="'common.close' | t"><kf-icon name="x" [size]="18" /></button>
        </header>

        @if (!session()) {
          <form class="start" (ngSubmit)="start()">
            <div class="hello">
              <p class="bubble-in">{{ 'guestChat.hello' | t }}</p>
            </div>
            <label>{{ 'guestChat.firstName' | t }}
              <input name="fn" [(ngModel)]="firstName" maxlength="60" autocomplete="given-name" required /></label>
            <label>{{ 'guestChat.message' | t }}
              <textarea name="msg" rows="3" [(ngModel)]="firstMessage" maxlength="2000" required></textarea></label>
            <label>{{ 'guestChat.email' | t }}
              <input name="em" type="email" [(ngModel)]="email" maxlength="190" autocomplete="email" /></label>
            <label class="chk"><input type="checkbox" name="ne" [(ngModel)]="notifyEmail" [disabled]="!email.trim()" /> {{ 'guestChat.notify' | t }}</label>
            <p class="legal"><kf-icon name="lock" [size]="12" />{{ 'chat.supportNotice' | t }}</p>
            @if (error()) { <p class="err" role="alert">{{ error() }}</p> }
            <button type="submit" class="btn btn-primary" [disabled]="busy() || !firstName.trim() || !firstMessage.trim()">
              <kf-icon name="send" [size]="16" />{{ 'guestChat.start' | t }}</button>
          </form>
        } @else {
          <div class="msgs" #scroller role="log" aria-live="polite">
            <p class="notice"><kf-icon name="lock" [size]="12" />{{ 'chat.supportNotice' | t }}</p>
            @for (m of session()!.messages; track m.id) {
              @if (dayLabel($index); as d) { <p class="day"><span>{{ d }}</span></p> }
              <div class="kf-row" [class.mine]="m.mine">
                <div class="bubble">
                  @if (!m.mine) { <small class="sender">{{ m.senderName }}</small> }
                  <p>{{ m.body }}</p>
                  <span class="stamp">{{ clock(m.createdAt) }}
                    @if (m.mine) {
                      <span class="ticks" [class.read]="m.read" [attr.aria-label]="(m.read ? 'chat.read' : 'chat.sent') | t">
                        <kf-icon name="tick" [size]="14" />@if (m.read) { <kf-icon name="tick" [size]="14" /> }</span>
                    }
                  </span>
                </div>
              </div>
            }
            @if (waitingReply()) { <p class="wait">{{ 'guestChat.waiting' | t }}</p> }
          </div>
          @if (session()!.closed) {
            <div class="closedbar"><span>{{ 'guestChat.closedText' | t }}</span>
              <button type="button" class="btn btn-outline-primary btn-sm" (click)="reset()">{{ 'guestChat.newChat' | t }}</button></div>
          } @else {
            <form class="composer" (ngSubmit)="send()">
              <textarea name="body" rows="1" [(ngModel)]="body" maxlength="2000" [placeholder]="'chat.placeholder' | t"
                        (keydown.enter)="onEnter($event)" [attr.aria-label]="'chat.placeholder' | t"></textarea>
              <button type="submit" class="send" [disabled]="busy() || !body.trim()" [attr.aria-label]="'chat.send' | t"><kf-icon name="send" [size]="18" /></button>
            </form>
          }
          @if (error()) { <p class="err pad" role="alert">{{ error() }}</p> }
        }
      </section>
    }
  `,
  styles: [`
    .backdrop { position: fixed; inset: 0; z-index: 80; background: rgba(33, 37, 41, .35); }
    .gpanel { position: fixed; z-index: 81; right: 1.2rem; bottom: 1.2rem; width: min(400px, calc(100vw - 2rem)); height: min(620px, calc(100dvh - 2.4rem));
      display: flex; flex-direction: column; border-radius: 18px; overflow: hidden; background: var(--surface); border: 1px solid var(--line);
      box-shadow: 0 24px 60px rgba(33, 37, 41, .3); animation: up .3s ease-out; }
    @keyframes up { from { transform: translateY(24px); opacity: 0; } to { transform: none; opacity: 1; } }
    @media (prefers-reduced-motion: reduce) { .gpanel { animation: none; } }
    @media (max-width: 560px) { .gpanel { inset: 0; width: 100%; height: 100dvh; border-radius: 0; border: 0; } }
    .head { display: flex; align-items: center; gap: .7rem; padding: .75rem .9rem; background: var(--brand); color: #fff; }
    .av { width: 40px; height: 40px; border-radius: 50%; display: grid; place-items: center; background: rgba(255,255,255,.18); flex: none; }
    .gpeer { flex: 1; min-width: 0; display: flex; flex-direction: column; }
    .gpeer small { opacity: .85; font-size: .76rem; }
    .x { border: 0; background: none; color: #fff; cursor: pointer; padding: .35rem; border-radius: 8px; }
    .x:hover { background: rgba(255,255,255,.15); }
    .start { flex: 1; overflow-y: auto; padding: 1rem; display: flex; flex-direction: column; gap: .6rem;
      background: var(--bg) radial-gradient(color-mix(in srgb, var(--brand) 7%, transparent) 1px, transparent 1px) 0 0 / 18px 18px; }
    .start label { display: grid; gap: .3rem; font-size: .82rem; font-weight: 600; }
    .start input:not([type=checkbox]), .start textarea { font: inherit; font-weight: 400; padding: .55rem .75rem; border: 1px solid var(--line); border-radius: 10px; background: var(--surface); resize: vertical; }
    .start .chk { display: flex; gap: .45rem; align-items: center; font-weight: 500; }
    .hello { display: flex; }
    .bubble-in { margin: 0 0 .3rem; max-width: 90%; padding: .55rem .75rem; border-radius: 4px 12px 12px 12px; background: var(--surface); box-shadow: 0 1px 1px rgba(0,0,0,.08); font-size: .9rem; }
    .legal, .notice { display: flex; gap: .35rem; align-items: flex-start; font-size: .72rem; color: var(--ink-500); margin: 0; line-height: 1.4; }
    .notice { align-self: center; text-align: center; background: #f8f0d8; color: #7d6420; padding: .4rem .7rem; border-radius: 8px; margin-bottom: .4rem; }
    .msgs { flex: 1; overflow-y: auto; padding: .9rem; display: flex; flex-direction: column; gap: .3rem;
      background: var(--bg) radial-gradient(color-mix(in srgb, var(--brand) 7%, transparent) 1px, transparent 1px) 0 0 / 18px 18px; }
    .day { text-align: center; margin: .4rem 0; font-size: .72rem; font-weight: 600; color: var(--ink-500); }
    .day span { background: var(--surface); padding: .2rem .7rem; border-radius: 8px; }
    .kf-row { display: flex; }
    .kf-row.mine { justify-content: flex-end; }
    .bubble { max-width: 82%; padding: .4rem .6rem .3rem; border-radius: 4px 12px 12px 12px; background: var(--surface); box-shadow: 0 1px 1px rgba(0,0,0,.08); }
    .mine .bubble { border-radius: 12px 4px 12px 12px; background: color-mix(in srgb, var(--brand) 16%, var(--surface)); }
    .sender { display: block; font-size: .72rem; font-weight: 700; color: var(--brand); }
    .bubble p { margin: 0; white-space: pre-wrap; overflow-wrap: anywhere; font-size: .9rem; line-height: 1.4; }
    .stamp { display: flex; justify-content: flex-end; align-items: center; gap: .2rem; font-size: .66rem; color: var(--ink-500); }
    .ticks { display: inline-flex; }
    .ticks kf-icon + kf-icon { margin-left: -9px; }
    .ticks.read { color: #102a56; }
    .wait { align-self: center; font-size: .75rem; color: var(--ink-500); margin: .5rem 0 0; text-align: center; }
    .composer { display: flex; gap: .5rem; align-items: flex-end; padding: .55rem .7rem; border-top: 1px solid var(--line); background: var(--surface); }
    .composer textarea { flex: 1; resize: none; max-height: 120px; border: 1px solid var(--line); border-radius: 22px; padding: .55rem .9rem; font: inherit; background: var(--bg); }
    .send { width: 42px; height: 42px; flex: none; border-radius: 50%; border: 0; background: var(--brand); color: #fff; display: grid; place-items: center; cursor: pointer; }
    .send:disabled { opacity: .45; cursor: default; }
    .closedbar { display: flex; gap: .6rem; align-items: center; justify-content: space-between; padding: .7rem .9rem; font-size: .82rem;
      color: var(--ink-500); border-top: 1px solid var(--line); background: var(--surface); }
    .err { color: var(--red-600, #dc3545); font-size: .8rem; margin: 0; }
    .err.pad { padding: .3rem .9rem .6rem; background: var(--surface); }
  `]
})
export class GuestChatComponent {
  private readonly http = inject(HttpClient);
  private readonly i18n = inject(I18nService);
  private readonly api = `${environment.apiBase}/public/support-chat`;

  readonly open = input(false);
  readonly closed = output<void>();

  readonly session = signal<GuestSession | null>(null);
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);
  firstName = '';
  firstMessage = '';
  email = '';
  notifyEmail = false;
  body = '';

  private token: string | null = readToken();
  private readonly scroller = viewChild<ElementRef<HTMLElement>>('scroller');
  private lastId = 0;

  constructor() {
    effect(() => {
      if (this.open()) { untracked(() => { if (this.token) { this.load(true); } }); }
    });
    const timer = setInterval(() => { if (this.open() && this.token && !document.hidden) { this.load(false); } }, POLL_MS);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
  }

  /** Le visiteur attend une première réponse (dernier message de sa part). */
  waitingReply(): boolean {
    const m = this.session()?.messages ?? [];
    return m.length > 0 && m.every(x => x.mine);
  }

  private headers(): HttpHeaders {
    return new HttpHeaders({ 'X-Guest-Token': this.token ?? '' });
  }

  private load(first: boolean): void {
    this.http.get<GuestSession>(this.api, { headers: this.headers() }).subscribe({
      next: s => {
        const last = s.messages.length ? s.messages[s.messages.length - 1].id : 0;
        this.session.set(s);
        if (first || last > this.lastId) { this.scrollDown(); }
        this.lastId = last;
      },
      error: (e: HttpErrorResponse) => {
        // Jeton inconnu (discussion supprimée) : on repart d'un formulaire vierge.
        if (e.status === 404) { this.reset(); } else if (first) { this.error.set(errorMessage(e, this.i18n)); }
      }
    });
  }

  start(): void {
    if (this.busy() || !this.firstName.trim() || !this.firstMessage.trim()) { return; }
    this.busy.set(true);
    this.error.set(null);
    this.http.post<{ token: string; session: GuestSession }>(this.api, {
      firstName: this.firstName.trim(), message: this.firstMessage.trim(), email: this.email.trim() || null,
      notifyEmail: this.notifyEmail && !!this.email.trim(), language: this.i18n.lang()
    }).subscribe({
      next: r => {
        this.busy.set(false);
        this.token = r.token;
        try { localStorage.setItem(TOKEN_KEY, r.token); } catch { /* stockage indisponible : discussion limitée à cet onglet */ }
        this.session.set(r.session);
        this.firstMessage = '';
        this.scrollDown();
      },
      error: e => { this.busy.set(false); this.error.set(errorMessage(e, this.i18n)); }
    });
  }

  send(): void {
    const text = this.body.trim();
    if (!text || this.busy() || !this.token) { return; }
    this.busy.set(true);
    this.error.set(null);
    this.http.post<GuestMessage>(`${this.api}/messages`, { body: text }, { headers: this.headers() }).subscribe({
      next: m => {
        this.busy.set(false);
        this.body = '';
        this.session.update(s => s ? { ...s, messages: [...s.messages, m] } : s);
        this.lastId = m.id;
        this.scrollDown();
      },
      error: e => { this.busy.set(false); this.error.set(errorMessage(e, this.i18n)); this.load(false); }
    });
  }

  onEnter(ev: Event): void {
    const k = ev as KeyboardEvent;
    if (k.shiftKey || k.isComposing) { return; }
    ev.preventDefault();
    this.send();
  }

  /** Nouvelle discussion (après clôture par le service client ou jeton perdu). */
  reset(): void {
    this.token = null;
    try { localStorage.removeItem(TOKEN_KEY); } catch { /* ignore */ }
    this.session.set(null);
    this.lastId = 0;
  }

  private scrollDown(): void {
    requestAnimationFrame(() => { const el = this.scroller()?.nativeElement; if (el) { el.scrollTop = el.scrollHeight; } });
  }

  clock(iso: string): string {
    return new Date(iso).toLocaleTimeString(this.i18n.lang() === 'en' ? 'en-GB' : 'fr-FR', { hour: '2-digit', minute: '2-digit' });
  }

  dayLabel(i: number): string | null {
    const l = this.session()?.messages ?? [];
    const cur = new Date(l[i].createdAt);
    if (i > 0 && new Date(l[i - 1].createdAt).toDateString() === cur.toDateString()) { return null; }
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const d = new Date(cur); d.setHours(0, 0, 0, 0);
    const diff = Math.round((today.getTime() - d.getTime()) / 86400000);
    if (diff === 0) { return this.i18n.t('chat.today'); }
    if (diff === 1) { return this.i18n.t('chat.yesterday'); }
    return cur.toLocaleDateString(this.i18n.lang() === 'en' ? 'en-GB' : 'fr-FR', { day: 'numeric', month: 'long' });
  }
}

function readToken(): string | null {
  try { return localStorage.getItem(TOKEN_KEY); } catch { return null; }
}
