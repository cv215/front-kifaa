import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, computed, effect, inject, input, signal, viewChild } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { environment } from '../../../environments/environment';
import { SessionService } from '../../core/session.service';
import { I18nService } from '../../core/i18n.service';
import { UserDataService } from '../../core/user-data.service';
import { errorMessage } from '../../core/api';
import { DateTimePipe, TranslatePipe } from '../../shared/pipes';
import { IconComponent } from '../../shared/icon';
import { AvatarComponent } from '../../shared/avatar';
import { CameraButtonComponent } from '../../shared/camera';

interface AttachmentView { id: number; filename: string | null; contentType: string; sizeBytes: number; }
interface MessageView { id: number; senderCode: string; mine: boolean; body: string | null; createdAt: string; attachments: AttachmentView[]; }

const MAX_FILES = 5;
const MAX_VIDEO = 25 * 1024 * 1024;
const MAX_OTHER = 10 * 1024 * 1024;
const ACCEPT = 'image/jpeg,image/png,image/webp,application/pdf,video/mp4,video/quicktime,video/webm';
const POLL_MS = 15000;

/**
 * Conversation entre le client et le fournisseur d'une transaction (texte, photos, vidéos, PDF).
 * Les messages ne peuvent être ni modifiés ni supprimés : ils servent de preuves en cas de litige.
 */
@Component({
  selector: 'kf-tx-messages',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, TranslatePipe, DateTimePipe, IconComponent, AvatarComponent, CameraButtonComponent],
  template: `
    <section class="panel chat" id="messages">
      <header class="panel-head">
        <div><h3>{{ 'msg.title' | t }}</h3><p>{{ readOnly() ? ('msg.subStaff' | t) : ('msg.sub' | t: { name: counterpartyName() }) }}</p></div>
        <span class="pill" data-tone="gray"><kf-icon name="lock" [size]="12" />{{ 'msg.evidence' | t }}</span>
      </header>

      <div class="thread" #thread [attr.aria-label]="'msg.title' | t" role="log" aria-live="polite">
        @for (m of messages(); track m.id) {
          @if (dayLabel(m, $index); as day) { <p class="day"><span>{{ day }}</span></p> }
          <div class="msg-row" [class.mine]="m.mine">
            @if (!m.mine) {
              <kf-avatar class="av" [code]="m.senderCode" [name]="readOnly() ? m.senderCode : counterpartyName()" [photo]="!readOnly() && counterpartyPhoto()" [letters]="1" />
            }
            <div class="bubble">
              @if (readOnly()) { <small class="who mono">{{ m.senderCode }}</small> }
              @if (m.body) { <p class="text">{{ m.body }}</p> }
              @if (m.attachments.length) {
                <div class="atts">
                  @for (a of m.attachments; track a.id) {
                    @if (isImage(a)) {
                      <button type="button" class="thumb" (click)="open(a)" [attr.aria-label]="a.filename ?? ('msg.photo' | t)">
                        @if (blobs()[a.id]; as src) { <img [src]="src" alt="" /> } @else { <span class="ph"><kf-icon name="camera" [size]="18" /></span> }
                      </button>
                    } @else if (isVideo(a)) {
                      @if (blobs()[a.id]; as src) { <video class="video" [src]="src" controls preload="metadata"></video> }
                      @else { <button type="button" class="file" (click)="load(a)"><kf-icon name="play" [size]="16" /><span>{{ a.filename ?? ('msg.video' | t) }}<small>{{ size(a.sizeBytes) }} · {{ 'msg.tapToLoad' | t }}</small></span></button> }
                    } @else {
                      <button type="button" class="file" (click)="open(a)"><kf-icon name="fileText" [size]="16" /><span>{{ a.filename ?? 'PDF' }}<small>PDF · {{ size(a.sizeBytes) }}</small></span></button>
                    }
                  }
                </div>
              }
              <span class="time">{{ m.createdAt | dt }}</span>
            </div>
          </div>
        } @empty {
          @if (loaded()) {
            <div class="empty"><span class="e-ico"><kf-icon name="send" [size]="20" /></span>
              <strong>{{ 'msg.empty' | t }}</strong><small>{{ 'msg.emptySub' | t }}</small></div>
          }
        }
      </div>

      @if (readOnly()) {
        <p class="ro"><kf-icon name="eye" [size]="15" />{{ 'msg.readOnly' | t }}</p>
      } @else {
        <form class="composer" (ngSubmit)="send()">
          @if (files().length) {
            <div class="chips">
              @for (f of files(); track $index) {
                <span class="chip"><kf-icon [name]="f.type.startsWith('video/') ? 'play' : f.type === 'application/pdf' ? 'fileText' : 'camera'" [size]="13" />
                  <span class="cn">{{ f.name }}</span><small>{{ size(f.size) }}</small>
                  <button type="button" (click)="removeFile($index)" [attr.aria-label]="'common.remove' | t"><kf-icon name="x" [size]="12" /></button></span>
              }
            </div>
          }
          <div class="bar">
            <label class="attach" [attr.title]="'msg.attach' | t">
              <kf-icon name="paperclip" [size]="18" />
              <input type="file" multiple [accept]="accept" (change)="pick($event)" [disabled]="busy()" [attr.aria-label]="'msg.attach' | t" />
            </label>
            <kf-camera-button facing="environment" variant="icon" label="msg.camera" (photo)="addFiles([$event])" [disabled]="busy()" />
            <textarea name="body" rows="1" [(ngModel)]="body" maxlength="2000" [placeholder]="'msg.placeholder' | t"
                      (keydown.enter)="onEnter($event)" [disabled]="busy()"></textarea>
            <button type="submit" class="btn btn-primary btn-sm send" [disabled]="busy() || (!body.trim() && !files().length)">
              <kf-icon name="send" [size]="15" /><span>{{ (busy() ? 'msg.sending' : 'msg.send') | t }}</span></button>
          </div>
          <p class="hint">{{ 'msg.limits' | t }}</p>
          @if (error()) { <p class="err" role="alert"><kf-icon name="alert" [size]="14" />{{ error() }}</p> }
        </form>
      }
    </section>
  `,
  styles: [`
    .chat { margin-bottom: 1.25rem; }
    .thread { display: flex; flex-direction: column; gap: .55rem; max-height: 460px; min-height: 160px; overflow-y: auto; padding: .9rem;
      border-radius: 14px; background: var(--bg); border: 1px solid var(--line); }
    .day { text-align: center; margin: .4rem 0; font-size: .72rem; color: var(--ink-500); font-weight: 600; }
    .day span { padding: .15rem .6rem; border-radius: 999px; background: var(--surface); border: 1px solid var(--line); }
    .msg-row { display: flex; flex-wrap: nowrap; align-items: flex-end; gap: .5rem; max-width: 82%; }
    .msg-row.mine { align-self: flex-end; flex-direction: row-reverse; }
    .av { width: 30px; height: 30px; flex: none; border-radius: 50%; display: grid; place-items: center; font-size: .75rem; font-weight: 700;
      background: var(--blue-50); color: var(--blue-700); }
    .bubble { padding: .55rem .75rem .4rem; border-radius: 16px 16px 16px 4px; background: var(--surface); border: 1px solid var(--line);
      box-shadow: 0 1px 2px rgba(16, 45, 54, .05); min-width: 0; }
    .mine .bubble { border-radius: 16px 16px 4px 16px; background: var(--brand); border-color: var(--brand); color: #fff; }
    .who { display: block; font-size: .7rem; font-weight: 700; color: var(--brand); margin-bottom: .15rem; }
    .text { margin: 0; white-space: pre-wrap; overflow-wrap: anywhere; font-size: .92rem; line-height: 1.45; }
    .time { display: block; margin-top: .25rem; font-size: .68rem; opacity: .7; text-align: right; }
    .atts { display: flex; flex-wrap: wrap; gap: .4rem; margin-top: .35rem; }
    .thumb { width: 132px; height: 132px; padding: 0; border: 0; border-radius: 12px; overflow: hidden; cursor: zoom-in; background: var(--bg); }
    .thumb img { width: 100%; height: 100%; object-fit: cover; display: block; }
    .ph { width: 100%; height: 100%; display: grid; place-items: center; color: var(--ink-500); }
    .video { width: 240px; max-width: 100%; border-radius: 12px; background: #000; }
    .file { display: inline-flex; align-items: center; gap: .55rem; padding: .5rem .7rem; border-radius: 12px; border: 1px solid var(--line);
      background: var(--bg); color: var(--ink-900); cursor: pointer; text-align: left; max-width: 240px; }
    .file span { display: flex; flex-direction: column; min-width: 0; font-size: .82rem; font-weight: 600; overflow: hidden; text-overflow: ellipsis; }
    .file small { font-weight: 500; color: var(--ink-500); }
    .mine .file { background: rgba(255, 255, 255, .14); border-color: rgba(255, 255, 255, .25); color: #fff; }
    .mine .file small { color: rgba(255, 255, 255, .8); }
    .empty { margin: auto; display: flex; flex-direction: column; align-items: center; gap: .3rem; text-align: center; color: var(--ink-600); }
    .empty small { color: var(--ink-500); max-width: 320px; }
    .e-ico { width: 44px; height: 44px; border-radius: 50%; display: grid; place-items: center; background: var(--surface); color: var(--brand); border: 1px solid var(--line); }
    .composer { margin-top: .8rem; }
    .bar { display: flex; align-items: flex-end; gap: .5rem; }
    .bar textarea { flex: 1; min-height: 44px; max-height: 140px; resize: vertical; margin: 0; }
    .attach { position: relative; width: 44px; height: 44px; flex: none; display: grid; place-items: center; border-radius: 12px;
      border: 1px solid var(--line); background: var(--surface); color: var(--ink-700); cursor: pointer; }
    .attach:hover, .attach:focus-within { border-color: var(--brand); color: var(--brand); }
    .attach input { position: absolute; inset: 0; opacity: 0; cursor: pointer; }
    .send { height: 44px; }
    .chips { display: flex; flex-wrap: wrap; gap: .4rem; margin-bottom: .5rem; }
    .chip { display: inline-flex; align-items: center; gap: .35rem; padding: .3rem .4rem .3rem .6rem; border-radius: 999px; background: var(--bg);
      border: 1px solid var(--line); font-size: .78rem; max-width: 260px; }
    .chip .cn { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .chip small { color: var(--ink-500); }
    .chip button { border: 0; background: none; padding: .15rem; cursor: pointer; color: var(--ink-500); display: grid; }
    .hint { margin: .35rem 0 0; }
    .err { margin: .35rem 0 0; display: flex; align-items: center; gap: .35rem; color: var(--red-700); font-size: .85rem; font-weight: 600; }
    .ro { margin: .7rem 0 0; display: flex; align-items: center; gap: .4rem; font-size: .85rem; color: var(--ink-500); }
    @media (max-width: 600px) { .msg-row { max-width: 94%; } .send span { display: none; } .thumb { width: 110px; height: 110px; } }
  `]
})
export class TxMessagesComponent {
  private readonly http = inject(HttpClient);
  private readonly i18n = inject(I18nService);
  private readonly data = inject(UserDataService);
  readonly session = inject(SessionService);

  readonly txId = input.required<number>();
  readonly counterpartyName = input('');
  readonly counterpartyPhoto = input<boolean>(false);
  /** Observateur (personnel) : lecture seule. */
  readonly readOnly = input(false);

  readonly messages = signal<MessageView[]>([]);
  readonly loaded = signal(false);
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);
  readonly files = signal<File[]>([]);
  readonly blobs = signal<Record<number, string>>({});
  readonly accept = ACCEPT;
  body = '';
  private readonly thread = viewChild<ElementRef<HTMLElement>>('thread');
  private readonly lastId = computed(() => this.messages().at(-1)?.id ?? 0);
  private timer: ReturnType<typeof setInterval> | null = null;

  constructor() {
    effect(() => { const id = this.txId(); this.messages.set([]); this.loaded.set(false); this.fetch(id, true); });
    this.timer = setInterval(() => { if (!document.hidden) { this.fetch(this.txId(), false); } }, POLL_MS);
    inject(DestroyRef).onDestroy(() => {
      if (this.timer) { clearInterval(this.timer); }
      Object.values(this.blobs()).forEach(u => URL.revokeObjectURL(u));
    });
  }

  private fetch(txId: number, initial: boolean): void {
    const after = initial ? 0 : this.lastId();
    this.http.get<MessageView[]>(`${environment.apiBase}/transactions/${txId}/messages?after=${after}`).subscribe({
      next: list => {
        this.loaded.set(true);
        if (!list.length) { return; }
        this.messages.set(initial ? list : [...this.messages(), ...list]);
        list.flatMap(m => m.attachments).filter(a => this.isImage(a)).forEach(a => this.load(a));
        this.scrollDown();
        this.markRead(txId, list.some(m => !m.mine));
      },
      error: () => this.loaded.set(true)
    });
  }

  private markRead(txId: number, hasIncoming: boolean): void {
    if (this.readOnly() || !hasIncoming) { return; }
    this.http.post(`${environment.apiBase}/transactions/${txId}/messages/read`, {}).subscribe({
      next: () => this.data.markSeen(txId), error: () => {}
    });
  }

  pick(ev: Event): void {
    const input = ev.target as HTMLInputElement;
    const chosen = Array.from(input.files ?? []);
    input.value = '';
    this.addFiles(chosen);
  }

  addFiles(chosen: File[]): void {
    this.error.set(null);
    const all = [...this.files(), ...chosen];
    if (all.length > MAX_FILES) { this.error.set(this.i18n.t('errors.TOO_MANY_ATTACHMENTS')); return; }
    for (const f of chosen) {
      if (!ACCEPT.split(',').includes(f.type)) { this.error.set(this.i18n.t('errors.ATTACHMENT_TYPE_NOT_ALLOWED')); return; }
      if (f.size > (f.type.startsWith('video/') ? MAX_VIDEO : MAX_OTHER)) { this.error.set(this.i18n.t('errors.ATTACHMENT_TOO_LARGE')); return; }
    }
    this.files.set(all);
  }

  removeFile(i: number): void {
    this.files.set(this.files().filter((_, j) => j !== i));
  }

  onEnter(ev: Event): void {
    const k = ev as KeyboardEvent;
    if (!k.shiftKey) { k.preventDefault(); this.send(); }
  }

  send(): void {
    if (this.busy() || (!this.body.trim() && !this.files().length)) { return; }
    const form = new FormData();
    if (this.body.trim()) { form.append('body', this.body.trim()); }
    this.files().forEach(f => form.append('files', f, f.name));
    this.busy.set(true);
    this.error.set(null);
    this.http.post(`${environment.apiBase}/transactions/${this.txId()}/messages`, form).subscribe({
      next: () => { this.busy.set(false); this.body = ''; this.files.set([]); this.fetch(this.txId(), false); },
      error: e => { this.busy.set(false); this.error.set(errorMessage(e, this.i18n)); }
    });
  }

  /** Les pièces jointes exigent le jeton : chargées en blob puis affichées via une URL locale. */
  load(a: AttachmentView): void {
    if (this.blobs()[a.id]) { return; }
    this.http.get(`${environment.apiBase}/transactions/${this.txId()}/messages/attachments/${a.id}`, { responseType: 'blob' }).subscribe({
      next: b => this.blobs.set({ ...this.blobs(), [a.id]: URL.createObjectURL(b) }), error: () => {}
    });
  }

  open(a: AttachmentView): void {
    const go = (url: string) => window.open(url, '_blank', 'noopener');
    const existing = this.blobs()[a.id];
    if (existing) { go(existing); return; }
    this.http.get(`${environment.apiBase}/transactions/${this.txId()}/messages/attachments/${a.id}`, { responseType: 'blob' }).subscribe({
      next: b => { const u = URL.createObjectURL(b); this.blobs.set({ ...this.blobs(), [a.id]: u }); go(u); },
      error: e => this.error.set(errorMessage(e, this.i18n))
    });
  }

  isImage(a: AttachmentView): boolean { return a.contentType.startsWith('image/'); }

  isVideo(a: AttachmentView): boolean { return a.contentType.startsWith('video/'); }

  size(n: number): string {
    return n >= 1024 * 1024 ? (n / 1024 / 1024).toFixed(1) + ' Mo' : Math.max(1, Math.round(n / 1024)) + ' Ko';
  }

  dayLabel(m: MessageView, i: number): string | null {
    const d = new Date(m.createdAt).toDateString();
    const prev = i > 0 ? new Date(this.messages()[i - 1].createdAt).toDateString() : null;
    if (d === prev) { return null; }
    return new Date(m.createdAt).toLocaleDateString(this.i18n.lang() === 'fr' ? 'fr-FR' : 'en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
  }

  private scrollDown(): void {
    queueMicrotask(() => setTimeout(() => { const el = this.thread()?.nativeElement; if (el) { el.scrollTop = el.scrollHeight; } }));
  }
}
