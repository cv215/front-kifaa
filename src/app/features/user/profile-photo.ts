import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environments/environment';
import { SessionService } from '../../core/session.service';
import { PhotoService } from '../../core/photo.service';
import { I18nService } from '../../core/i18n.service';
import { errorMessage } from '../../core/api';
import { UserSummary } from '../../core/models';
import { TranslatePipe } from '../../shared/pipes';
import { IconComponent } from '../../shared/icon';
import { AvatarComponent } from '../../shared/avatar';
import { CameraButtonComponent } from '../../shared/camera';
import { toJpeg } from '../../shared/image-prep';

const SIDE = 512;
const MAX_INPUT = 15 * 1024 * 1024;

/**
 * Photo de profil : l'image est recadrée en carré et compressée dans le navigateur avant l'envoi,
 * puis le serveur vérifie de nouveau son type et la stocke chiffrée.
 */
@Component({
  selector: 'kf-profile-photo',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TranslatePipe, IconComponent, AvatarComponent, CameraButtonComponent],
  template: `
    @if (session.user(); as u) {
      <section class="panel photo-card" id="photo">
        <header class="panel-head">
          <div><h3>{{ 'photo.title' | t }}</h3><p>{{ 'photo.sub' | t }}</p></div>
          @if (u.photoVersion) { <span class="pill" data-tone="green">{{ 'photo.set' | t }}</span> }
          @else { <span class="pill" data-tone="amber">{{ 'photo.missing' | t }}</span> }
        </header>

        <div class="body">
          <div class="drop" [class.over]="dragOver()" (dragover)="$event.preventDefault(); dragOver.set(true)"
               (dragleave)="dragOver.set(false)" (drop)="onDrop($event)">
            <span class="big">
              @if (preview(); as p) { <img [src]="p" alt="" /> }
              @else { <kf-avatar class="big-av" [code]="u.userCode" [name]="fullName()" [photo]="u.photoVersion" /> }
            </span>
            <div class="actions">
              @if (preview()) {
                <button type="button" class="btn btn-primary btn-sm" (click)="save()" [disabled]="busy()">
                  <kf-icon name="check" [size]="15" />{{ (busy() ? 'photo.saving' : 'photo.save') | t }}</button>
                <button type="button" class="btn btn-outline-primary btn-sm" (click)="cancel()" [disabled]="busy()">{{ 'common.cancel' | t }}</button>
              } @else {
                <label class="btn btn-primary btn-sm file-btn">
                  <kf-icon name="upload" [size]="15" />{{ (u.photoVersion ? 'photo.change' : 'photo.choose') | t }}
                  <input type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif" (change)="onPick($event)" [disabled]="busy()" />
                </label>
                <kf-camera-button facing="user" guide="face" label="camera.take" (photo)="prepare($event)" [disabled]="busy()" />
                @if (u.photoVersion && !confirmRemove()) {
                  <button type="button" class="btn btn-outline-primary btn-sm" (click)="confirmRemove.set(true)" [disabled]="busy()">
                    <kf-icon name="trash" [size]="15" />{{ 'photo.remove' | t }}</button>
                }
                @if (confirmRemove()) {
                  <span class="confirm">{{ 'photo.removeConfirm' | t }}
                    <button type="button" class="btn btn-danger btn-sm" (click)="remove()" [disabled]="busy()">{{ 'photo.remove' | t }}</button>
                    <button type="button" class="btn btn-outline-primary btn-sm" (click)="confirmRemove.set(false)">{{ 'common.cancel' | t }}</button>
                  </span>
                }
              }
            </div>
            <p class="formats">{{ 'photo.drop' | t }} · {{ 'photo.formats' | t }}</p>
            @if (error()) { <p class="msg err" role="alert"><kf-icon name="alert" [size]="15" />{{ error() }}</p> }
            @if (info()) { <p class="msg ok" role="status"><kf-icon name="check" [size]="15" />{{ info() }}</p> }
          </div>

          <div class="side">
            <p class="side-title">{{ 'photo.previewLabel' | t }}</p>
            <div class="seen">
              <span class="seen-av">
                @if (preview(); as p) { <img [src]="p" alt="" /> }
                @else { <kf-avatar class="fill" [code]="u.userCode" [name]="fullName()" [photo]="u.photoVersion" /> }
              </span>
              <span class="seen-txt"><strong>{{ maskedName() }}</strong><small><span class="mono">{{ u.userCode }}</span>@if (u.kycStatus === 'VERIFIED') { · {{ 'photo.previewSub' | t }} }</small></span>
              @if (u.kycStatus === 'VERIFIED') { <span class="pill" data-tone="green"><kf-icon name="check" [size]="12" />ID</span> }
            </div>
            <p class="side-title">{{ 'photo.tipsTitle' | t }}</p>
            <ul class="tips">
              <li><kf-icon name="check" [size]="14" />{{ 'photo.tip1' | t }}</li>
              <li><kf-icon name="check" [size]="14" />{{ 'photo.tip2' | t }}</li>
              <li><kf-icon name="check" [size]="14" />{{ 'photo.tip3' | t }}</li>
            </ul>
            <p class="privacy"><kf-icon name="lock" [size]="14" />{{ 'photo.privacy' | t }}</p>
          </div>
        </div>
      </section>
    }
  `,
  styles: [`
    .photo-card { margin-bottom: 1.25rem; }
    .body { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.1fr); gap: 1.5rem; }
    .drop { display: flex; flex-direction: column; align-items: center; text-align: center; gap: .9rem; padding: 1.5rem 1rem;
      border: 1.5px dashed var(--line); border-radius: 16px; background: var(--bg); transition: border-color .2s, background .2s; }
    .drop.over { border-color: var(--brand); background: color-mix(in srgb, var(--brand) 6%, var(--bg)); }
    .big { width: 128px; height: 128px; border-radius: 50%; overflow: hidden; display: grid; place-items: center;
      box-shadow: 0 0 0 4px var(--surface), 0 0 0 6px color-mix(in srgb, var(--brand) 40%, transparent), 0 18px 36px -18px rgba(33, 37, 41, .45); }
    .big img, .seen-av img { width: 100%; height: 100%; object-fit: cover; display: block; }
    .big-av { width: 100%; height: 100%; display: grid; place-items: center; font-family: var(--font-display); font-weight: 800;
      font-size: 2.4rem; color: #fff; background: linear-gradient(135deg, #102a56, #102a56); }
    .actions { display: flex; flex-wrap: wrap; gap: .5rem; justify-content: center; align-items: center; }
    .file-btn { position: relative; overflow: hidden; cursor: pointer; }
    .file-btn input { position: absolute; inset: 0; opacity: 0; cursor: pointer; }
    .file-btn:focus-within { outline: 2px solid var(--brand); outline-offset: 2px; }
    .confirm { display: inline-flex; flex-wrap: wrap; gap: .4rem; align-items: center; justify-content: center; font-size: .85rem; color: var(--ink-700); }
    .formats { margin: 0; font-size: .78rem; color: var(--ink-500); }
    .msg { margin: 0; display: inline-flex; align-items: center; gap: .35rem; font-size: .85rem; font-weight: 600; }
    .msg.err { color: var(--red-700); }
    .msg.ok { color: var(--brand); }
    .side { display: flex; flex-direction: column; gap: .7rem; }
    .side-title { margin: 0; font-size: .72rem; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; color: var(--ink-500); }
    .seen { display: flex; align-items: center; gap: .8rem; padding: .8rem .9rem; border: 1px solid var(--line); border-radius: 14px; background: var(--surface); }
    .seen-av { width: 44px; height: 44px; border-radius: 50%; overflow: hidden; flex: none; }
    .fill { width: 100%; height: 100%; display: grid; place-items: center; font-weight: 700; font-size: .9rem;
      background: var(--brand-50, #e2e8f3); color: var(--brand); }
    .seen-txt { display: flex; flex-direction: column; min-width: 0; flex: 1; }
    .seen-txt strong { font-size: .92rem; color: var(--ink-900); }
    .seen-txt small { font-size: .76rem; color: var(--ink-500); }
    .tips { list-style: none; margin: 0; padding: 0; display: grid; gap: .45rem; }
    .tips li { display: flex; gap: .5rem; align-items: flex-start; font-size: .86rem; color: var(--ink-700); }
    .tips kf-icon { color: var(--brand); margin-top: .15rem; flex: none; }
    .privacy { margin: .2rem 0 0; display: flex; gap: .45rem; align-items: flex-start; font-size: .8rem; color: var(--ink-500); }
    .privacy kf-icon { flex: none; margin-top: .1rem; }
    @media (max-width: 760px) { .body { grid-template-columns: minmax(0, 1fr); } }
  `]
})
export class ProfilePhotoComponent {
  readonly session = inject(SessionService);
  private readonly http = inject(HttpClient);
  private readonly photos = inject(PhotoService);
  private readonly i18n = inject(I18nService);

  readonly preview = signal<string | null>(null);
  readonly busy = signal(false);
  readonly dragOver = signal(false);
  readonly confirmRemove = signal(false);
  readonly error = signal<string | null>(null);
  readonly info = signal<string | null>(null);
  private blob: Blob | null = null;

  readonly fullName = computed(() => [this.session.user()?.firstName, this.session.user()?.lastName].filter(Boolean).join(' '));
  readonly maskedName = computed(() => {
    const u = this.session.user();
    return [u?.firstName, u?.lastName ? u.lastName[0] + '.' : ''].filter(Boolean).join(' ');
  });

  onPick(ev: Event): void {
    const input = ev.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (file) { this.prepare(file); }
  }

  onDrop(ev: DragEvent): void {
    ev.preventDefault();
    this.dragOver.set(false);
    const file = ev.dataTransfer?.files?.[0];
    if (file && !this.busy()) { this.prepare(file); }
  }

  /** Recadrage carré centré, 512 px, JPEG : une photo nette et légère. */
  async prepare(file: File): Promise<void> {
    this.error.set(null);
    this.info.set(null);
    this.confirmRemove.set(false);
    if (!/^image\//.test(file.type) && !/\.(heic|heif)$/i.test(file.name)) { this.error.set(this.i18n.t('photo.badType')); return; }
    if (file.size > MAX_INPUT) { this.error.set(this.i18n.t('photo.tooBig')); return; }
    try {
      // Orientation du téléphone appliquée, métadonnées (GPS…) retirées.
      const blob = await toJpeg(file, { maxSide: SIDE, quality: 0.88, square: true });
      this.cancel();
      this.blob = blob;
      this.preview.set(URL.createObjectURL(blob));
    } catch {
      this.error.set(this.i18n.t('photo.unreadable'));
    }
  }

  save(): void {
    if (!this.blob) { return; }
    const form = new FormData();
    form.append('file', this.blob, 'photo.jpg');
    this.busy.set(true);
    this.http.post<UserSummary>(`${environment.apiBase}/users/me/photo`, form).subscribe({
      next: u => this.done(u, 'photo.saved'),
      error: e => { this.busy.set(false); this.error.set(errorMessage(e, this.i18n)); }
    });
  }

  remove(): void {
    this.busy.set(true);
    this.error.set(null);
    this.http.delete<UserSummary>(`${environment.apiBase}/users/me/photo`).subscribe({
      next: u => this.done(u, 'photo.removed'),
      error: e => { this.busy.set(false); this.error.set(errorMessage(e, this.i18n)); }
    });
  }

  cancel(): void {
    const p = this.preview();
    if (p) { URL.revokeObjectURL(p); }
    this.preview.set(null);
    this.blob = null;
  }

  private done(u: UserSummary, okKey: string): void {
    this.photos.forget(u.userCode);
    this.session.setUser(u);
    this.cancel();
    this.busy.set(false);
    this.confirmRemove.set(false);
    this.info.set(this.i18n.t(okKey));
  }
}
