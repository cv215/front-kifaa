import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { I18nService } from '../../core/i18n.service';
import { TranslatePipe } from '../../shared/pipes';

export interface MonthPoint { label: string; inflow: number; outflow: number; }

/** Périodes du graphique : 7 et 30 jours (un point par jour), 3, 6 et 12 mois (un point par mois). */
export type ActivityPeriod = '7d' | '30d' | '3m' | '6m' | '12m';
export const PERIODS: ActivityPeriod[] = ['7d', '30d', '3m', '6m', '12m'];

const W = 1000;
const H = 300;

/**
 * Entrées / sorties mensuelles du solde disponible. Deux séries, un seul axe.
 * Identité jamais portée par la couleur seule : légende + trait plein / pointillé.
 * Survol : ligne verticale + info-bulle listant les deux séries ; clavier : flèches ; table de données disponible.
 */
@Component({
  selector: 'kf-activity-chart',
  imports: [TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="legend" aria-hidden="true">
      <span><i class="key in"></i>{{ 'shell.chart.in' | t }}</span>
      <span><i class="key out"></i>{{ 'shell.chart.out' | t }}</span>
    </div>

    <div class="chart" [class.dim]="loading()">
      <div class="y-axis" aria-hidden="true">
        @for (t of ticks(); track $index) { <span [style.bottom.%]="t.pct">{{ t.label }}</span> }
      </div>

      <div class="plot" tabindex="0" role="img" [attr.aria-label]="ariaSummary()"
           (pointermove)="onMove($event)" (pointerleave)="hover.set(null)" (blur)="hover.set(null)"
           (keydown)="onKey($event)">
        @for (t of ticks(); track $index) { <div class="grid-line" [style.bottom.%]="t.pct"></div> }

        <svg [attr.viewBox]="'0 0 ' + W + ' ' + H" preserveAspectRatio="none" aria-hidden="true">
          <defs>
            <linearGradient id="kfInFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" style="stop-color: var(--series-in); stop-opacity: .18" />
              <stop offset="1" style="stop-color: var(--series-in); stop-opacity: 0" />
            </linearGradient>
          </defs>
          <path [attr.d]="areaIn()" fill="url(#kfInFill)" />
          <path [attr.d]="lineOut()" fill="none" style="stroke: var(--series-out)" stroke-width="2" stroke-dasharray="7 6"
                vector-effect="non-scaling-stroke" stroke-linejoin="round" stroke-linecap="round" />
          <path [attr.d]="lineIn()" fill="none" style="stroke: var(--series-in)" stroke-width="2.5"
                vector-effect="non-scaling-stroke" stroke-linejoin="round" stroke-linecap="round" />
        </svg>

        @if (hover(); as h) {
          <div class="crosshair" [style.left.%]="h.x"></div>
          <span class="dot in" [style.left.%]="h.x" [style.bottom.%]="h.yIn"></span>
          <span class="dot out" [style.left.%]="h.x" [style.bottom.%]="h.yOut"></span>
          <div class="tip" [style.left.%]="h.x" [class.flip]="h.x > 70">
            <p class="tip-title">{{ h.p.label }}</p>
            <p><i class="tkey in"></i><strong>{{ fmt(h.p.inflow) }}</strong> <span>{{ 'shell.chart.in' | t }}</span></p>
            <p><i class="tkey out"></i><strong>{{ fmt(h.p.outflow) }}</strong> <span>{{ 'shell.chart.out' | t }}</span></p>
          </div>
        }
      </div>

      <div class="x-axis" aria-hidden="true">
        @for (p of points(); track $index) {
          @if (showLabel($index)) { <span [style.left.%]="xPct($index)">{{ p.label }}</span> }
        }
      </div>
    </div>

    <details class="data-table">
      <summary>{{ 'shell.chart.table' | t }}</summary>
      <table>
        <thead><tr><th>{{ 'shell.chart.period' | t }}</th><th>{{ 'shell.chart.in' | t }}</th><th>{{ 'shell.chart.out' | t }}</th></tr></thead>
        <tbody>
          @for (p of points(); track $index) { <tr><td>{{ p.label }}</td><td>{{ fmt(p.inflow) }}</td><td>{{ fmt(p.outflow) }}</td></tr> }
        </tbody>
      </table>
    </details>
  `,
  styles: `
    :host { display: block; }
    .legend { display: flex; justify-content: flex-end; gap: 1.2rem; font-size: .8rem; color: var(--ink-soft); margin-bottom: .6rem; }
    .legend span { display: inline-flex; align-items: center; gap: .45rem; }
    .key { display: inline-block; width: 18px; height: 0; border-top: 2.5px solid var(--series-in); }
    .key.out { border-top: 2px dashed var(--series-out); }
    .chart { display: grid; grid-template-columns: 56px 1fr; grid-template-rows: 240px auto; transition: opacity .2s; }
    .chart.dim { opacity: .5; }
    .y-axis { position: relative; }
    .y-axis span { position: absolute; right: 12px; transform: translateY(50%); font-size: .74rem; color: var(--ink-faint); white-space: nowrap; }
    .plot { position: relative; outline: none; border-radius: 6px; cursor: crosshair; touch-action: pan-y; }
    .plot:focus-visible { box-shadow: 0 0 0 3px rgba(25, 135, 84, .35); }
    .plot svg { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; }
    .grid-line { position: absolute; left: 0; right: 0; border-top: 1px solid var(--line); }
    .crosshair { position: absolute; top: 0; bottom: 0; width: 0; border-left: 1px solid var(--ink-400); pointer-events: none; }
    .dot { position: absolute; width: 10px; height: 10px; margin: 0 0 -5px -5px; border-radius: 50%;
      box-shadow: 0 0 0 2px var(--surface); pointer-events: none; }
    .dot.in { background: var(--series-in); }
    .dot.out { background: var(--series-out); }
    .tip { position: absolute; top: 4px; margin-left: 12px; min-width: 170px; padding: .6rem .75rem; border-radius: 10px;
      background: #212529; border: 1px solid var(--line); color: #fff; font-size: .8rem; pointer-events: none; box-shadow: 0 10px 24px rgba(11, 31, 66, .25); z-index: 2; }
    .tip.flip { transform: translateX(calc(-100% - 24px)); }
    .tip p { margin: 0; display: flex; align-items: center; gap: .45rem; line-height: 1.7; }
    .tip span { color: #adb5bd; }
    .tip-title { color: #adb5bd; font-size: .74rem; text-transform: capitalize; }
    .tkey { display: inline-block; width: 12px; border-top: 2.5px solid var(--series-in); }
    .tkey.out { border-top: 2px dashed #a9b8d6; }
    .x-axis { grid-column: 2; position: relative; height: 28px; }
    .x-axis span { position: absolute; top: 10px; white-space: nowrap; transform: translateX(-50%); font-size: .74rem; color: var(--ink-faint); text-transform: capitalize; }
    .x-axis span:first-child { transform: none; }
    .x-axis span:last-child { transform: translateX(-100%); }
    .data-table { margin-top: .6rem; font-size: .85rem; }
    .data-table summary { font-weight: 600; font-size: .8rem; color: var(--ink-soft); padding: .2rem 0; }
    .data-table table { margin-top: .4rem; }
  `
})
export class ActivityChart {
  private i18n = inject(I18nService);
  readonly W = W;
  readonly H = H;

  readonly points = input.required<MonthPoint[]>();
  readonly loading = input(false);
  readonly hover = signal<{ x: number; yIn: number; yOut: number; p: MonthPoint; i: number } | null>(null);

  /** Maximum « rond » de l'axe : 1, 2, 2.5 ou 5 × 10^n, au-dessus de la plus grande valeur. */
  readonly max = computed(() => {
    const m = Math.max(0, ...this.points().flatMap(p => [p.inflow, p.outflow]));
    if (m <= 0) { return 1000; }
    const exp = Math.pow(10, Math.floor(Math.log10(m)));
    for (const step of [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10]) {
      if (step * exp >= m * 1.05) { return step * exp; }
    }
    return 10 * exp;
  });

  readonly ticks = computed(() => [0, .25, .5, .75, 1].map(f => ({ pct: f * 100, label: this.compact(f * this.max()) })));

  readonly lineIn = computed(() => this.path(p => p.inflow));
  readonly lineOut = computed(() => this.path(p => p.outflow));
  readonly areaIn = computed(() => {
    const pts = this.points();
    if (pts.length < 2) { return ''; }
    return `${this.path(p => p.inflow)} L${this.x(pts.length - 1)},${H} L0,${H} Z`;
  });

  readonly ariaSummary = computed(() => {
    const pts = this.points();
    const tin = pts.reduce((s, p) => s + p.inflow, 0);
    const tout = pts.reduce((s, p) => s + p.outflow, 0);
    return this.i18n.t('shell.chart.aria', { n: pts.length, inflow: this.fmt(tin), outflow: this.fmt(tout) });
  });

  /** Au-delà de 12 points (30 jours), une étiquette sur plusieurs pour qu'elles ne se chevauchent pas. */
  showLabel(i: number): boolean {
    const n = this.points().length;
    const step = Math.ceil(n / 8);
    return n <= 12 || i === n - 1 || (i % step === 0 && n - 1 - i >= step / 2);
  }

  xPct(i: number): number {
    const n = this.points().length;
    return n <= 1 ? 0 : (i / (n - 1)) * 100;
  }

  onMove(e: PointerEvent): void {
    const el = e.currentTarget as HTMLElement;
    const r = el.getBoundingClientRect();
    const n = this.points().length;
    if (n === 0 || r.width === 0) { return; }
    const i = Math.round(((e.clientX - r.left) / r.width) * (n - 1));
    this.show(Math.min(n - 1, Math.max(0, i)));
  }

  onKey(e: KeyboardEvent): void {
    const n = this.points().length;
    if (n === 0) { return; }
    const cur = this.hover()?.i ?? (e.key === 'ArrowLeft' ? n : -1);
    if (e.key === 'ArrowRight') { this.show(Math.min(n - 1, cur + 1)); e.preventDefault(); }
    if (e.key === 'ArrowLeft') { this.show(Math.max(0, cur - 1)); e.preventDefault(); }
  }

  fmt(v: number): string {
    const locale = this.i18n.lang() === 'fr' ? 'fr-FR' : 'en-GB';
    return new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(v) + ' FCFA';
  }

  private show(i: number): void {
    const p = this.points()[i];
    this.hover.set({ i, p, x: this.xPct(i), yIn: (p.inflow / this.max()) * 100, yOut: (p.outflow / this.max()) * 100 });
  }

  private x(i: number): number {
    const n = this.points().length;
    return n <= 1 ? 0 : (i / (n - 1)) * W;
  }

  private path(v: (p: MonthPoint) => number): string {
    const max = this.max();
    return this.points().map((p, i) => `${i === 0 ? 'M' : 'L'}${this.x(i).toFixed(1)},${(H - (v(p) / max) * H).toFixed(1)}`).join(' ');
  }

  private compact(v: number): string {
    const locale = this.i18n.lang() === 'fr' ? 'fr-FR' : 'en-GB';
    if (v >= 1_000_000) { return new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(v / 1_000_000) + ' M'; }
    if (v >= 1_000) { return new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(v / 1_000) + ' k'; }
    return String(Math.round(v));
  }
}
