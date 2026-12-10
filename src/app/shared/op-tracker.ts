import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, input, output, signal } from '@angular/core';
import { DateTimePipe, FcfaPipe, TranslatePipe } from './pipes';
import { IconComponent } from './icon';
import { PayLogoComponent } from './pay-method';

type Kind = 'deposit' | 'payout';
type StepState = 'done' | 'active' | 'todo' | 'failed';

/**
 * Suivi animé d'un dépôt (0 → 100 %) ou d'un retrait (100 → 0 % : part restant à envoyer).
 * Les paliers suivent le statut réel renvoyé par le serveur ; entre deux statuts, l'avancée est indicative
 * et plafonnée sous le palier suivant : 100 % (dépôt) ou 0 % (retrait) n'est affiché qu'après confirmation du prestataire.
 */
@Component({
  selector: 'kf-op-tracker',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TranslatePipe, FcfaPipe, DateTimePipe, IconComponent, PayLogoComponent],
  template: `
    <section class="trk" [attr.data-kind]="kind()" [attr.data-state]="phase()" role="status" aria-live="polite">
      <header class="trk-head">
        <kf-pay-logo [method]="method()" [size]="40" />
        <span class="trk-id"><strong>{{ (kind() === 'deposit' ? 'track.depositTitle' : 'track.payoutTitle') | t }}</strong>
          <small class="mono">{{ reference() }} · {{ createdAt() | dt }}</small></span>
        <span class="trk-amt">{{ kind() === 'deposit' ? '+' : '−' }}{{ amount() | fcfa }}</span>
        @if (closable()) {
          <button type="button" class="trk-x" (click)="closed.emit()" [attr.aria-label]="'track.close' | t"><kf-icon name="close" [size]="16" /></button>
        }
      </header>

      <div class="trk-body">
        <div class="ring" [style.--v]="shown() / 100">
          <svg viewBox="0 0 120 120" aria-hidden="true">
            <defs>
              <linearGradient [attr.id]="gid" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" class="g1" /><stop offset="1" class="g2" />
              </linearGradient>
            </defs>
            <circle class="bg" cx="60" cy="60" r="52" />
            <circle class="fg" cx="60" cy="60" r="52" [attr.stroke]="'url(#' + gid + ')'" pathLength="100"
                    [attr.stroke-dasharray]="shown() + ' 100'" />
          </svg>
          <div class="ring-c">
            @if (phase() === 'success') {
              <span class="ok"><kf-icon name="tick" [size]="34" [stroke]="2.6" /></span>
            } @else if (phase() === 'failed') {
              <span class="ko"><kf-icon name="alert" [size]="30" /></span>
            } @else {
              <strong>{{ round(shown()) }}<small>%</small></strong>
            }
            <span class="ring-l">{{ (kind() === 'deposit' ? 'track.credited' : 'track.remaining') | t }}</span>
          </div>
          @if (phase() === 'running') { <span class="pulse" aria-hidden="true"></span> }
        </div>

        <ol class="trk-steps">
          @for (s of steps(); track s.key; let i = $index) {
            <li [attr.data-s]="s.state">
              <span class="bullet">@if (s.state === 'done') { <kf-icon name="tick" [size]="14" [stroke]="2.6" /> } @else if (s.state === 'failed') { <kf-icon name="close" [size]="13" [stroke]="2.6" /> } @else { {{ i + 1 }} }</span>
              <span class="st"><strong>{{ 'track.' + s.key | t }}</strong><small>{{ 'track.' + s.sub | t }}</small></span>
            </li>
          }
        </ol>
      </div>

      <footer class="trk-foot">
        @switch (phase()) {
          @case ('success') { <span class="msg ok-t"><kf-icon name="check" [size]="16" />{{ (kind() === 'deposit' ? 'track.doneDeposit' : 'track.donePayout') | t }}</span> }
          @case ('failed') { <span class="msg ko-t"><kf-icon name="alert" [size]="16" />{{ (kind() === 'deposit' ? 'track.failedDeposit' : 'track.failedPayout') | t }}</span> }
          @case ('unknown') { <span class="msg"><kf-icon name="clock" [size]="16" />{{ 'track.unknown' | t }}</span> }
          @default { <span class="msg"><span class="live-dot"></span>{{ 'track.live' | t }}</span><small class="trk-note">{{ 'track.indicative' | t }}</small> }
        }
      </footer>
    </section>
  `,
  styles: [`
    :host { display: block; scroll-margin-top: 84px; }
    .trk { --a: #0E8A6B; --b: #3CC4A0; position: relative; overflow: hidden; padding: 1.1rem 1.2rem; border-radius: 20px; border: 1px solid var(--line);
      background: radial-gradient(120% 90% at 0% 0%, color-mix(in srgb, var(--b) 14%, transparent), transparent 60%), var(--surface);
      box-shadow: 0 24px 50px -32px color-mix(in srgb, var(--a) 70%, transparent); animation: rise .5s cubic-bezier(.2, .8, .2, 1); }
    .trk[data-kind="payout"] { --a: #1D5FA8; --b: #4EA3F0; }
    .trk[data-state="failed"] { --a: #B4232C; --b: #F0646C; }
    .trk-head { display: flex; align-items: center; gap: .75rem; padding-bottom: .9rem; border-bottom: 1px dashed var(--line); }
    .trk-id { display: flex; flex-direction: column; min-width: 0; flex: 1; }
    .trk-id strong { font-size: .95rem; }
    .trk-id small { font-size: .74rem; color: var(--ink-600); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .trk-amt { font-family: var(--font-display); font-weight: 800; font-size: 1.15rem; color: var(--a); white-space: nowrap; }
    .trk-x { width: 32px; height: 32px; border-radius: 10px; border: 1px solid var(--line); background: var(--surface); color: var(--ink-600);
      display: grid; place-items: center; cursor: pointer; flex: none; }
    .trk-body { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 1.4rem; align-items: center; padding: 1.2rem 0 .9rem; }
    .ring { position: relative; width: 168px; height: 168px; }
    .ring svg { width: 100%; height: 100%; transform: rotate(-90deg); }
    .ring .bg { fill: none; stroke: color-mix(in srgb, var(--a) 12%, var(--line)); stroke-width: 10; }
    .ring .fg { fill: none; stroke-width: 10; stroke-linecap: round; transition: stroke-dasharray .25s linear;
      filter: drop-shadow(0 0 6px color-mix(in srgb, var(--b) 60%, transparent)); }
    .g1 { stop-color: var(--a); } .g2 { stop-color: var(--b); }
    .ring-c { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: .1rem; }
    .ring-c strong { font-family: var(--font-display); font-size: 2.5rem; font-weight: 800; line-height: 1; color: var(--ink-900);
      font-variant-numeric: tabular-nums; letter-spacing: -.03em; }
    .ring-c strong small { font-size: 1.1rem; margin-left: .1rem; color: var(--ink-600); }
    .ring-l { max-width: 104px; font-size: .64rem; font-weight: 700; line-height: 1.25; text-align: center; color: var(--ink-600); text-transform: uppercase; letter-spacing: .05em; }
    .ok, .ko { width: 62px; height: 62px; border-radius: 50%; display: grid; place-items: center; color: #fff; margin-bottom: .2rem;
      background: linear-gradient(135deg, var(--b), var(--a)); animation: pop .5s cubic-bezier(.2, 1.6, .4, 1); }
    .pulse { position: absolute; inset: 14px; border-radius: 50%; border: 2px solid color-mix(in srgb, var(--b) 50%, transparent);
      animation: ping 2.2s ease-out infinite; pointer-events: none; }
    .trk-steps { list-style: none; margin: 0; padding: 0; display: grid; gap: .2rem; position: relative; }
    .trk-steps li { position: relative; display: flex; gap: .75rem; padding: .45rem 0; }
    .trk-steps li:not(:last-child)::after { content: ""; position: absolute; left: 14px; top: 2.2rem; bottom: -.5rem; width: 2px; border-radius: 2px;
      background: var(--line); }
    .trk-steps li[data-s="done"]:not(:last-child)::after { background: linear-gradient(var(--a), var(--b)); }
    .bullet { width: 30px; height: 30px; flex: none; border-radius: 50%; display: grid; place-items: center; font-size: .78rem; font-weight: 700;
      border: 2px solid var(--line); background: var(--surface); color: var(--ink-600); transition: all .3s; z-index: 1; }
    [data-s="done"] .bullet { border-color: transparent; color: #fff; background: linear-gradient(135deg, var(--b), var(--a)); }
    [data-s="active"] .bullet { border-color: var(--a); color: var(--a); box-shadow: 0 0 0 5px color-mix(in srgb, var(--a) 15%, transparent);
      animation: glow 1.6s ease-in-out infinite; }
    [data-s="failed"] .bullet { border-color: transparent; color: #fff; background: #C2303A; }
    .st { display: flex; flex-direction: column; min-width: 0; padding-top: .2rem; }
    .st strong { font-size: .9rem; color: var(--ink-900); }
    .st small { font-size: .78rem; color: var(--ink-600); line-height: 1.4; }
    [data-s="todo"] .st { opacity: .6; }
    .trk-foot { display: flex; flex-direction: column; gap: .25rem; padding-top: .8rem; border-top: 1px dashed var(--line); }
    .msg { display: inline-flex; align-items: center; gap: .45rem; font-size: .86rem; font-weight: 600; color: var(--ink-700, var(--ink-900)); }
    .ok-t { color: var(--a); } .ko-t { color: #B4232C; }
    .trk-note { font-size: .74rem; color: var(--ink-600); }
    .live-dot { width: 8px; height: 8px; border-radius: 50%; background: var(--b); box-shadow: 0 0 0 0 var(--b); animation: dot 1.6s infinite; }
    @keyframes rise { from { opacity: 0; transform: translateY(10px) scale(.98); } }
    @keyframes pop { from { transform: scale(.4); opacity: 0; } }
    @keyframes ping { 0% { transform: scale(.92); opacity: .9; } 100% { transform: scale(1.12); opacity: 0; } }
    @keyframes glow { 50% { box-shadow: 0 0 0 9px color-mix(in srgb, var(--a) 6%, transparent); } }
    @keyframes dot { 70% { box-shadow: 0 0 0 7px transparent; } 100% { box-shadow: 0 0 0 0 transparent; } }
    @media (max-width: 600px) {
      .trk { padding: 1rem; }
      .trk-head { flex-wrap: wrap; row-gap: .4rem; }
      .trk-amt { order: 3; width: 100%; padding-left: calc(40px + .75rem); font-size: 1.35rem; }
      .trk-body { grid-template-columns: minmax(0, 1fr); justify-items: center; gap: 1rem; }
      .trk-steps { width: 100%; }
      .ring { width: 150px; height: 150px; }
    }
    @media (prefers-reduced-motion: reduce) { .trk, .pulse, .live-dot, [data-s="active"] .bullet, .ok, .ko { animation: none; } }
  `]
})
export class OpTrackerComponent {
  readonly kind = input.required<Kind>();
  /** Dépôt : PENDING | CONFIRMED | FAILED | UNKNOWN. Retrait : RESERVED | SENT | CONFIRMED | FAILED | UNKNOWN. */
  readonly status = input.required<string>();
  readonly amount = input.required<number>();
  readonly method = input('');
  readonly reference = input('');
  readonly createdAt = input('');
  /** Dépôt Mobile Money : la validation se fait sur le téléphone. */
  readonly phone = input(false);
  readonly closable = input(true);
  readonly closed = output<void>();

  private static seq = 0;
  readonly gid = 'trk-g' + (++OpTrackerComponent.seq);
  /** Horloge locale : fait avancer la part indicative entre deux statuts. */
  private readonly now = signal(Date.now());
  private readonly since = signal(Date.now());
  private lastStatus = '';
  readonly shown = signal(0);

  readonly phase = computed<'running' | 'success' | 'failed' | 'unknown'>(() => {
    const s = this.status();
    return s === 'CONFIRMED' || s === 'SUCCEEDED' ? 'success' : s === 'FAILED' ? 'failed' : s === 'UNKNOWN' ? 'unknown' : 'running';
  });

  /** Pourcentage cible pour le statut courant (dépôt : crédité ; retrait : restant à envoyer). */
  private readonly target = computed(() => {
    const s = this.status();
    const t = (this.now() - this.since()) / 1000;
    const ease = (tau: number) => 1 - Math.exp(-t / tau);
    if (this.kind() === 'deposit') {
      if (s === 'CONFIRMED' || s === 'SUCCEEDED') { return 100; }
      if (s === 'UNKNOWN') { return 90; }
      if (s === 'FAILED') { return Math.min(this.shown(), 88); }
      return 12 + 76 * ease(40);           // PENDING : 12 → 88 % au plus
    }
    if (s === 'CONFIRMED') { return 0; }
    if (s === 'FAILED') { return 100; }  // montant recrédité
    if (s === 'UNKNOWN') { return 10; }
    if (s === 'SENT') { return 62 - 50 * ease(45); } // 62 → 12 % au plus
    return 100 - 30 * ease(15);          // RESERVED : 100 → 70 %
  });

  readonly steps = computed<{ key: string; sub: string; state: StepState }[]>(() => {
    const s = this.status();
    const dep = this.kind() === 'deposit';
    const idx = dep
      ? (s === 'CONFIRMED' || s === 'SUCCEEDED' ? 3 : 1)
      : (s === 'CONFIRMED' ? 3 : s === 'SENT' || s === 'UNKNOWN' ? 1 : 0);
    const failed = s === 'FAILED';
    const keys = dep
      ? [['d1', 'd1Sub'], ['d2', this.phone() ? 'd2SubPhone' : 'd2Sub'], ['d3', 'd3Sub']]
      : [['p1', 'p1Sub'], ['p2', 'p2Sub'], ['p3', 'p3Sub']];
    const failAt = dep ? 1 : 1;
    return keys.map(([key, sub], i) => ({
      key, sub,
      state: failed ? (i < failAt ? 'done' : i === failAt ? 'failed' : 'todo')
        : i < idx ? 'done' : i === idx ? 'active' : 'todo'
    }));
  });

  constructor() {
    const id = setInterval(() => {
      const s = this.status();
      if (s !== this.lastStatus) { this.lastStatus = s; this.since.set(Date.now()); }
      this.now.set(Date.now());
      const cur = this.shown();
      const tgt = this.target();
      const next = Math.abs(tgt - cur) < .15 ? tgt : cur + (tgt - cur) * .12;
      if (next !== cur) { this.shown.set(next); }
    }, 60);
    inject(DestroyRef).onDestroy(() => clearInterval(id));
  }

  /** Point de départ de l'anneau : 0 % pour un dépôt, 100 % pour un retrait. */
  ngOnInit(): void { this.shown.set(this.kind() === 'deposit' ? 0 : 100); }

  round(v: number): number { return Math.round(v); }
}
