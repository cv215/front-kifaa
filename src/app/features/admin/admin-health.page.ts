import { Component, DestroyRef, computed, inject, input, signal } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { DecimalPipe } from '@angular/common';
import { environment } from '../../../environments/environment';
import { HealthIncident, HealthReport, HealthService } from '../../core/health.service';
import { I18nService } from '../../core/i18n.service';
import { errorMessage } from '../../core/api';
import { DateTimePipe, TranslatePipe } from '../../shared/pipes';

/** Petit histogramme d'une seule série, avec infobulle au survol (barres fines, extrémités arrondies). */
@Component({
  selector: 'kf-mini-bars',
  template: `
    <div class="mb" (mouseleave)="hover.set(null)">
      <svg [attr.viewBox]="'0 0 ' + W + ' ' + H" preserveAspectRatio="none" role="img" [attr.aria-label]="label()">
        <line [attr.x1]="0" [attr.x2]="W" [attr.y1]="H - 1" [attr.y2]="H - 1" class="base" />
        @for (v of values(); track $index) {
          @if (v !== null) {
            <path [attr.d]="bar($index, v)" [class.on]="hover() === $index" [attr.data-tone]="tone()" />
          }
          <rect [attr.x]="$index * step()" y="0" [attr.width]="step()" [attr.height]="H" class="hit" (mouseenter)="hover.set($index)" />
        }
      </svg>
      <div class="axis"><span>{{ labels()[0] }}</span><span>{{ labels()[labels().length - 1] }}</span></div>
      @if (hover() !== null) {
        <div class="tip" [style.left.%]="(hover()! + .5) * 100 / values().length">
          <strong>{{ values()[hover()!] === null ? '—' : values()[hover()!] + ' ' + unit() }}</strong><small>{{ labels()[hover()!] }}</small>
        </div>
      }
    </div>
  `,
  styles: `
    .mb { position: relative; }
    svg { width: 100%; height: 120px; display: block; overflow: visible; }
    .base { stroke: var(--line); stroke-width: 1; vector-effect: non-scaling-stroke; }
    path { fill: #2b4f93; opacity: .85; transition: opacity .15s; }
    path[data-tone="gold"] { fill: #c9a227; }
    path[data-tone="red"] { fill: #d9485f; }
    path.on { opacity: 1; }
    .hit { fill: transparent; cursor: crosshair; }
    .axis { display: flex; justify-content: space-between; font-size: .7rem; color: var(--ink-500); margin-top: .25rem; }
    .tip { position: absolute; top: -.4rem; transform: translate(-50%, -100%); background: var(--surface); border: 1px solid var(--line);
      border-radius: 8px; padding: .3rem .5rem; box-shadow: 0 6px 16px rgba(11,31,66,.14); white-space: nowrap; pointer-events: none;
      display: flex; flex-direction: column; font-size: .75rem; z-index: 2; }
    .tip small { color: var(--ink-500); }
  `
})
export class MiniBars {
  readonly values = input.required<(number | null)[]>();
  readonly labels = input.required<string[]>();
  readonly unit = input('');
  readonly label = input('');
  readonly tone = input<'navy' | 'gold' | 'red'>('navy');
  readonly hover = signal<number | null>(null);
  readonly W = 480;
  readonly H = 120;
  readonly step = computed(() => this.W / Math.max(1, this.values().length));
  private readonly max = computed(() => Math.max(1, ...this.values().map(v => v ?? 0)));

  /** Barre ancrée à la ligne de base, coins supérieurs arrondis, 2 px d'écart entre barres. */
  bar(i: number, v: number): string {
    const w = Math.max(2, this.step() - 2);
    const x = i * this.step() + 1;
    const h = Math.max(v > 0 ? 3 : 0, (v / this.max()) * (this.H - 8));
    const y = this.H - 1 - h;
    const r = Math.min(4, w / 2, h);
    return `M${x},${this.H - 1} V${y + r} Q${x},${y} ${x + r},${y} H${x + w - r} Q${x + w},${y} ${x + w},${y + r} V${this.H - 1} Z`;
  }
}

const COMP_ICON: Record<string, string> = {
  DATABASE: 'bi-database-fill', API_ERRORS: 'bi-bug-fill', MAIL: 'bi-envelope-fill', PAYMENTS: 'bi-credit-card-2-front-fill',
  PAYOUTS: 'bi-cash-stack', MEMORY: 'bi-memory', CPU: 'bi-cpu-fill', DISK: 'bi-hdd-fill', SERVER: 'bi-server'
};

/**
 * Santé de l'application : état en direct de chaque composant, incidents (en cours et passés), disponibilité,
 * tendances sur 24 h et 7 jours, dernières erreurs serveur et analyse en clair. Actualisé toutes les 30 secondes.
 */
@Component({
  selector: 'kf-admin-health',
  imports: [TranslatePipe, DateTimePipe, DecimalPipe, MiniBars],
  template: `
    @if (report(); as r) {
      <!-- ===== État général ===== -->
      <section class="hero card border-0 mb-4" [attr.data-level]="level()">
        <div class="card-body d-flex flex-wrap align-items-center gap-4">
          <span class="hero-ico"><i class="bi" [class]="heroIcon()"></i></span>
          <div class="flex-grow-1">
            <p class="hero-eyebrow mb-1"><span class="live-dot"></span>{{ 'admin.health.live' | t }}</p>
            <h2 class="h3 fw-bold mb-1">{{ ('admin.health.overall.' + level()) | t }}</h2>
            <p class="mb-0 opacity-75">{{ 'admin.health.lastCheck' | t }} {{ r.summary.checkedAt | dt }} · {{ 'admin.health.every' | t }}</p>
          </div>
          <div class="d-flex flex-column align-items-stretch gap-2">
            <button type="button" class="btn btn-light fw-semibold" (click)="checkNow()" [disabled]="busy()">
              @if (busy()) { <span class="spinner-border spinner-border-sm me-1"></span> } @else { <i class="bi bi-arrow-repeat me-1"></i> }
              {{ 'admin.health.checkNow' | t }}</button>
            <small class="opacity-75 text-center">{{ 'admin.health.uptimeSince' | t }} {{ uptime(r.runtime.uptimeMinutes) }}</small>
          </div>
        </div>
      </section>
      @if (error()) { <div class="alert alert-danger">{{ error() }}</div> }

      <!-- ===== Indicateurs ===== -->
      <div class="row g-3 mb-4">
        @for (k of kpis(); track k.key) {
          <div class="col-6 col-xl-3">
            <div class="kpi card h-100 border-0">
              <div class="card-body">
                <div class="d-flex align-items-center justify-content-between mb-2">
                  <span class="text-body-secondary small fw-semibold">{{ ('admin.health.kpi.' + k.key) | t }}</span>
                  <span class="kpi-ico" [attr.data-tone]="k.tone"><i class="bi" [class]="k.icon"></i></span>
                </div>
                <div class="kpi-val">{{ k.value }}</div>
                <small class="text-body-secondary">{{ k.sub }}</small>
              </div>
            </div>
          </div>
        }
      </div>

      <div class="row g-4 mb-4">
        <!-- ===== Analyse ===== -->
        <div class="col-lg-5">
          <div class="card h-100 border-0 panel">
            <div class="card-header bg-transparent border-0 pt-3"><h3 class="h6 fw-bold mb-0"><i class="bi bi-clipboard2-pulse me-2"></i>{{ 'admin.health.analysis' | t }}</h3></div>
            <ul class="list-group list-group-flush">
              @for (f of r.analysis; track $index) {
                <li class="list-group-item d-flex gap-2 finding" [attr.data-level]="f.level">
                  <i class="bi flex-none" [class]="findingIcon(f.level)"></i><span>{{ f.text }}</span>
                </li>
              }
            </ul>
          </div>
        </div>
        <!-- ===== Incidents en cours ===== -->
        <div class="col-lg-7">
          <div class="card h-100 border-0 panel">
            <div class="card-header bg-transparent border-0 pt-3 d-flex align-items-center justify-content-between">
              <h3 class="h6 fw-bold mb-0"><i class="bi bi-exclamation-octagon me-2"></i>{{ 'admin.health.openTitle' | t }}</h3>
              <span class="badge rounded-pill" [class.text-bg-danger]="openList().length" [class.text-bg-success]="!openList().length">{{ openList().length }}</span>
            </div>
            <div class="card-body pt-1">
              @for (i of openList(); track i.component) {
                <div class="incident" [attr.data-sev]="i.severity">
                  <div class="d-flex flex-wrap align-items-center justify-content-between gap-2">
                    <strong><i class="bi" [class]="compIcon(i.component)"></i> {{ i.title }}</strong>
                    <span class="badge" [class.text-bg-danger]="i.severity === 'CRITICAL'" [class.text-bg-warning]="i.severity !== 'CRITICAL'">
                      {{ ('admin.health.sev.' + i.severity) | t }}</span>
                  </div>
                  @if (i.detail) { <p class="small mb-1 mt-1 problem">{{ i.detail }}</p> }
                  <div class="d-flex flex-wrap align-items-center justify-content-between gap-2">
                    <small class="text-body-secondary">{{ 'admin.health.since' | t }} {{ i.startedAt | dt }} · {{ uptime(i.durationMinutes) }} · {{ i.checks }} {{ 'admin.health.checks' | t }}</small>
                    @if (i.id && !isAck(i)) {
                      <button type="button" class="btn btn-sm btn-outline-secondary" (click)="ack(i)"><i class="bi bi-person-check"></i> {{ 'admin.health.ack' | t }}</button>
                    } @else if (isAck(i)) { <small class="text-success fw-semibold"><i class="bi bi-check2"></i> {{ 'admin.health.acked' | t }}</small> }
                  </div>
                </div>
              } @empty {
                <div class="empty-ok"><i class="bi bi-shield-check"></i><span>{{ 'admin.health.noOpen' | t }}</span></div>
              }
            </div>
          </div>
        </div>
      </div>

      <!-- ===== Composants ===== -->
      <h3 class="h6 fw-bold text-uppercase text-body-secondary mb-3 ls">{{ 'admin.health.components' | t }}</h3>
      <div class="row g-3 mb-4">
        @for (c of r.checks; track c.code) {
          <div class="col-sm-6 col-xl-3">
            <div class="comp card h-100 border-0" [attr.data-status]="c.status">
              <div class="card-body">
                <div class="d-flex align-items-start justify-content-between gap-2 mb-2">
                  <span class="comp-ico"><i class="bi" [class]="compIcon(c.code)"></i></span>
                  <span class="status-chip" [attr.data-status]="c.status"><i class="bi" [class]="statusIcon(c.status)"></i> {{ ('admin.health.st.' + c.status) | t }}</span>
                </div>
                <div class="fw-bold">{{ ('admin.health.comp.' + c.code) | t }}</div>
                <div class="comp-val">{{ c.value }}</div>
                @if (c.detail) { <p class="small mb-0 mt-1 comp-detail">{{ c.detail }}</p> }
                @if (r.componentUptime24h[c.code] !== undefined && r.uptime24h.samples) {
                  <div class="mt-2">
                    <div class="progress" style="height: 5px" role="progressbar" [attr.aria-valuenow]="r.componentUptime24h[c.code]">
                      <div class="progress-bar" [style.width.%]="r.componentUptime24h[c.code]"></div>
                    </div>
                    <small class="text-body-secondary">{{ r.componentUptime24h[c.code] | number: '1.0-2' }} % · 24 h</small>
                  </div>
                }
              </div>
            </div>
          </div>
        }
      </div>

      <!-- ===== Chronologie 24 h ===== -->
      <div class="card border-0 panel mb-4">
        <div class="card-body">
          <div class="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
            <h3 class="h6 fw-bold mb-0"><i class="bi bi-bar-chart-steps me-2"></i>{{ 'admin.health.timeline' | t }}</h3>
            <div class="legend small">
              <span><i class="sq" data-s="UP"></i>{{ 'admin.health.st.UP' | t }}</span>
              <span><i class="sq" data-s="DEGRADED"></i>{{ 'admin.health.st.DEGRADED' | t }}</span>
              <span><i class="sq" data-s="DOWN"></i>{{ 'admin.health.st.DOWN' | t }}</span>
              <span><i class="sq"></i>{{ 'admin.health.noData' | t }}</span>
            </div>
          </div>
          <div class="tl">
            @for (b of r.timeline; track b.from) {
              <span class="blk" [attr.data-s]="b.status" [attr.title]="(b.from | dt) + ' — ' + (b.status ? (('admin.health.st.' + b.status) | t) : ('admin.health.noData' | t))"></span>
            }
          </div>
          <div class="d-flex justify-content-between small text-body-secondary mt-1"><span>{{ 'admin.health.h24ago' | t }}</span><span>{{ 'admin.health.now' | t }}</span></div>
        </div>
      </div>

      <!-- ===== Tendances ===== -->
      <div class="row g-4 mb-4">
        <div class="col-lg-4">
          <div class="card h-100 border-0 panel"><div class="card-body">
            <h3 class="h6 fw-bold mb-1">{{ 'admin.health.chart.db' | t }}</h3>
            <p class="small text-body-secondary mb-3">{{ 'admin.health.chart.dbSub' | t }}</p>
            <kf-mini-bars [values]="dbSeries()" [labels]="hourLabels()" unit="ms" [label]="'admin.health.chart.db' | t" />
          </div></div>
        </div>
        <div class="col-lg-4">
          <div class="card h-100 border-0 panel"><div class="card-body">
            <h3 class="h6 fw-bold mb-1">{{ 'admin.health.chart.errors' | t }}</h3>
            <p class="small text-body-secondary mb-3">{{ 'admin.health.chart.errorsSub' | t }}</p>
            <kf-mini-bars [values]="errSeries()" [labels]="hourLabels()" tone="red" [unit]="'admin.health.errorsUnit' | t" [label]="'admin.health.chart.errors' | t" />
          </div></div>
        </div>
        <div class="col-lg-4">
          <div class="card h-100 border-0 panel"><div class="card-body">
            <h3 class="h6 fw-bold mb-1">{{ 'admin.health.chart.memory' | t }}</h3>
            <p class="small text-body-secondary mb-3">{{ 'admin.health.chart.memorySub' | t }}</p>
            <kf-mini-bars [values]="heapSeries()" [labels]="hourLabels()" tone="gold" unit="%" [label]="'admin.health.chart.memory' | t" />
          </div></div>
        </div>
      </div>

      <div class="row g-4 mb-4">
        <!-- ===== 7 jours ===== -->
        <div class="col-xl-5">
          <div class="card h-100 border-0 panel">
            <div class="card-header bg-transparent border-0 pt-3"><h3 class="h6 fw-bold mb-0"><i class="bi bi-calendar-week me-2"></i>{{ 'admin.health.week' | t }}</h3></div>
            <div class="table-responsive">
              <table class="table table-hover align-middle mb-0 small">
                <thead><tr><th>{{ 'admin.health.col.day' | t }}</th><th>{{ 'admin.health.col.avail' | t }}</th><th>{{ 'admin.health.col.down' | t }}</th><th>{{ 'admin.health.col.errors' | t }}</th><th>{{ 'admin.health.col.db' | t }}</th></tr></thead>
                <tbody>
                  @for (d of r.days; track d.day) {
                    <tr>
                      <td class="fw-semibold">{{ day(d.day) }}</td>
                      <td><span class="badge rounded-pill" [class.text-bg-success]="d.available >= 99.5" [class.text-bg-warning]="d.available < 99.5 && d.available >= 95" [class.text-bg-danger]="d.available < 95">{{ d.available | number: '1.0-2' }} %</span></td>
                      <td>{{ d.downMinutes }} min</td>
                      <td>{{ d.errors }}</td>
                      <td>{{ d.dbAvgMs ?? '—' }}{{ d.dbAvgMs !== null ? ' ms' : '' }}</td>
                    </tr>
                  } @empty { <tr><td colspan="5" class="text-body-secondary">{{ 'admin.health.noHistory' | t }}</td></tr> }
                </tbody>
              </table>
            </div>
          </div>
        </div>
        <!-- ===== Historique des incidents ===== -->
        <div class="col-xl-7">
          <div class="card h-100 border-0 panel">
            <div class="card-header bg-transparent border-0 pt-3"><h3 class="h6 fw-bold mb-0"><i class="bi bi-clock-history me-2"></i>{{ 'admin.health.history' | t }}</h3></div>
            <div class="table-responsive">
              <table class="table table-hover align-middle mb-0 small">
                <thead><tr><th>{{ 'admin.health.col.incident' | t }}</th><th>{{ 'admin.health.col.start' | t }}</th><th>{{ 'admin.health.col.duration' | t }}</th><th>{{ 'admin.health.col.state' | t }}</th></tr></thead>
                <tbody>
                  @for (i of r.incidents; track $index) {
                    <tr>
                      <td><div class="fw-semibold"><i class="bi" [class]="compIcon(i.component)"></i> {{ i.title }}</div>
                        @if (i.detail) { <div class="text-body-secondary text-wrap detail">{{ i.detail }}</div> }</td>
                      <td class="text-nowrap">{{ i.startedAt | dt }}</td>
                      <td class="text-nowrap">{{ uptime(i.durationMinutes) }}</td>
                      <td>@if (i.resolvedAt) { <span class="badge text-bg-success">{{ 'admin.health.resolved' | t }}</span> }
                        @else { <span class="badge" [class.text-bg-danger]="i.severity === 'CRITICAL'" [class.text-bg-warning]="i.severity !== 'CRITICAL'">{{ 'admin.health.ongoing' | t }}</span> }</td>
                    </tr>
                  } @empty { <tr><td colspan="4" class="text-body-secondary">{{ 'admin.health.noIncident' | t }}</td></tr> }
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      <!-- ===== Erreurs serveur ===== -->
      <div class="card border-0 panel mb-4">
        <div class="card-header bg-transparent border-0 pt-3 d-flex align-items-center justify-content-between">
          <h3 class="h6 fw-bold mb-0"><i class="bi bi-bug me-2"></i>{{ 'admin.health.errorsTitle' | t }}</h3>
          <small class="text-body-secondary">{{ 'admin.health.errorsHint' | t }}</small>
        </div>
        <div class="table-responsive">
          <table class="table table-hover align-middle mb-0 small">
            <thead><tr><th>{{ 'admin.health.col.when' | t }}</th><th>{{ 'admin.health.col.request' | t }}</th><th>{{ 'admin.health.col.problem' | t }}</th><th>{{ 'admin.health.col.ref' | t }}</th></tr></thead>
            <tbody>
              @for (e of r.errors; track $index) {
                <tr>
                  <td class="text-nowrap">{{ e.at | dt }}</td>
                  <td><code>{{ e.method }} {{ e.path }}</code></td>
                  <td><span class="fw-semibold">{{ e.type }}</span>@if (e.message) { <div class="text-body-secondary text-wrap detail">{{ e.message }}</div> }</td>
                  <td><code>{{ e.reference ?? '—' }}</code></td>
                </tr>
              } @empty { <tr><td colspan="4"><span class="text-success"><i class="bi bi-check2-circle"></i> {{ 'admin.health.noErrors' | t }}</span></td></tr> }
            </tbody>
          </table>
        </div>
      </div>

      <p class="small text-body-secondary mb-0"><i class="bi bi-info-circle"></i> {{ 'admin.health.runtime' | t: { java: r.runtime.java, cpu: r.runtime.processors, mem: r.runtime.heapMaxMb } }}
        {{ 'admin.health.alertsInfo' | t }}</p>
    } @else if (error()) {
      <div class="alert alert-danger d-flex gap-2 align-items-center"><i class="bi bi-wifi-off fs-4"></i><div><strong>{{ 'admin.health.banner.unreachable' | t }}</strong><br>{{ error() }}</div></div>
    } @else {
      <div class="d-flex justify-content-center py-5"><div class="spinner-border text-primary"></div></div>
    }
  `,
  styles: `
    :host { display: block; }
    .hero { color: #fff; border-radius: 20px; overflow: hidden; position: relative;
      background: radial-gradient(120% 140% at 100% 0%, rgba(25,135,84,.55), transparent 55%), linear-gradient(135deg, #0b1f42, #102a56 60%, #17386f);
      box-shadow: 0 1px 2px rgba(11,31,66,.1), 0 18px 40px rgba(11,31,66,.22); }
    .hero[data-level="DEGRADED"] { background: radial-gradient(120% 140% at 100% 0%, rgba(255,193,7,.55), transparent 55%), linear-gradient(135deg, #0b1f42, #102a56 60%, #17386f); }
    .hero[data-level="DOWN"] { background: radial-gradient(120% 140% at 100% 0%, rgba(220,53,69,.7), transparent 55%), linear-gradient(135deg, #2a0b12, #4a1020 60%, #102a56); }
    .hero .card-body { padding: 1.6rem 1.8rem; }
    .hero-ico { width: 72px; height: 72px; border-radius: 22px; display: grid; place-items: center; font-size: 2.1rem; flex: none;
      background: rgba(255,255,255,.12); border: 1px solid rgba(255,255,255,.22); color: #75d6a3; }
    .hero[data-level="DEGRADED"] .hero-ico { color: #ffd45e; }
    .hero[data-level="DOWN"] .hero-ico { color: #ff8c99; }
    .hero-eyebrow { color: #fff; font-size: .72rem; letter-spacing: .12em; text-transform: uppercase; font-weight: 700; opacity: .85; display: flex; align-items: center; gap: .45rem; }
    .live-dot { width: 8px; height: 8px; border-radius: 50%; background: #75d6a3; box-shadow: 0 0 0 0 rgba(117,214,163,.7); animation: live 2s infinite; }
    @keyframes live { 70% { box-shadow: 0 0 0 9px rgba(117,214,163,0); } 100% { box-shadow: 0 0 0 0 rgba(117,214,163,0); } }
    .panel, .kpi, .comp { border-radius: 16px; background: var(--surface); border: 1px solid var(--line) !important;
      box-shadow: 0 1px 2px rgba(11,31,66,.05), 0 8px 24px rgba(11,31,66,.07); }
    .panel .list-group-item, .panel .table { background: transparent; }
    .kpi-val { font-size: 1.75rem; font-weight: 800; letter-spacing: -.02em; color: var(--ink-900); line-height: 1.1; }
    .kpi-ico { width: 34px; height: 34px; border-radius: 10px; display: grid; place-items: center; background: var(--brand-50); color: var(--brand); }
    .kpi-ico[data-tone="ok"] { background: #d1e7dd; color: #146c43; }
    .kpi-ico[data-tone="warn"] { background: #fff3cd; color: #8a6100; }
    .kpi-ico[data-tone="bad"] { background: #f8d7da; color: #b02a37; }
    .kpi-ico[data-tone="gold"] { background: #fbf3d5; color: #9a7a12; }
    .finding i { margin-top: .15rem; }
    .finding[data-level="ok"] i { color: #198754; }
    .finding[data-level="info"] i { color: var(--brand); }
    .finding[data-level="warning"] i { color: #c9a227; }
    .finding[data-level="danger"] i { color: #dc3545; }
    .finding[data-level="danger"] { font-weight: 600; }
    .incident { border: 1px solid var(--line); border-left: 4px solid #ffc107; border-radius: 12px; padding: .7rem .85rem; margin-bottom: .6rem; background: var(--bg); }
    .incident[data-sev="CRITICAL"] { border-left-color: #dc3545; }
    .problem { overflow-wrap: anywhere; }
    .empty-ok { display: flex; align-items: center; gap: .6rem; padding: 1.2rem; border-radius: 12px; background: #d1e7dd; color: #0f5132; font-weight: 600; }
    .empty-ok i { font-size: 1.5rem; }
    .ls { letter-spacing: .08em; font-size: .75rem; }
    .comp { border-top: 3px solid #198754 !important; transition: transform .15s ease, box-shadow .15s ease; }
    .comp:hover { transform: translateY(-2px); box-shadow: 0 2px 4px rgba(11,31,66,.06), 0 14px 30px rgba(11,31,66,.12); }
    .comp[data-status="DEGRADED"] { border-top-color: #ffc107 !important; }
    .comp[data-status="DOWN"] { border-top-color: #dc3545 !important; }
    .comp[data-status="DISABLED"], .comp[data-status="UNKNOWN"] { border-top-color: var(--line) !important; }
    .comp-ico { width: 40px; height: 40px; border-radius: 12px; display: grid; place-items: center; font-size: 1.15rem; background: var(--brand-50); color: var(--brand); }
    .comp-val { font-size: .86rem; color: var(--ink-600, var(--ink-500)); }
    .comp-detail { color: var(--ink-700, var(--ink-900)); overflow-wrap: anywhere; }
    .status-chip { display: inline-flex; align-items: center; gap: .3rem; padding: .18rem .55rem; border-radius: 999px; font-size: .72rem; font-weight: 700;
      background: #d1e7dd; color: #0f5132; }
    .status-chip[data-status="DEGRADED"] { background: #fff3cd; color: #664d03; }
    .status-chip[data-status="DOWN"] { background: #f8d7da; color: #842029; }
    .status-chip[data-status="DISABLED"], .status-chip[data-status="UNKNOWN"] { background: var(--bg); color: var(--ink-500); }
    .progress-bar { background: #198754; }
    .legend { display: flex; flex-wrap: wrap; gap: .8rem; color: var(--ink-500); }
    .legend span { display: inline-flex; align-items: center; gap: .3rem; }
    .sq { width: 10px; height: 10px; border-radius: 3px; display: inline-block; background: var(--line); }
    .tl { display: grid; grid-template-columns: repeat(96, 1fr); gap: 2px; }
    .blk { height: 34px; border-radius: 3px; background: var(--line); transition: transform .12s ease; }
    .blk:hover { transform: scaleY(1.15); }
    [data-s="UP"] { background: #3fae7a !important; }
    [data-s="DEGRADED"] { background: #f0b429 !important; }
    [data-s="DOWN"] { background: #d9485f !important; }
    .detail { max-width: 520px; font-size: .78rem; overflow-wrap: anywhere; }
    code { font-size: .76rem; color: var(--brand); }
    .flex-none { flex: none; }
    @media (max-width: 575px) { .blk { height: 26px; } .tl { gap: 1px; } .hero .card-body { padding: 1.2rem; } }
  `
})
export class AdminHealthPage {
  private http = inject(HttpClient);
  private i18n = inject(I18nService);
  private health = inject(HealthService);
  readonly report = signal<HealthReport | null>(null);
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);
  private readonly acked = signal<Set<number>>(new Set());

  readonly level = computed(() => this.report()?.summary.overall ?? 'UNKNOWN');
  readonly openList = computed(() => this.report()?.summary.openIncidents ?? []);
  readonly hourLabels = computed(() => (this.report()?.hours ?? []).map(h =>
    new Intl.DateTimeFormat(this.i18n.lang() === 'fr' ? 'fr-FR' : 'en-GB', { hour: '2-digit', minute: '2-digit' }).format(new Date(h.hour))));
  readonly dbSeries = computed(() => (this.report()?.hours ?? []).map(h => h.dbAvgMs));
  readonly errSeries = computed(() => (this.report()?.hours ?? []).map(h => h.samples ? h.errors : null));
  readonly heapSeries = computed(() => (this.report()?.hours ?? []).map(h => h.heapMax));
  readonly kpis = computed(() => {
    const r = this.report();
    if (!r) { return []; }
    const t = (k: string, p?: Record<string, string | number>) => this.i18n.t(k, p);
    const fmt = (n: number) => n.toLocaleString(this.i18n.lang() === 'fr' ? 'fr-FR' : 'en-GB', { maximumFractionDigits: 2 }) + ' %';
    return [
      { key: 'avail24', value: fmt(r.uptime24h.available), sub: t('admin.health.kpi.samples', { n: r.uptime24h.samples }), icon: 'bi-activity',
        tone: r.uptime24h.available >= 99.5 ? 'ok' : r.uptime24h.available >= 95 ? 'warn' : 'bad' },
      { key: 'avail7', value: fmt(r.uptime7d.available), sub: t('admin.health.kpi.healthy', { v: fmt(r.uptime7d.healthy) }), icon: 'bi-calendar-check',
        tone: r.uptime7d.available >= 99.5 ? 'ok' : r.uptime7d.available >= 95 ? 'warn' : 'bad' },
      { key: 'errors', value: String(r.errors24h), sub: t('admin.health.kpi.errorsSub', { n: r.runtime.totalErrors }), icon: 'bi-bug',
        tone: r.errors24h === 0 ? 'ok' : r.errors24h < 20 ? 'warn' : 'bad' },
      { key: 'incidents', value: String(r.incidents7d), sub: t('admin.health.kpi.openNow', { n: r.summary.openIncidents.length }), icon: 'bi-lightning-charge',
        tone: r.summary.openIncidents.length ? 'bad' : r.incidents7d ? 'gold' : 'ok' }
    ];
  });

  constructor() {
    this.load();
    const timer = setInterval(() => { if (!document.hidden) { this.load(); } }, 30_000);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
  }

  load(): void {
    this.http.get<HealthReport>(`${environment.apiBase}/admin/health`).subscribe({
      next: r => { this.report.set(r); this.error.set(null); this.health.setFromReport(r); },
      error: (e: HttpErrorResponse) => { this.error.set(errorMessage(e, this.i18n)); this.health.markUnreachable(e); }
    });
  }

  checkNow(): void {
    this.busy.set(true);
    this.http.post<HealthReport>(`${environment.apiBase}/admin/health/check`, {}).subscribe({
      next: r => { this.busy.set(false); this.report.set(r); this.error.set(null); this.health.setFromReport(r); },
      error: (e: HttpErrorResponse) => { this.busy.set(false); this.error.set(errorMessage(e, this.i18n)); this.health.markUnreachable(e); }
    });
  }

  ack(i: HealthIncident): void {
    if (!i.id) { return; }
    const id = i.id;
    this.http.post(`${environment.apiBase}/admin/health/incidents/${id}/ack`, {}).subscribe({
      next: () => this.acked.set(new Set([...this.acked(), id])),
      error: e => this.error.set(errorMessage(e, this.i18n))
    });
  }

  isAck(i: HealthIncident): boolean {
    return i.acknowledged || (i.id !== null && this.acked().has(i.id));
  }

  heroIcon(): string {
    const l = this.level();
    return l === 'DOWN' ? 'bi-exclamation-octagon-fill' : l === 'DEGRADED' ? 'bi-exclamation-triangle-fill' : l === 'UP' ? 'bi-heart-pulse-fill' : 'bi-question-circle';
  }

  compIcon(code: string): string { return COMP_ICON[code] ?? 'bi-gear-fill'; }

  statusIcon(s: string): string {
    return s === 'UP' ? 'bi-check-circle-fill' : s === 'DEGRADED' ? 'bi-exclamation-triangle-fill' : s === 'DOWN' ? 'bi-x-circle-fill' : 'bi-dash-circle';
  }

  findingIcon(l: string): string {
    return l === 'ok' ? 'bi-check-circle-fill' : l === 'warning' ? 'bi-exclamation-triangle-fill' : l === 'danger' ? 'bi-x-octagon-fill' : 'bi-info-circle-fill';
  }

  uptime(min: number): string {
    if (min < 1) { return this.i18n.t('admin.health.lessMin'); }
    if (min < 60) { return `${min} min`; }
    const h = Math.floor(min / 60);
    if (h < 48) { return `${h} h ${min % 60 ? (min % 60) + ' min' : ''}`.trim(); }
    return this.i18n.t('admin.health.days', { n: Math.floor(h / 24) });
  }

  day(d: string): string {
    return new Intl.DateTimeFormat(this.i18n.lang() === 'fr' ? 'fr-FR' : 'en-GB', { weekday: 'short', day: '2-digit', month: 'short' })
      .format(new Date(d + 'T12:00:00'));
  }
}
