import { Component, DestroyRef, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environments/environment';
import { ProofView, TxDetail } from '../../core/models';
import { DateTimePipe, TranslatePipe } from '../../shared/pipes';
import { IconComponent } from '../../shared/icon';

/**
 * Galerie des photos de preuve de livraison : vignette, agrandissement et téléchargement.
 * Les fichiers exigent le jeton : chargés en blob puis affichés via une URL locale (jamais d'URL publique).
 * Sans [proofs], la galerie charge elle-même la transaction (vue du personnel autorisé, consultation journalisée).
 */
@Component({
  selector: 'kf-delivery-proofs',
  imports: [TranslatePipe, DateTimePipe, IconComponent],
  template: `
    @if (list().length) {
      <ul class="proofs">
        @for (p of list(); track p.id) {
          <li class="proof">
            <button type="button" class="thumb" (click)="open(p)" [attr.aria-label]="('proof.view' | t) + ' — ' + ('proof.kind.' + p.kind | t)">
              @if (blobs()[p.id]; as src) { <img [src]="src" alt="" loading="lazy" /> }
              @else { <span class="ph"><kf-icon name="image" [size]="22" /></span> }
              <span class="tag" [attr.data-kind]="p.kind">{{ 'proof.kind.' + p.kind | t }}</span>
            </button>
            <div class="meta">
              @if (p.note) { <p class="note">« {{ p.note }} »</p> }
              <small>{{ p.createdAt | dt }} · <span class="mono">{{ p.uploadedBy }}</span></small>
              <div class="btns">
                <button type="button" class="btn btn-outline-primary btn-sm" (click)="open(p)"><kf-icon name="eye" [size]="15" />{{ 'proof.view' | t }}</button>
                <button type="button" class="btn btn-outline-primary btn-sm" (click)="download(p)" [disabled]="downloading() === p.id">
                  <kf-icon name="download" [size]="15" />{{ 'proof.download' | t }}</button>
              </div>
            </div>
          </li>
        }
      </ul>
    } @else if (loadedOnce()) {
      <p class="empty"><kf-icon name="image" [size]="18" />{{ 'proof.none' | t }}</p>
    }

    @if (viewing(); as v) {
      <div class="viewer" role="dialog" aria-modal="true" [attr.aria-label]="'proof.kind.' + v.kind | t" (click)="close()" (keydown.escape)="close()" tabindex="-1">
        <figure (click)="$event.stopPropagation()">
          @if (blobs()[v.id]; as src) { <img [src]="src" [alt]="'proof.kind.' + v.kind | t" /> } @else { <span class="ph big"><kf-icon name="image" [size]="32" /></span> }
          <figcaption>
            <span><strong>{{ 'proof.kind.' + v.kind | t }}</strong> · {{ v.createdAt | dt }}@if (v.note) { <br><em>« {{ v.note }} »</em> }</span>
            <span class="vbtns">
              <button type="button" class="btn btn-primary btn-sm" (click)="download(v)"><kf-icon name="download" [size]="15" />{{ 'proof.download' | t }}</button>
              <button type="button" class="btn btn-outline-primary btn-sm" (click)="close()"><kf-icon name="x" [size]="15" />{{ 'common.close' | t }}</button>
            </span>
          </figcaption>
        </figure>
      </div>
    }
  `,
  styles: `
    :host { display: block; }
    .proofs { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(230px, 1fr)); gap: .8rem; }
    .proof { border: 1px solid var(--line); border-radius: 14px; overflow: hidden; background: var(--surface); display: flex; flex-direction: column; }
    .thumb { position: relative; display: block; width: 100%; aspect-ratio: 4 / 3; padding: 0; border: 0; background: var(--bg); cursor: zoom-in; }
    .thumb img { width: 100%; height: 100%; object-fit: cover; display: block; }
    .thumb:focus-visible { outline: 3px solid var(--brand); outline-offset: -3px; }
    .ph { position: absolute; inset: 0; display: grid; place-items: center; color: var(--ink-400); }
    .ph.big { position: static; width: min(80vw, 420px); height: 280px; }
    .tag { position: absolute; left: .5rem; top: .5rem; padding: .22rem .55rem; border-radius: 999px; font-size: .7rem; font-weight: 700;
      background: rgba(255,255,255,.95); color: #212529; box-shadow: 0 1px 4px rgba(0,0,0,.12); }
    .tag[data-kind="ARRIVAL"] { background: #e2e8f3; color: #102a56; }
    .tag[data-kind="WITH_CLIENT"] { background: #e2e8f3; color: #146c43; }
    .meta { padding: .6rem .7rem .7rem; display: flex; flex-direction: column; gap: .35rem; flex: 1; }
    .note { margin: 0; font-size: .85rem; color: var(--ink-700, var(--ink-900)); overflow-wrap: anywhere; }
    .meta small { color: var(--ink-500); font-size: .74rem; }
    .btns { display: flex; gap: .4rem; flex-wrap: wrap; margin-top: auto; }
    .btns .btn, .vbtns .btn { display: inline-flex; align-items: center; gap: .35rem; }
    .empty { display: flex; align-items: center; gap: .5rem; color: var(--ink-500); margin: 0; font-size: .9rem; }
    .viewer { position: fixed; inset: 0; z-index: 1000; background: rgba(33, 37, 41, .82); display: grid; place-items: center; padding: 1rem; }
    .viewer figure { margin: 0; max-width: min(96vw, 1100px); background: var(--surface); border-radius: 16px; overflow: hidden; display: flex; flex-direction: column; }
    .viewer img { display: block; max-width: 100%; max-height: 76vh; object-fit: contain; background: #212529; }
    .viewer figcaption { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .6rem; padding: .7rem .9rem; font-size: .88rem; }
    .vbtns { display: flex; gap: .4rem; }
  `
})
export class DeliveryProofsComponent {
  readonly txId = input.required<number>();
  /** Preuves déjà connues (page transaction). Absent : la galerie charge la transaction elle-même. */
  readonly proofs = input<ProofView[] | null>(null);

  private http = inject(HttpClient);
  private readonly fetched = signal<ProofView[] | null>(null);
  readonly list = computed(() => this.proofs() ?? this.fetched() ?? []);
  readonly loadedOnce = computed(() => this.proofs() !== null || this.fetched() !== null);
  readonly blobs = signal<Record<number, string>>({});
  readonly viewing = signal<ProofView | null>(null);
  readonly downloading = signal<number | null>(null);
  private requested = new Set<number>();

  constructor() {
    effect(() => {
      const id = this.txId();
      if (this.proofs() === null) {
        untracked(() => this.http.get<TxDetail>(`${environment.apiBase}/transactions/${id}`).subscribe({
          next: d => this.fetched.set(d.proofs ?? []), error: () => this.fetched.set([])
        }));
      }
    });
    effect(() => {
      for (const p of this.list()) {
        if (!this.requested.has(p.id)) { untracked(() => this.fetchBlob(p)); }
      }
    });
    inject(DestroyRef).onDestroy(() => Object.values(this.blobs()).forEach(u => URL.revokeObjectURL(u)));
  }

  open(p: ProofView): void {
    this.viewing.set(p);
    setTimeout(() => (document.querySelector('.viewer') as HTMLElement | null)?.focus());
  }

  close(): void { this.viewing.set(null); }

  download(p: ProofView): void {
    this.downloading.set(p.id);
    this.http.get(this.url(p) + '?download=true', { responseType: 'blob', observe: 'response' }).subscribe({
      next: r => {
        const name = /filename="?([^";]+)"?/.exec(r.headers.get('Content-Disposition') ?? '')?.[1] ?? `preuve-${p.id}.jpg`;
        const u = URL.createObjectURL(r.body!);
        const a = document.createElement('a');
        a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(u), 4000);
        this.downloading.set(null);
      },
      error: () => this.downloading.set(null)
    });
  }

  private fetchBlob(p: ProofView): void {
    this.requested.add(p.id);
    this.http.get(this.url(p), { responseType: 'blob' }).subscribe({
      next: b => this.blobs.set({ ...this.blobs(), [p.id]: URL.createObjectURL(b) }),
      error: () => this.requested.delete(p.id)
    });
  }

  private url(p: ProofView): string {
    return `${environment.apiBase}/transactions/${this.txId()}/proofs/${p.id}`;
  }
}
