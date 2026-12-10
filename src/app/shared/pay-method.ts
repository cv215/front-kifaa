import { ChangeDetectionStrategy, Component, ElementRef, computed, input, model, signal } from '@angular/core';
import { TranslatePipe } from './pipes';
import { IconComponent } from './icon';

/**
 * Logos officiels des moyens de paiement (public/img/pay), repris tels quels des fichiers publiés sur
 * Wikimedia Commons (MTN, Orange Money, Visa, Mastercard). Aucun logo n'est redessiné : un moyen sans logo
 * officiel (virement, bac à sable) est représenté par une icône neutre.
 */
const LOGOS: Record<string, string[]> = {
  MTN_MOMO: ['mtn.svg'],
  ORANGE_MONEY: ['orange-money.svg'],
  CARD: ['visa.svg', 'mastercard.svg']
};
const ICONS: Record<string, string> = { BANK_TRANSFER: 'building', SANDBOX: 'sparkle' };

export function payLogos(method: string): string[] {
  return (LOGOS[method] ?? []).map(f => '/img/pay/' + f);
}

/** Logo d'un moyen de paiement, sur un badge blanc. Décoratif : le nom du moyen est toujours écrit à côté. */
@Component({
  selector: 'kf-pay-logo',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent],
  template: `
    @for (s of srcs(); track s) { <img [src]="s" alt="" loading="lazy" decoding="async" /> }
    @empty { <kf-icon [name]="icon()" [size]="iconSize()" /> }
  `,
  styles: [`
    :host { display: inline-flex !important; align-items: center; justify-content: center; gap: 3px; flex: none; box-sizing: border-box;
      overflow: hidden; border-radius: 10px; background: #fff; color: #1d4a57; line-height: 0;
      box-shadow: 0 0 0 1px rgba(16, 45, 54, .1), 0 4px 10px -6px rgba(16, 45, 54, .35); }
    img { display: block; min-width: 0; max-width: 100%; max-height: 100%; height: 100%; width: auto; object-fit: contain; flex: 0 1 auto; }
    :host([data-m="CARD"]) img { flex: 1 1 0; }
  `],
  host: {
    '[attr.data-m]': 'method()',
    '[style.width.px]': 'width()',
    '[style.height.px]': 'size()',
    '[style.border-radius.px]': 'radius()',
    '[style.padding]': 'pad()'
  }
})
export class PayLogoComponent {
  readonly method = input.required<string>();
  /** Hauteur du badge, en pixels ; la largeur suit (format carte). */
  readonly size = input(36);
  readonly srcs = computed(() => payLogos(this.method()));
  readonly icon = computed(() => ICONS[this.method()] ?? 'wallet');
  readonly width = computed(() => Math.round(this.size() * 1.45));
  readonly radius = computed(() => Math.max(6, Math.round(this.size() * .24)));
  readonly iconSize = computed(() => Math.round(this.size() * .55));
  /** Marge intérieure en pixels (un pourcentage serait calculé sur la largeur du parent). */
  readonly pad = computed(() => {
    const s = this.size();
    return this.method() === 'CARD' ? `${Math.round(s * .2)}px ${Math.round(s * .1)}px` : `${Math.round(s * .12)}px ${Math.round(s * .14)}px`;
  });
}

/**
 * Liste déroulante des moyens de paiement : chaque option montre le logo officiel, le nom et une précision.
 * Bouton + liste (motif « listbox ») : flèches, Entrée, Échap, saisie de la première lettre ; un clic ailleurs la ferme.
 * Les moyens indisponibles restent visibles mais ne peuvent pas être choisis (« Bientôt disponible »).
 */
@Component({
  selector: 'kf-method-select',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TranslatePipe, PayLogoComponent, IconComponent],
  template: `
    <button type="button" class="ms-btn" [id]="inputId()" [class.open]="open()" [class.empty]="!value()" [disabled]="disabled()"
            aria-haspopup="listbox" [attr.aria-expanded]="open()" [attr.aria-controls]="inputId() + '-list'"
            [attr.aria-describedby]="describedBy() || null" [attr.data-m]="value() || null"
            (click)="toggle()" (keydown)="btnKey($event)">
      @if (value()) {
        @if (icons(); as ic) { <span class="ms-ico"><kf-icon [name]="ic[value()] || 'box'" [size]="20" /></span> }
        @else { <kf-pay-logo [method]="value()" [size]="34" /> }
        <span class="ms-txt" [class.wrap]="wrap()"><strong>{{ labelKey() + value() | t }}</strong>
          @if (soon(value())) { <small class="soon">{{ 'payment.soon' | t }}</small> } @else { <small>{{ tagKey() + value() | t }}</small> }</span>
      } @else {
        <span class="ms-ph"><kf-icon [name]="phIcon()" [size]="18" /></span>
        <span class="ms-txt"><strong class="ph">{{ placeholder() | t }}</strong></span>
      }
      <kf-icon class="ms-chev" name="chevronDown" [size]="18" />
    </button>
    @if (open()) {
      <ul class="ms-list" role="listbox" [id]="inputId() + '-list'" tabindex="-1" [attr.aria-label]="label() | t"
          [attr.aria-activedescendant]="inputId() + '-o' + active()" (keydown)="listKey($event)">
        @for (m of methods(); track m; let i = $index) {
          <li role="option" class="ms-opt" [id]="inputId() + '-o' + i" [attr.data-m]="m"
              [class.active]="active() === i" [class.on]="value() === m" [class.off]="isOff(m)"
              [attr.aria-selected]="value() === m" [attr.aria-disabled]="isOff(m) || null"
              (mouseenter)="active.set(i)" (mousedown)="$event.preventDefault()" (click)="pick(i)">
            @if (icons(); as ic) { <span class="ms-ico"><kf-icon [name]="ic[m] || 'box'" [size]="20" /></span> }
            @else { <kf-pay-logo [method]="m" [size]="36" /> }
            <span class="ms-txt" [class.wrap]="wrap()"><strong>{{ labelKey() + m | t }}</strong>
              @if (soon(m)) { <small class="soon">{{ 'payment.soon' | t }}</small> } @else { <small>{{ tagKey() + m | t }}</small> }</span>
            @if (value() === m) { <kf-icon class="ms-check" name="check" [size]="18" /> }
          </li>
        }
      </ul>
    }
  `,
  styles: [`
    :host { display: block; position: relative; }
    .ms-btn { width: 100%; display: flex; align-items: center; gap: .75rem; min-height: 58px; padding: .55rem .8rem .55rem .6rem;
      border: 1.5px solid var(--line); border-radius: 14px; background: var(--surface); color: var(--ink-900); font: inherit;
      text-align: left; cursor: pointer; transition: border-color .15s, box-shadow .15s; }
    .ms-btn:hover:not(:disabled) { border-color: color-mix(in srgb, var(--brand) 45%, var(--line)); }
    .ms-btn:focus-visible, .ms-btn.open { outline: none; border-color: var(--brand);
      box-shadow: 0 0 0 3px color-mix(in srgb, var(--brand) 18%, transparent); }
    .ms-btn:disabled { opacity: .6; cursor: default; }
    .ms-ph { width: 49px; height: 34px; border-radius: 9px; display: grid; place-items: center; flex: none;
      background: var(--bg); color: var(--ink-600); border: 1px dashed var(--line); }
    .ms-txt { display: flex; flex-direction: column; min-width: 0; flex: 1; }
    .ms-txt strong { font-size: .93rem; font-weight: 700; line-height: 1.25; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .ms-txt strong.ph { font-weight: 600; color: var(--ink-600); }
    .ms-txt small { font-size: .75rem; color: var(--ink-600); margin-top: .1rem; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .ms-ico { width: 42px; height: 38px; border-radius: 10px; display: grid; place-items: center; flex: none;
      background: color-mix(in srgb, var(--brand) 10%, var(--surface)); color: var(--brand); }
    .ms-opt.on .ms-ico, .ms-btn .ms-ico { background: var(--brand); color: #fff; }
    .ms-txt.wrap strong, .ms-txt.wrap small { white-space: normal; overflow: visible; }
    .ms-txt.wrap small { line-height: 1.35; }
    .ms-chev { color: var(--ink-600); transition: rotate .2s; flex: none; }
    .ms-btn.open .ms-chev { rotate: 180deg; }
    .ms-list { position: absolute; z-index: 30; left: 0; right: 0; top: calc(100% + 6px); margin: 0; padding: .35rem; list-style: none;
      background: var(--surface); border: 1px solid var(--line); border-radius: 14px; outline: none;
      box-shadow: 0 22px 44px -18px rgba(10, 30, 40, .45), 0 2px 6px rgba(10, 30, 40, .08);
      animation: ms-in .16s ease-out; }
    @keyframes ms-in { from { opacity: 0; translate: 0 -4px; } }
    .ms-opt { display: flex; align-items: center; gap: .75rem; padding: .55rem .6rem; border-radius: 10px; cursor: pointer; }
    .ms-opt.active { background: color-mix(in srgb, var(--brand) 8%, var(--surface)); }
    .ms-opt.on strong { color: var(--brand); }
    .ms-opt.off { cursor: not-allowed; }
    .ms-opt.off kf-pay-logo { filter: grayscale(1); opacity: .55; }
    .ms-opt.off strong { color: var(--ink-600); }
    .ms-check { color: var(--brand); flex: none; }
    .soon { align-self: flex-start; margin-top: .2rem !important; padding: .08rem .5rem; border-radius: 999px; background: var(--line);
      color: var(--ink-700, var(--ink-900)) !important; font-weight: 700; font-size: .66rem !important; text-transform: uppercase; letter-spacing: .04em; }
    @media (prefers-reduced-motion: reduce) { .ms-list { animation: none; } .ms-chev { transition: none; } }
  `],
  host: { '(document:pointerdown)': 'outside($event)' }
})
export class MethodSelectComponent {
  readonly methods = input.required<string[]>();
  readonly value = model<string>('');
  readonly unavailable = input<string[]>([]);
  /** Moyens encore indisponibles mais sélectionnables pour découvrir leur formulaire (la validation reste bloquée). */
  readonly previewable = input<string[]>([]);
  readonly disabled = input(false);
  readonly inputId = input('pay-method');
  readonly label = input('payment.method');
  readonly placeholder = input('payment.choose');
  readonly describedBy = input('');
  /** Clés de traduction du nom et de la précision de chaque option (par défaut : moyens de paiement). */
  readonly labelKey = input('payment.methods.');
  readonly tagKey = input('payment.tag.');
  /** Icône par option : remplace le logo de paiement (ex. modes de livraison). */
  readonly icons = input<Record<string, string> | null>(null);
  readonly phIcon = input('wallet');
  /** Précisions longues : sur plusieurs lignes au lieu d'être coupées. */
  readonly wrap = input(false);

  readonly open = signal(false);
  readonly active = signal(0);

  constructor(private readonly host: ElementRef<HTMLElement>) {}

  isOff(m: string): boolean { return this.unavailable().includes(m) && !this.previewable().includes(m); }
  soon(m: string): boolean { return this.unavailable().includes(m); }

  toggle(): void { this.open() ? this.close(true) : this.show(); }

  private show(): void {
    const list = this.methods();
    const cur = list.indexOf(this.value());
    this.active.set(cur >= 0 ? cur : Math.max(0, list.findIndex(m => !this.isOff(m))));
    this.open.set(true);
    setTimeout(() => this.host.nativeElement.querySelector<HTMLElement>('.ms-list')?.focus());
  }

  close(focusBtn: boolean): void {
    this.open.set(false);
    if (focusBtn) { queueMicrotask(() => this.host.nativeElement.querySelector<HTMLElement>('.ms-btn')?.focus()); }
  }

  pick(i: number): void {
    const m = this.methods()[i];
    if (!m || this.isOff(m)) { return; }
    this.value.set(m);
    this.close(true);
  }

  outside(ev: Event): void {
    if (this.open() && !this.host.nativeElement.contains(ev.target as Node)) { this.close(false); }
  }

  btnKey(ev: KeyboardEvent): void {
    if (this.open() && ev.key !== 'Tab') { this.listKey(ev); return; }
    if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') { ev.preventDefault(); this.show(); }
  }

  listKey(ev: KeyboardEvent): void {
    const list = this.methods();
    const move = (step: number) => {
      let i = this.active();
      for (let k = 0; k < list.length; k++) {
        i = (i + step + list.length) % list.length;
        if (!this.isOff(list[i])) { break; }
      }
      this.active.set(i);
    };
    switch (ev.key) {
      case 'ArrowDown': ev.preventDefault(); move(1); break;
      case 'ArrowUp': ev.preventDefault(); move(-1); break;
      case 'Home': ev.preventDefault(); this.active.set(-1); move(1); break;
      case 'End': ev.preventDefault(); this.active.set(list.length); move(-1); break;
      case 'Enter': case ' ': ev.preventDefault(); this.pick(this.active()); break;
      case 'Escape': ev.preventDefault(); this.close(true); break;
      case 'Tab': this.close(false); break;
      default:
        if (ev.key.length === 1) {
          const ch = ev.key.toLowerCase();
          const els = this.host.nativeElement.querySelectorAll<HTMLElement>('.ms-opt strong');
          const hit = Array.from(els).findIndex((e, i) => !this.isOff(list[i]) && (e.textContent ?? '').trim().toLowerCase().startsWith(ch));
          if (hit >= 0) { this.active.set(hit); }
        }
    }
  }
}

/**
 * Choix du moyen de paiement en tuiles (logo + nom + précision), utilisé au paiement d'un achat.
 * Groupe de boutons radio : flèches du clavier pour changer, Tab pour sortir.
 */
@Component({
  selector: 'kf-pay-methods',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TranslatePipe, PayLogoComponent],
  template: `
    <div class="tiles" role="radiogroup" [attr.aria-label]="label() | t" [class.compact]="compact()">
      @for (m of methods(); track m; let i = $index) {
        <button type="button" role="radio" class="tile" [class.on]="value() === m" [attr.aria-checked]="value() === m"
                [class.off]="isOff(m)"
                [attr.tabindex]="value() === m || (!value() && i === 0) ? 0 : -1" [disabled]="disabled() || isOff(m)"
                (click)="value.set(m)" (keydown)="key($event, i)">
          <kf-pay-logo [method]="m" [size]="compact() ? 30 : 34" />
          <span class="txt"><strong>{{ 'payment.methods.' + m | t }}</strong>
            @if (isOff(m)) { <small class="soon">{{ 'payment.soon' | t }}</small> }
            @else if (!compact()) { <small>{{ 'payment.tag.' + m | t }}</small> }</span>
          <span class="dot" aria-hidden="true"></span>
        </button>
      }
    </div>
  `,
  styles: [`
    :host { display: block; }
    .tiles { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 230px), 1fr)); gap: .6rem; }
    .tile { position: relative; display: flex; align-items: center; gap: .75rem; padding: .8rem .9rem; min-height: 64px; text-align: left;
      border: 1.5px solid var(--line); border-radius: 14px; background: var(--surface); color: var(--ink-900); cursor: pointer;
      transition: border-color .15s, box-shadow .15s, transform .15s; font: inherit; }
    .tile:hover:not(:disabled) { border-color: color-mix(in srgb, var(--brand) 45%, var(--line)); transform: translateY(-1px); }
    .tile:focus-visible { outline: 3px solid color-mix(in srgb, var(--brand) 35%, transparent); outline-offset: 2px; }
    .tile.on { border-color: var(--brand); background: color-mix(in srgb, var(--brand) 6%, var(--surface));
      box-shadow: 0 0 0 3px color-mix(in srgb, var(--brand) 14%, transparent); }
    .tile:disabled { opacity: .55; cursor: default; }
    .txt { display: flex; flex-direction: column; min-width: 0; flex: 1; }
    .txt strong { font-size: .9rem; font-weight: 700; line-height: 1.25; }
    .txt small { font-size: .74rem; color: var(--ink-600); margin-top: .1rem; }
    .dot { width: 18px; height: 18px; border-radius: 50%; border: 2px solid var(--line); flex: none; display: grid; place-items: center; }
    .tile.on .dot { border-color: var(--brand); background: radial-gradient(circle, var(--brand) 0 4px, transparent 4.5px); }
    .compact .tile { min-height: 54px; padding: .6rem .75rem; }
    .tile.off { opacity: 1; filter: grayscale(.9); background: var(--bg); }
    .tile.off kf-pay-logo { opacity: .55; }
    .soon { display: inline-block; align-self: flex-start; margin-top: .25rem !important; padding: .1rem .5rem; border-radius: 999px;
      background: var(--line); color: var(--ink-700, var(--ink-900)) !important; font-weight: 700; font-size: .68rem !important; text-transform: uppercase; letter-spacing: .04em; }
  `]
})
export class PayMethodsComponent {
  readonly methods = input.required<string[]>();
  readonly value = model<string>('');
  readonly label = input('payment.method');
  readonly compact = input(false);
  readonly disabled = input(false);
  /** Moyens affichés mais pas encore ouverts (aucun prestataire configuré) : grisés, « Bientôt disponible ». */
  readonly unavailable = input<string[]>([]);

  isOff(m: string): boolean { return this.unavailable().includes(m); }

  constructor(private readonly host: ElementRef<HTMLElement>) {}

  key(ev: KeyboardEvent, i: number): void {
    const step = ev.key === 'ArrowRight' || ev.key === 'ArrowDown' ? 1 : ev.key === 'ArrowLeft' || ev.key === 'ArrowUp' ? -1 : 0;
    if (!step) { return; }
    ev.preventDefault();
    const list = this.methods();
    let next = i;
    for (let k = 0; k < list.length; k++) {
      next = (next + step + list.length) % list.length;
      if (!this.isOff(list[next])) { break; }
    }
    this.value.set(list[next]);
    queueMicrotask(() => (this.host.nativeElement.querySelectorAll<HTMLButtonElement>('.tile')[next])?.focus());
  }
}
