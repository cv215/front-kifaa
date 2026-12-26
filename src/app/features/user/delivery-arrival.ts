import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environments/environment';
import { I18nService } from '../../core/i18n.service';
import { errorMessage } from '../../core/api';
import { DateTimePipe, TranslatePipe } from '../../shared/pipes';

export interface ArrivalCheck { code: string; result: 'PASS' | 'WARN' | 'FAIL' | 'UNKNOWN'; detail: string; }
export interface ArrivalView {
  id: number; proofId: number; latitude: number; longitude: number; accuracyM: number; mocked: boolean | null;
  address: string | null; courierName: string | null; forCourier: boolean; takenAt: string; receivedAt: string;
  wakacmReference: string; status: 'CONFIRMED' | 'REVIEW' | 'SUSPECT'; verifiedAt: string | null; verifiedByStaff: boolean;
  checks: ArrivalCheck[];
}
interface Overview { available: boolean; arrivals: ArrivalView[]; }

/**
 * Arrivée au lieu de livraison, partagée depuis MyWakaCM : position GPS du moment + photo du lieu prise à l'instant.
 * Fournisseur : crée un lien à usage unique, pour lui-même ou pour son livreur.
 * Client / fournisseur : voient chaque arrivée, sa position sur la carte et le verdict d'authenticité.
 * Personnel : voit le détail des contrôles et peut revérifier auprès de MyWakaCM.
 */
@Component({
  selector: 'kf-delivery-arrival',
  imports: [TranslatePipe, DateTimePipe],
  template: `
    @if (canShare() || list().length) {
      <div class="arr card border-0">
        <div class="card-body">
          <div class="d-flex align-items-center gap-2 mb-1">
            <span class="ico"><i class="bi bi-geo-alt-fill"></i></span>
            <div>
              <h3 class="h6 fw-bold mb-0">{{ 'arrival.title' | t }}</h3>
              <small class="text-body-secondary">{{ 'arrival.sub' | t }}</small>
            </div>
          </div>

          @if (canShare()) {
            <p class="small text-body-secondary mt-2 mb-2">{{ 'arrival.lead' | t }}</p>
            <div class="d-flex flex-wrap gap-2">
              <button type="button" class="btn btn-primary" (click)="create(false)" [disabled]="busy()">
                <i class="bi bi-geo-alt"></i> {{ 'arrival.me' | t }}</button>
              <button type="button" class="btn btn-outline-primary" (click)="create(true)" [disabled]="busy()">
                <i class="bi bi-person-badge"></i> {{ 'arrival.courier' | t }}</button>
            </div>
            @if (link(); as l) {
              <div class="link mt-3">
                @if (l.forCourier) {
                  <p class="small mb-2"><i class="bi bi-info-circle"></i> {{ 'arrival.courierHint' | t }}</p>
                  <div class="input-group input-group-sm">
                    <input class="form-control mono" [value]="l.url" readonly aria-label="Lien MyWakaCM" />
                    <button class="btn btn-outline-primary" type="button" (click)="copy(l.url)">
                      <i class="bi" [class.bi-clipboard]="!copied()" [class.bi-check2]="copied()"></i> {{ (copied() ? 'arrival.copied' : 'arrival.copy') | t }}</button>
                  </div>
                  <a class="btn btn-success btn-sm mt-2" [href]="whatsapp(l.url)" target="_blank" rel="noopener">
                    <i class="bi bi-whatsapp"></i> {{ 'arrival.whatsapp' | t }}</a>
                } @else {
                  <p class="small mb-2"><i class="bi bi-info-circle"></i> {{ 'arrival.meHint' | t }}</p>
                  <a class="btn btn-primary btn-sm" [href]="l.url" target="_blank" rel="noopener">
                    <i class="bi bi-box-arrow-up-right"></i> {{ 'arrival.open' | t }}</a>
                }
                <small class="d-block text-body-secondary mt-2">{{ 'arrival.expires' | t }} {{ l.expiresAt | dt }} · {{ 'arrival.once' | t }}</small>
              </div>
            }
          }
          @if (error()) { <div class="alert alert-danger small py-2 mt-2 mb-0">{{ error() }}</div> }

          @for (a of list(); track a.id) {
            <div class="item mt-3" [attr.data-status]="a.status">
              <div class="d-flex flex-wrap align-items-start justify-content-between gap-2">
                <div>
                  <span class="badge rounded-pill st" [attr.data-status]="a.status">
                    <i class="bi" [class]="statusIcon(a.status)"></i> {{ 'arrival.status.' + a.status | t }}</span>
                  <div class="fw-semibold mt-1">{{ a.address || (a.latitude.toFixed(5) + ', ' + a.longitude.toFixed(5)) }}</div>
                  <small class="text-body-secondary">
                    {{ a.takenAt | dt }} · ± {{ round(a.accuracyM) }} m ·
                    {{ a.forCourier ? (('arrival.byCourier' | t) + (a.courierName ? ' (' + a.courierName + ')' : '')) : ('arrival.bySupplier' | t) }}
                    · <span class="mono">{{ a.wakacmReference }}</span>
                  </small>
                </div>
                <a class="btn btn-outline-primary btn-sm" [href]="mapUrl(a)" target="_blank" rel="noopener">
                  <i class="bi bi-map"></i> {{ 'arrival.map' | t }}</a>
              </div>
              <p class="small text-body-secondary mb-0 mt-1">{{ 'arrival.photoInGallery' | t }}</p>

              @if (staff()) {
                <ul class="list-unstyled checks mt-2 mb-2">
                  @for (c of a.checks; track c.code) {
                    <li [attr.data-r]="c.result">
                      <i class="bi" [class]="checkIcon(c.result)"></i>
                      <span><strong>{{ 'arrival.check.' + c.code | t }}</strong> — {{ c.detail }}</span>
                    </li>
                  }
                </ul>
                <div class="d-flex flex-wrap align-items-center gap-2">
                  <button type="button" class="btn btn-outline-primary btn-sm" (click)="verify(a)" [disabled]="verifying() === a.id">
                    @if (verifying() === a.id) { <span class="spinner-border spinner-border-sm"></span> } @else { <i class="bi bi-arrow-repeat"></i> }
                    {{ 'arrival.reverify' | t }}</button>
                  @if (a.verifiedAt) { <small class="text-body-secondary">{{ 'arrival.lastCheck' | t }} {{ a.verifiedAt | dt }}{{ a.verifiedByStaff ? (' · ' + ('arrival.byStaff' | t)) : '' }}</small> }
                </div>
              } @else if (a.status !== 'CONFIRMED') {
                <p class="small mb-0 mt-1">{{ 'arrival.reviewHint' | t }}</p>
              }
            </div>
          }
        </div>
      </div>
    }
  `,
  styles: `
    :host { display: block; margin: 1rem 0; }
    .arr { border-radius: 16px; background: var(--surface); box-shadow: 0 1px 2px rgba(11,31,66,.06), 0 8px 24px rgba(11,31,66,.08); border: 1px solid var(--line) !important; }
    .ico { width: 38px; height: 38px; border-radius: 12px; display: grid; place-items: center; background: var(--brand-50); color: var(--brand); font-size: 1.1rem; flex: none; }
    .link { border: 1px dashed var(--line); border-radius: 12px; padding: .75rem; background: var(--bg); }
    .mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: .78rem; }
    .item { border: 1px solid var(--line); border-left: 4px solid #c9a227; border-radius: 12px; padding: .75rem .85rem; }
    .item[data-status="CONFIRMED"] { border-left-color: #198754; }
    .item[data-status="SUSPECT"] { border-left-color: #dc3545; }
    .st { background: #fff3cd; color: #664d03; font-weight: 600; }
    .st[data-status="CONFIRMED"] { background: #d1e7dd; color: #0a3622; }
    .st[data-status="SUSPECT"] { background: #f8d7da; color: #58151c; }
    .checks li { display: flex; gap: .45rem; font-size: .82rem; padding: .2rem 0; }
    .checks i { flex: none; margin-top: .1rem; }
    .checks [data-r="PASS"] i { color: #198754; }
    .checks [data-r="WARN"] i { color: #c9a227; }
    .checks [data-r="FAIL"] i { color: #dc3545; }
    .checks [data-r="UNKNOWN"] i { color: var(--ink-400); }
    .btn { display: inline-flex; align-items: center; gap: .35rem; }
  `
})
export class DeliveryArrivalComponent {
  readonly txId = input.required<number>();
  /** Statut de la transaction : partage possible seulement en livraison (FUNDED / SHIPPED). */
  readonly status = input<string>('');
  readonly isSupplier = input(false);
  /** Vue du personnel : détail des contrôles et revérification. */
  readonly staff = input(false);

  private http = inject(HttpClient);
  private i18n = inject(I18nService);
  readonly list = signal<ArrivalView[]>([]);
  readonly available = signal(false);
  readonly busy = signal(false);
  readonly verifying = signal<number | null>(null);
  readonly error = signal<string | null>(null);
  readonly copied = signal(false);
  readonly link = signal<{ url: string; expiresAt: string; forCourier: boolean } | null>(null);
  readonly canShare = computed(() => this.available() && this.isSupplier() && !this.staff()
    && ['FUNDED', 'SHIPPED'].includes(this.status()));

  constructor() {
    effect(() => {
      const id = this.txId();
      this.status();
      untracked(() => this.load(id));
    });
  }

  private load(id: number): void {
    this.http.get<Overview>(`${environment.apiBase}/transactions/${id}/arrivals`).subscribe({
      next: o => { this.available.set(o.available); this.list.set(o.arrivals); },
      error: () => this.list.set([])
    });
  }

  create(forCourier: boolean): void {
    this.busy.set(true); this.error.set(null); this.copied.set(false);
    this.http.post<{ url: string; expiresAt: string }>(`${environment.apiBase}/transactions/${this.txId()}/arrival-requests`, { forCourier }).subscribe({
      next: r => {
        this.busy.set(false);
        this.link.set({ ...r, forCourier });
        if (!forCourier) { window.open(r.url, '_blank', 'noopener'); }
      },
      error: e => { this.busy.set(false); this.error.set(errorMessage(e, this.i18n)); }
    });
  }

  verify(a: ArrivalView): void {
    this.verifying.set(a.id); this.error.set(null);
    this.http.post<ArrivalView>(`${environment.apiBase}/admin/arrivals/${a.id}/verify`, {}).subscribe({
      next: v => { this.verifying.set(null); this.list.set(this.list().map(x => x.id === v.id ? v : x)); },
      error: e => { this.verifying.set(null); this.error.set(errorMessage(e, this.i18n)); }
    });
  }

  copy(url: string): void {
    navigator.clipboard?.writeText(url).then(() => { this.copied.set(true); setTimeout(() => this.copied.set(false), 1800); });
  }

  whatsapp(url: string): string {
    return 'https://wa.me/?text=' + encodeURIComponent(this.i18n.t('arrival.waText') + ' ' + url);
  }

  mapUrl(a: ArrivalView): string {
    return `https://www.openstreetmap.org/?mlat=${a.latitude}&mlon=${a.longitude}#map=18/${a.latitude}/${a.longitude}`;
  }

  round(n: number): number { return Math.round(n); }

  statusIcon(s: string): string {
    return s === 'CONFIRMED' ? 'bi-patch-check-fill' : s === 'SUSPECT' ? 'bi-exclamation-octagon-fill' : 'bi-hourglass-split';
  }

  checkIcon(r: string): string {
    return r === 'PASS' ? 'bi-check-circle-fill' : r === 'WARN' ? 'bi-exclamation-triangle-fill' : r === 'FAIL' ? 'bi-x-circle-fill' : 'bi-question-circle';
  }
}
