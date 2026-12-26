import { Component, computed, inject, input, output, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { environment } from '../../../environments/environment';
import { I18nService } from '../../core/i18n.service';
import { errorMessage } from '../../core/api';
import { ProofKind, TxDetail } from '../../core/models';
import { TranslatePipe } from '../../shared/pipes';
import { IconComponent } from '../../shared/icon';
import { DeliveryProofsComponent } from './delivery-proofs';
import { DeliveryArrivalComponent } from './delivery-arrival';

/** Au-delà, la photo est réduite sur l'appareil (bord max 2560 px) : reste lisible et s'envoie vite. */
const MAX_DIRECT_BYTES = 4 * 1024 * 1024;
const MAX_EDGE = 2560;

interface Step { key: string; done: boolean; current: boolean; }

/**
 * Livraison selon le mode choisi :
 *  - Expédition / Importation : le fournisseur dépose le reçu d'expédition et la photo du colis, puis confirme
 *    l'expédition ; en importation, il publie ensuite l'avis « colis arrivé » avec une photo lisible du colis ;
 *  - Livraison par le fournisseur / remise en main propre : photo du colis avec le client sur la photo ;
 *  - à défaut de photo : le fournisseur demande au client de confirmer la réception dans son compte.
 * Les photos sont visibles et téléchargeables par le client, le fournisseur et le personnel autorisé.
 */
@Component({
  selector: 'kf-delivery-panel',
  imports: [FormsModule, TranslatePipe, IconComponent, DeliveryProofsComponent, DeliveryArrivalComponent],
  template: `
    @let d = tx();
    <section class="card card-body delivery">
      <header class="dh">
        <span class="mode-ico" [attr.data-mode]="mode()"><kf-icon [name]="modeIcon()" [size]="22" /></span>
        <div class="dh-t">
          <h2>{{ 'proof.title' | t }}</h2>
          <small>{{ 'tx.delivery.' + mode() | t }} — {{ 'proof.modeHint.' + mode() | t }}</small>
        </div>
      </header>

      <ol class="dsteps" [attr.aria-label]="'proof.progress' | t">
        @for (s of steps(); track s.key; let i = $index) {
          <li [class.done]="s.done" [class.current]="s.current">
            <span class="dot">@if (s.done) { <kf-icon name="tick" [size]="14" /> } @else { {{ i + 1 }} }</span>
            <span class="lbl">{{ 'proof.step.' + s.key | t }}</span>
          </li>
        }
      </ol>

      @if (error()) { <div class="alert alert-danger" role="alert">{{ error() }}</div> }

      <!-- ===== Fournisseur ===== -->
      @if (isSupplier()) {
        @if (shippingMode() && status() === 'FUNDED') {
          <p class="lead">{{ 'proof.sup.shipLead' | t }}</p>
          <div class="slots">
            @for (k of shipKinds; track k) {
              <label class="slot" [class.ok]="has(k)" [class.busy]="uploading() === k">
                <input type="file" accept="image/jpeg,image/png,image/webp" (change)="pick($event, k)" [disabled]="!!uploading()" />
                <span class="s-ico"><kf-icon [name]="has(k) ? 'tick' : (k === 'PARCEL' ? 'box' : 'receipt')" [size]="20" /></span>
                <span class="s-txt"><strong>{{ 'proof.kind.' + k | t }}</strong>
                  <small>{{ uploading() === k ? ('proof.sending' | t) : (has(k) ? ('proof.addAnother' | t) : ('proof.kindHint.' + k | t)) }}</small></span>
                <span class="s-cta"><kf-icon name="camera" [size]="16" />{{ has(k) ? ('proof.add' | t) : ('proof.choose' | t) }}</span>
              </label>
            }
          </div>
          <div class="field"><label for="trk">{{ 'proof.sup.tracking' | t }}</label>
            <input id="trk" [(ngModel)]="note" maxlength="500" [placeholder]="'proof.sup.trackingPh' | t"></div>
          <div class="d-flex flex-wrap align-items-center gap-2">
            <button class="btn btn-primary" (click)="post('ship', { note: note || null })" [disabled]="busy() || !shipReady()">
              <kf-icon name="truck" [size]="16" />{{ 'tx.ship' | t }}</button>
            @if (!shipReady()) { <span class="small muted">{{ 'proof.sup.needBoth' | t }}</span> }
          </div>
        }

        @if (mode() === 'IMPORT' && status() === 'SHIPPED') {
          @if (!has('ARRIVAL')) {
            <div class="box">
              <h3><kf-icon name="plane" [size]="18" />{{ 'proof.sup.arrivalTitle' | t }}</h3>
              <p class="small muted">{{ 'proof.sup.arrivalLead' | t }}</p>
              <div class="field"><label for="arr">{{ 'proof.sup.arrivalMsg' | t }}</label>
                <textarea id="arr" rows="2" maxlength="500" [(ngModel)]="arrivalNote" [placeholder]="'proof.sup.arrivalPh' | t"></textarea></div>
              <div class="pick-row">
                <label class="btn btn-outline-primary pick"><input type="file" accept="image/jpeg,image/png,image/webp" (change)="stage($event, 'ARRIVAL')" />
                  <kf-icon name="camera" [size]="16" />{{ staged()?.kind === 'ARRIVAL' ? ('proof.changePhoto' | t) : ('proof.sup.arrivalPhoto' | t) }}</label>
                @if (staged()?.kind === 'ARRIVAL') { <img class="preview" [src]="staged()!.url" alt="" /> }
              </div>
              <button class="btn btn-primary" (click)="sendStaged(arrivalNote)" [disabled]="busy() || staged()?.kind !== 'ARRIVAL' || !arrivalNote.trim()">
                <kf-icon name="send" [size]="16" />{{ 'proof.sup.arrivalSend' | t }}</button>
            </div>
          } @else {
            <div class="alert alert-success">{{ 'proof.sup.arrivalDone' | t }}</div>
          }
        }

        @if (handMode() && (status() === 'FUNDED' || status() === 'SHIPPED')) {
          <div class="box">
            <h3><kf-icon name="handshake" [size]="18" />{{ 'proof.sup.withClientTitle' | t }}</h3>
            <p class="small muted">{{ 'proof.sup.withClientLead' | t }}</p>
            <div class="pick-row">
              <label class="btn btn-outline-primary pick"><input type="file" accept="image/jpeg,image/png,image/webp" (change)="stage($event, 'WITH_CLIENT')" />
                <kf-icon name="camera" [size]="16" />{{ staged()?.kind === 'WITH_CLIENT' ? ('proof.changePhoto' | t) : ('proof.sup.withClientPhoto' | t) }}</label>
              @if (staged()?.kind === 'WITH_CLIENT') { <img class="preview" [src]="staged()!.url" alt="" /> }
            </div>
            @if (staged()?.kind === 'WITH_CLIENT') {
              <div class="alert alert-warning">{{ 'proof.sup.withClientWarn' | t }}</div>
              <button class="btn btn-primary" (click)="sendStaged(null)" [disabled]="busy()"><kf-icon name="check" [size]="16" />{{ 'proof.sup.withClientSend' | t }}</button>
            }
          </div>
        }

        @if (status() === 'SHIPPED') {
          <div class="box alt">
            <h3><kf-icon name="bell" [size]="18" />{{ 'proof.sup.askTitle' | t }}</h3>
            <p class="small muted">{{ (handMode() ? 'proof.sup.askLeadHand' : 'proof.sup.askLead') | t }}</p>
            <button class="btn btn-outline-primary" (click)="post('request-receipt', {})" [disabled]="busy()"><kf-icon name="send" [size]="16" />{{ 'proof.sup.askBtn' | t }}</button>
            @if (lastAsk()) { <span class="small muted"> {{ 'proof.sup.asked' | t }}</span> }
          </div>
        }
      }

      <!-- ===== Client ===== -->
      @if (isClient() && ['FUNDED', 'SHIPPED'].includes(status())) {
        <div class="alert alert-info cl">
          <kf-icon name="shield" [size]="18" />
          <span>{{ ('proof.client.' + (status() === 'FUNDED' ? 'waiting' : 'shipped') + '.' + mode()) | t }}
            @if (lastAsk() && status() === 'SHIPPED') { <br><strong>{{ 'proof.client.asked' | t }}</strong> }</span>
        </div>
      }

      <kf-delivery-arrival [txId]="d.summary.id" [status]="status()" [isSupplier]="isSupplier()" />

      <h3 class="gal-t"><kf-icon name="image" [size]="18" />{{ 'proof.gallery' | t }} <span class="count">{{ d.proofs.length }}</span></h3>
      <kf-delivery-proofs [txId]="d.summary.id" [proofs]="d.proofs" />
      @if (d.proofs.length) { <p class="hint">{{ 'proof.galleryHint' | t }}</p> }
    </section>
  `,
  styles: `
    .delivery { display: flex; flex-direction: column; gap: 1rem; }
    .dh { display: flex; align-items: center; gap: .8rem; }
    .dh h2 { margin: 0; }
    .dh small { color: var(--ink-500); }
    .mode-ico { width: 44px; height: 44px; border-radius: 12px; display: grid; place-items: center; flex: none;
      background: var(--brand-50, #e2e8f3); color: var(--brand); }
    .mode-ico[data-mode="IMPORT"], .mode-ico[data-mode="SHIPPING"] { background: var(--blue-50); color: var(--blue-700); }
    .dsteps { list-style: none; margin: 0; padding: 0; display: flex; gap: .4rem; flex-wrap: wrap; counter-reset: s; }
    .dsteps li { flex: 1 1 140px; display: flex; align-items: center; gap: .5rem; padding: .55rem .7rem; border-radius: 12px;
      border: 1px solid var(--line); background: var(--bg); font-size: .84rem; color: var(--ink-500); min-width: 0; }
    .dsteps li.done { color: var(--ink-900); border-color: color-mix(in srgb, var(--brand) 35%, var(--line)); }
    .dsteps li.current { color: var(--ink-900); border-color: var(--brand); box-shadow: 0 0 0 2px color-mix(in srgb, var(--brand) 18%, transparent); background: var(--surface); }
    .dot { width: 24px; height: 24px; border-radius: 50%; display: grid; place-items: center; flex: none; font-weight: 700; font-size: .78rem;
      background: var(--surface); border: 1px solid var(--line); }
    .done .dot { background: var(--brand); border-color: var(--brand); color: #fff; }
    .current .dot { border-color: var(--brand); color: var(--brand); }
    .lbl { overflow: hidden; text-overflow: ellipsis; }
    .lead { margin: 0; }
    .slots { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: .7rem; }
    .slot { position: relative; display: flex; align-items: center; gap: .7rem; padding: .85rem; border: 1.5px dashed var(--line);
      border-radius: 14px; cursor: pointer; background: var(--surface); transition: border-color .15s, background .15s; }
    .slot:hover, .slot:focus-within { border-color: var(--brand); }
    .slot.ok { border-style: solid; border-color: color-mix(in srgb, var(--brand) 45%, var(--line)); background: var(--brand-50, #e2e8f3); }
    .slot.busy { opacity: .7; cursor: progress; }
    .slot input, .pick input { position: absolute; width: 1px; height: 1px; opacity: 0; pointer-events: none; }
    .s-ico { width: 38px; height: 38px; border-radius: 10px; display: grid; place-items: center; flex: none; background: var(--bg); color: var(--ink-600); }
    .slot.ok .s-ico { background: var(--brand); color: #fff; }
    .s-txt { display: flex; flex-direction: column; flex: 1; min-width: 0; }
    .s-txt small { color: var(--ink-500); font-size: .78rem; }
    .s-cta { display: inline-flex; align-items: center; gap: .3rem; font-size: .8rem; font-weight: 600; color: var(--brand); white-space: nowrap; }
    .box { border: 1px solid var(--line); border-radius: 14px; padding: .9rem 1rem; display: flex; flex-direction: column; gap: .6rem; align-items: flex-start; }
    .box.alt { background: var(--bg); }
    .box h3, .gal-t { display: flex; align-items: center; gap: .45rem; margin: 0; font-size: 1rem; }
    .box p { margin: 0; }
    .box .field { width: 100%; margin: 0; }
    .pick-row { display: flex; align-items: center; gap: .8rem; flex-wrap: wrap; }
    .pick { position: relative; display: inline-flex; align-items: center; gap: .4rem; cursor: pointer; }
    .pick:focus-within { outline: 3px solid color-mix(in srgb, var(--brand) 40%, transparent); }
    .preview { width: 120px; height: 90px; object-fit: cover; border-radius: 10px; border: 1px solid var(--line); }
    .btn { display: inline-flex; align-items: center; gap: .4rem; max-width: 100%; white-space: normal; text-align: left; }
    .cl { display: flex; gap: .6rem; align-items: flex-start; margin: 0; }
    .count { font-size: .75rem; font-weight: 700; padding: .1rem .5rem; border-radius: 999px; background: var(--bg); border: 1px solid var(--line); color: var(--ink-600); }
    .hint { margin: 0; }
    @media (max-width: 520px) { .dsteps li { flex-basis: 100%; } .slot { flex-wrap: wrap; } .s-cta { width: 100%; justify-content: flex-end; } }
  `
})
export class DeliveryPanelComponent {
  readonly tx = input.required<TxDetail>();
  readonly changed = output<TxDetail>();
  readonly done = output<string>();

  private http = inject(HttpClient);
  private i18n = inject(I18nService);
  readonly shipKinds: ProofKind[] = ['SHIPPING_RECEIPT', 'PARCEL'];
  readonly busy = signal(false);
  readonly uploading = signal<ProofKind | null>(null);
  readonly error = signal<string | null>(null);
  readonly staged = signal<{ kind: ProofKind; blob: Blob; name: string; url: string } | null>(null);
  note = '';
  arrivalNote = '';

  readonly mode = computed(() => this.tx().currentTerms.deliveryMode);
  readonly status = computed(() => this.tx().summary.status);
  readonly isSupplier = computed(() => this.tx().summary.myRole === 'SUPPLIER');
  readonly isClient = computed(() => this.tx().summary.myRole === 'CLIENT');
  readonly shippingMode = computed(() => this.mode() === 'SHIPPING' || this.mode() === 'IMPORT');
  readonly handMode = computed(() => this.mode() === 'SUPPLIER_DELIVERY' || this.mode() === 'HAND_DELIVERY');
  readonly modeIcon = computed(() => ({ SHIPPING: 'truck', IMPORT: 'plane', HAND_DELIVERY: 'handshake' } as Record<string, string>)[this.mode()] ?? 'box');
  readonly shipReady = computed(() => this.has('SHIPPING_RECEIPT') && this.has('PARCEL'));
  readonly lastAsk = computed(() => this.tx().timeline.some(e => e.kind === 'DELIVERY' && e.label === 'RECEIPT_REQUESTED'));

  /** Étapes affichées : déduites du statut et des preuves déjà déposées, jamais saisies à la main. */
  readonly steps = computed<Step[]>(() => {
    const st = this.status();
    const received = ['RECEIVED', 'COMPLETED'].includes(st);
    const shipped = st === 'SHIPPED' || received;
    let keys: [string, boolean][];
    if (this.shippingMode()) {
      keys = [['proofs', this.shipReady() || shipped], ['shipped', shipped]];
      if (this.mode() === 'IMPORT') { keys.push(['arrived', this.has('ARRIVAL') || received]); }
      keys.push(['received', received]);
    } else {
      keys = [['funded', !['PENDING_ACCEPTANCE', 'AWAITING_PAYMENT', 'CANCELLED', 'REFUSED'].includes(st)],
        ['handover', received], ['received', received]];
    }
    const firstOpen = keys.findIndex(k => !k[1]);
    return keys.map(([key, done], i) => ({ key, done, current: i === firstOpen && !['DISPUTED', 'REFUNDED', 'CANCELLED', 'REFUSED'].includes(st) }));
  });

  has(kind: ProofKind): boolean {
    return this.tx().proofs.some(p => p.kind === kind);
  }

  /** Reçu d'expédition / photo du colis : envoi immédiat (on peut en ajouter d'autres). */
  async pick(ev: Event, kind: ProofKind): Promise<void> {
    const file = this.takeFile(ev);
    if (!file) { return; }
    this.uploading.set(kind);
    const blob = await prepareImage(file);
    this.upload(kind, null, blob, file.name, () => this.uploading.set(null));
  }

  /** Arrivée / remise avec le client : aperçu puis confirmation explicite. */
  async stage(ev: Event, kind: ProofKind): Promise<void> {
    const file = this.takeFile(ev);
    if (!file) { return; }
    const blob = await prepareImage(file);
    const old = this.staged();
    if (old) { URL.revokeObjectURL(old.url); }
    this.staged.set({ kind, blob, name: file.name, url: URL.createObjectURL(blob) });
  }

  sendStaged(note: string | null): void {
    const s = this.staged();
    if (!s) { return; }
    this.upload(s.kind, note?.trim() || null, s.blob, s.name, ok => {
      if (ok) { URL.revokeObjectURL(s.url); this.staged.set(null); this.arrivalNote = ''; }
    });
  }

  post(action: string, body: object): void {
    this.busy.set(true);
    this.error.set(null);
    this.http.post<TxDetail>(`${environment.apiBase}/transactions/${this.tx().summary.id}/${action}`, body).subscribe({
      next: d => { this.busy.set(false); this.note = ''; this.changed.emit(d); this.done.emit(this.i18n.t(action === 'request-receipt' ? 'proof.sup.askedOk' : 'common.done')); },
      error: e => { this.busy.set(false); this.error.set(errorMessage(e, this.i18n)); }
    });
  }

  private upload(kind: ProofKind, note: string | null, blob: Blob, name: string, after: (ok: boolean) => void): void {
    const form = new FormData();
    form.append('kind', kind);
    if (note) { form.append('note', note); }
    form.append('file', blob, name || 'photo.jpg');
    this.busy.set(true);
    this.error.set(null);
    this.http.post<TxDetail>(`${environment.apiBase}/transactions/${this.tx().summary.id}/proofs`, form).subscribe({
      next: d => { this.busy.set(false); after(true); this.changed.emit(d); this.done.emit(this.i18n.t('proof.saved')); },
      error: e => { this.busy.set(false); after(false); this.error.set(errorMessage(e, this.i18n)); }
    });
  }

  private takeFile(ev: Event): File | null {
    const el = ev.target as HTMLInputElement;
    const f = el.files?.[0] ?? null;
    el.value = '';
    return f;
  }
}

/** Réduit une photo trop lourde (bord max 2560 px, JPEG qualité 0,9) ; sinon la renvoie telle quelle. */
async function prepareImage(file: File): Promise<Blob> {
  if (file.size <= MAX_DIRECT_BYTES) { return file; }
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, MAX_EDGE / Math.max(bmp.width, bmp.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bmp.width * scale);
    canvas.height = Math.round(bmp.height * scale);
    canvas.getContext('2d')!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    bmp.close();
    const out = await new Promise<Blob | null>(r => canvas.toBlob(r, 'image/jpeg', 0.9));
    return out ?? file;
  } catch {
    return file;
  }
}
