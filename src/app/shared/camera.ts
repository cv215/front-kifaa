import { AfterViewInit, ChangeDetectionStrategy, Component, ElementRef, OnDestroy, computed, input, output, signal, viewChild } from '@angular/core';
import { TranslatePipe } from './pipes';
import { IconComponent } from './icon';

export type CameraFacing = 'user' | 'environment';
export type CameraGuide = 'none' | 'face' | 'card' | 'selfie' | 'doc';
type CamState = 'starting' | 'live' | 'shot' | 'error';

/** Sur téléphone (ou sans accès caméra web), l'appareil photo natif est plus fiable : autofocus, flash, pleine résolution. */
function preferNative(): boolean {
  if (typeof window === 'undefined') { return true; }
  const noWebcam = !window.isSecureContext || !navigator.mediaDevices?.getUserMedia;
  const touch = window.matchMedia?.('(pointer: coarse)').matches && !window.matchMedia?.('(any-pointer: fine)').matches;
  return noWebcam || !!touch;
}

/**
 * Fenêtre de prise de vue (caméra web) : aperçu en direct, cadre d'aide, capture, reprise.
 * Affichée dans un <dialog> natif : au-dessus de tout, Échap pour fermer, focus gardé dans la fenêtre.
 */
@Component({
  selector: 'kf-camera-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TranslatePipe, IconComponent],
  template: `
    <dialog #dlg class="cam" aria-labelledby="cam-title" (close)="closed.emit()">
      <header class="cam-head">
        <h2 id="cam-title"><kf-icon name="camera" [size]="18" />{{ 'camera.title' | t }}</h2>
        <button type="button" class="icon-btn" (click)="close()" [attr.aria-label]="'camera.close' | t"><kf-icon name="x" [size]="18" /></button>
      </header>

      <div class="stage-wrap">
      <div class="stage" [style.--r]="ratio()">
        <video #video playsinline muted autoplay [class.mirror]="mirror()" [class.gone]="state() === 'shot' || state() === 'error'"></video>
        @if (shotUrl(); as s) { <img class="still" [src]="s" [alt]="'camera.previewAlt' | t" /> }
        @if (state() === 'live' && guide() !== 'none') {
          <div class="guide" [attr.data-guide]="guide()" aria-hidden="true"><span class="g1"></span><span class="g2"></span></div>
        }
        @if (state() === 'starting') {
          <div class="overlay"><span class="spin" aria-hidden="true"></span><p>{{ 'camera.starting' | t }}</p></div>
        }
        @if (state() === 'error') {
          <div class="overlay err" role="alert">
            <kf-icon name="alert" [size]="28" />
            <p>{{ errorKey() | t }}</p>
            <div class="kf-row">
              <button type="button" class="btn btn-primary btn-sm" (click)="start()">{{ 'camera.retry' | t }}</button>
              <label class="btn btn-outline-primary btn-sm file">
                <kf-icon name="upload" [size]="15" />{{ 'camera.useFile' | t }}
                <input type="file" accept="image/*" (change)="onFile($event)" />
              </label>
            </div>
          </div>
        }
        @if (flash()) { <div class="flash" aria-hidden="true"></div> }
      </div>
      </div>

      @if (state() === 'live' && guide() !== 'none') { <p class="hint">{{ 'camera.hint.' + guide() | t }}</p> }
      @if (state() === 'shot') { <p class="hint">{{ 'camera.checkHint' | t }}</p> }

      @if (state() !== 'error') {
      <footer class="cam-foot" [class.two]="state() === 'shot'">
        @if (state() === 'shot') {
          <button type="button" class="btn btn-outline-primary" (click)="retake()"><kf-icon name="swap" [size]="16" />{{ 'camera.retake' | t }}</button>
          <button type="button" class="btn btn-primary" (click)="use()"><kf-icon name="tick" [size]="16" />{{ 'camera.use' | t }}</button>
        } @else {
          <span class="side">
            @if (canSwitch() && state() === 'live') {
              <button type="button" class="icon-btn" (click)="switchCam()" [attr.aria-label]="'camera.switch' | t" [attr.title]="'camera.switch' | t">
                <kf-icon name="swap" [size]="18" /></button>
            }
          </span>
          <button type="button" class="shutter" (click)="capture()" [disabled]="state() !== 'live'" [class.hidden]="state() === 'error'"
                  [attr.aria-label]="'camera.capture' | t" [attr.title]="'camera.capture' | t"><span></span></button>
          <span class="side"></span>
        }
      </footer>
      }
    </dialog>
  `,
  styles: [`
    .cam { width: min(720px, calc(100vw - 2rem)); max-height: calc(100dvh - 2rem); padding: 0; border: 0; border-radius: 20px;
      background: var(--surface); color: var(--ink-900); box-shadow: 0 30px 80px -20px rgba(0, 0, 0, .55); overflow: hidden; }
    .cam[open] { display: flex; flex-direction: column; }
    .cam::backdrop { background: rgba(33, 37, 41, .72); backdrop-filter: blur(3px); }
    .cam-head { display: flex; align-items: center; justify-content: space-between; padding: .8rem 1rem; border-bottom: 1px solid var(--line); }
    .cam-head h2 { margin: 0; font-size: 1rem; display: inline-flex; align-items: center; gap: .5rem; }
    .icon-btn { width: 40px; height: 40px; display: grid; place-items: center; border-radius: 12px; border: 1px solid var(--line);
      background: var(--surface); color: var(--ink-700); cursor: pointer; }
    .icon-btn:hover, .icon-btn:focus-visible { border-color: var(--brand); color: var(--brand); }
    .stage-wrap { background: #212529; display: flex; justify-content: center; }
    /* La zone d'aperçu prend exactement le format de la caméra : le cadre d'aide tombe juste sur l'image. */
    .stage { --r: 1.3333; position: relative; aspect-ratio: var(--r); width: min(100%, calc(60dvh * var(--r))); overflow: hidden; }
    video, .still { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: contain; display: block; }
    video.mirror { transform: scaleX(-1); }
    video.gone { visibility: hidden; }
    .guide { position: absolute; inset: 0; display: grid; place-items: center; pointer-events: none; }
    .guide span { position: absolute; border: 3px dashed rgba(255, 255, 255, .9); }
    .guide .g2 { display: none; }
    .guide[data-guide="face"] .g1 { width: 40%; aspect-ratio: 3 / 4; border-radius: 50%; box-shadow: 0 0 0 200vmax rgba(0, 0, 0, .38); }
    .guide[data-guide="card"] .g1 { width: 78%; aspect-ratio: 1.586; border-radius: 14px; box-shadow: 0 0 0 200vmax rgba(0, 0, 0, .38); }
    .guide[data-guide="doc"] .g1 { height: 90%; aspect-ratio: 1 / 1.414; border-radius: 8px; box-shadow: 0 0 0 200vmax rgba(0, 0, 0, .38); }
    .guide[data-guide="selfie"] .g1 { left: 16%; top: 12%; width: 28%; aspect-ratio: 3 / 4; border-radius: 50%; }
    .guide[data-guide="selfie"] .g2 { display: block; right: 12%; top: 40%; width: 36%; aspect-ratio: 1.586; border-radius: 10px; }
    .overlay { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: .7rem;
      padding: 1.5rem; text-align: center; color: #cff4fc; }
    .overlay p { margin: 0; max-width: 420px; line-height: 1.45; }
    .overlay.err kf-icon { color: #fd9843; }
    .overlay .kf-row { display: flex; flex-wrap: wrap; gap: .5rem; justify-content: center; }
    .overlay .file.btn-outline-primary, .overlay .file.btn-outline-primary:hover { background: rgba(255, 255, 255, .08); color: #fff; border: 1px solid rgba(255, 255, 255, .45); }
    .file { position: relative; overflow: hidden; cursor: pointer; }
    .file input { position: absolute; inset: 0; opacity: 0; cursor: pointer; }
    .spin { width: 34px; height: 34px; border-radius: 50%; border: 3px solid rgba(255, 255, 255, .25); border-top-color: #fff; animation: spin .8s linear infinite; }
    @keyframes spin { to { transform: rotate(360deg); } }
    .flash { position: absolute; inset: 0; background: #fff; animation: flash .35s ease-out forwards; pointer-events: none; }
    @keyframes flash { from { opacity: .85; } to { opacity: 0; } }
    .hint { margin: 0; padding: .6rem 1rem 0; font-size: .86rem; color: var(--ink-600); text-align: center; }
    .cam-foot { display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; gap: .75rem; padding: .9rem 1rem 1rem; }
    .cam-foot .side:first-child { justify-self: start; }
    .cam-foot.two { display: flex; justify-content: center; flex-wrap: wrap; }
    .shutter { width: 68px; height: 68px; border-radius: 50%; border: 4px solid var(--brand); background: var(--surface); padding: 5px; cursor: pointer;
      display: grid; place-items: center; transition: transform .12s; }
    .shutter span { width: 100%; height: 100%; border-radius: 50%; background: var(--brand); }
    .shutter:hover:not(:disabled) { transform: scale(1.05); }
    .shutter:active:not(:disabled) { transform: scale(.94); }
    .shutter:disabled { opacity: .45; cursor: default; }
    .shutter.hidden { visibility: hidden; }
    .shutter:focus-visible { outline: 3px solid color-mix(in srgb, var(--brand) 45%, transparent); outline-offset: 3px; }
    @media (max-width: 600px) {
      .cam { width: 100vw; max-width: 100vw; height: 100dvh; max-height: 100dvh; border-radius: 0; margin: 0; }
      .stage-wrap { flex: 1 1 auto; align-items: center; }
      .stage { width: min(100%, calc((100dvh - 230px) * var(--r))); }
    }
    @media (prefers-reduced-motion: reduce) { .flash, .spin { animation-duration: 1ms; } }
  `]
})
export class CameraDialogComponent implements AfterViewInit, OnDestroy {
  readonly facing = input<CameraFacing>('user');
  readonly guide = input<CameraGuide>('none');
  readonly captured = output<File>();
  readonly closed = output<void>();

  private readonly dlg = viewChild.required<ElementRef<HTMLDialogElement>>('dlg');
  private readonly video = viewChild.required<ElementRef<HTMLVideoElement>>('video');

  readonly state = signal<CamState>('starting');
  readonly errorKey = signal('camera.failed');
  readonly shotUrl = signal<string | null>(null);
  readonly flash = signal(false);
  readonly canSwitch = signal(false);
  readonly ratio = signal(4 / 3);
  private readonly current = signal<CameraFacing>('user');
  readonly mirror = computed(() => this.current() === 'user');

  private stream: MediaStream | null = null;
  private shot: Blob | null = null;
  private destroyed = false;
  private attempt = 0;

  ngAfterViewInit(): void {
    this.current.set(this.facing());
    this.dlg().nativeElement.showModal();
    void this.start();
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    this.stop();
    this.clearShot();
  }

  async start(): Promise<void> {
    const run = ++this.attempt;
    this.stop();
    this.clearShot();
    this.state.set('starting');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: { ideal: this.current() }, width: { ideal: 1920 }, height: { ideal: 1080 } }
      });
      if (this.destroyed || run !== this.attempt) { stream.getTracks().forEach(t => t.stop()); return; }
      this.stream = stream;
      const v = this.video().nativeElement;
      v.srcObject = stream;
      await new Promise<void>(resolve => {
        if (v.readyState >= 1 && v.videoWidth) { resolve(); return; }
        v.addEventListener('loadedmetadata', () => resolve(), { once: true });
      });
      await v.play().catch(() => undefined);
      if (this.destroyed || run !== this.attempt) { return; }
      if (v.videoWidth && v.videoHeight) { this.ratio.set(v.videoWidth / v.videoHeight); }
      this.state.set('live');
      const devices = await navigator.mediaDevices.enumerateDevices().catch(() => [] as MediaDeviceInfo[]);
      this.canSwitch.set(devices.filter(d => d.kind === 'videoinput').length > 1);
    } catch (e) {
      if (this.destroyed || run !== this.attempt) { return; }
      const name = (e as DOMException)?.name;
      this.errorKey.set(
        name === 'NotAllowedError' || name === 'SecurityError' ? 'camera.denied'
          : name === 'NotFoundError' || name === 'OverconstrainedError' ? 'camera.noCamera'
          : name === 'NotReadableError' || name === 'AbortError' ? 'camera.busy'
          : 'camera.failed');
      this.state.set('error');
    }
  }

  async capture(): Promise<void> {
    const v = this.video().nativeElement;
    if (this.state() !== 'live' || !v.videoWidth) { return; }
    const canvas = document.createElement('canvas');
    canvas.width = v.videoWidth;
    canvas.height = v.videoHeight;
    // Image enregistrée non inversée : le texte d'une pièce d'identité reste lisible.
    canvas.getContext('2d')!.drawImage(v, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>(r => canvas.toBlob(r, 'image/jpeg', 0.92));
    if (!blob || this.destroyed) { return; }
    this.flash.set(true);
    setTimeout(() => this.flash.set(false), 380);
    v.pause();
    this.shot = blob;
    this.shotUrl.set(URL.createObjectURL(blob));
    this.state.set('shot');
  }

  retake(): void {
    this.clearShot();
    if (this.stream?.active) {
      this.state.set('live');
      void this.video().nativeElement.play().catch(() => undefined);
    } else {
      void this.start();
    }
  }

  use(): void {
    if (!this.shot) { return; }
    this.captured.emit(new File([this.shot], `photo-${Date.now()}.jpg`, { type: 'image/jpeg' }));
    this.close();
  }

  switchCam(): void {
    this.current.set(this.current() === 'user' ? 'environment' : 'user');
    void this.start();
  }

  onFile(ev: Event): void {
    const el = ev.target as HTMLInputElement;
    const f = el.files?.[0];
    el.value = '';
    if (f) { this.captured.emit(f); this.close(); }
  }

  close(): void {
    this.stop();
    const d = this.dlg().nativeElement;
    if (d.open) { d.close(); } else { this.closed.emit(); }
  }

  private stop(): void {
    this.stream?.getTracks().forEach(t => t.stop());
    this.stream = null;
  }

  private clearShot(): void {
    const u = this.shotUrl();
    if (u) { URL.revokeObjectURL(u); }
    this.shotUrl.set(null);
    this.shot = null;
  }
}

/**
 * Bouton « Prendre une photo » : ouvre la caméra web sur ordinateur, l'appareil photo natif sur téléphone.
 * Émet la photo prise sous forme de fichier.
 */
@Component({
  selector: 'kf-camera-button',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TranslatePipe, IconComponent, CameraDialogComponent],
  template: `
    @if (native) {
      <label [class]="cls()" [class.is-disabled]="disabled()" [attr.title]="variant() === 'icon' ? (label() | t) : null">
        <kf-icon name="camera" [size]="variant() === 'icon' ? 18 : 15" />
        @if (variant() !== 'icon') { <span>{{ label() | t }}</span> }
        <input type="file" accept="image/*" [attr.capture]="facing()" (change)="onNative($event)" [disabled]="disabled()"
               [attr.aria-label]="label() | t" />
      </label>
    } @else {
      <button type="button" [class]="cls()" (click)="open.set(true)" [disabled]="disabled()"
              [attr.aria-label]="label() | t" [attr.title]="variant() === 'icon' ? (label() | t) : null">
        <kf-icon name="camera" [size]="variant() === 'icon' ? 18 : 15" />
        @if (variant() !== 'icon') { <span>{{ label() | t }}</span> }
      </button>
    }
    @if (open()) {
      <kf-camera-dialog [facing]="facing()" [guide]="guide()" (captured)="photo.emit($event)" (closed)="open.set(false)" />
    }
  `,
  styles: [`
    :host { display: inline-flex; }
    .cam-trigger { position: relative; overflow: hidden; cursor: pointer; }
    .cam-trigger input { position: absolute; inset: 0; opacity: 0; cursor: pointer; }
    .cam-trigger.is-disabled { opacity: .55; pointer-events: none; }
    label.cam-trigger:focus-within { outline: 2px solid var(--brand); outline-offset: 2px; }
    .v-icon { width: 44px; height: 44px; flex: none; display: grid; place-items: center; border-radius: 12px; padding: 0;
      border: 1px solid var(--line); background: var(--surface); color: var(--ink-700); }
    .v-icon:hover, .v-icon:focus-visible, .v-icon:focus-within { border-color: var(--brand); color: var(--brand); }
  `]
})
export class CameraButtonComponent {
  readonly facing = input<CameraFacing>('user');
  readonly guide = input<CameraGuide>('none');
  readonly label = input('camera.take');
  readonly variant = input<'primary' | 'ghost' | 'icon'>('ghost');
  readonly disabled = input(false);
  readonly photo = output<File>();

  readonly native = preferNative();
  readonly open = signal(false);
  readonly cls = computed(() => 'cam-trigger ' + (this.variant() === 'icon' ? 'v-icon' : `btn btn-${this.variant()} btn-sm`));

  onNative(ev: Event): void {
    const el = ev.target as HTMLInputElement;
    const f = el.files?.[0];
    el.value = '';
    if (f) { this.photo.emit(f); }
  }
}
