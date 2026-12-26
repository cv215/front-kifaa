import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { TranslatePipe } from './pipes';
import { IconComponent } from './icon';

export type CardBrand = 'VISA' | 'MASTERCARD' | 'OTHER' | '';

/** Réseau de la carte d'après ses premiers chiffres (seuls Visa et Mastercard sont acceptés). */
export function cardBrand(digits: string): CardBrand {
  if (!digits) { return ''; }
  if (/^4/.test(digits)) { return 'VISA'; }
  if (/^(5[1-5]|2(2[2-9]|[3-6][0-9]|7[01]|720))/.test(digits)) { return 'MASTERCARD'; }
  return digits.length >= 2 ? 'OTHER' : '';
}

/** Clé de Luhn : détecte les fautes de frappe dans un numéro de carte. */
export function luhnOk(digits: string): boolean {
  let sum = 0;
  for (let i = 0; i < digits.length; i++) {
    let d = Number(digits[digits.length - 1 - i]);
    if (i % 2 === 1) { d *= 2; if (d > 9) { d -= 9; } }
    sum += d;
  }
  return digits.length > 0 && sum % 10 === 0;
}

/**
 * Formulaire de carte bancaire complet, avec aperçu de la carte.
 * - mode « charge » (dépôt : la carte est débitée) : numéro, titulaire, date d'expiration et cryptogramme (CVV).
 * - mode « payout » (retrait : la carte reçoit l'argent) : numéro, titulaire, date d'expiration. Le CVV n'est
 *   jamais demandé pour envoyer de l'argent sur une carte.
 * Les valeurs restent dans le composant ; le cryptogramme n'est jamais exposé au reste de l'application.
 */
@Component({
  selector: 'kf-card-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TranslatePipe, IconComponent],
  template: `
    <div class="cf">
      <div class="scene" aria-hidden="true">
        <div class="card3d" [class.flip]="flipped()">
          <div class="face front" [attr.data-b]="brand()">
            <div class="row1">
              <span class="chip"><i></i><i></i><i></i></span>
              <span class="brand">
                @if (brand() === 'VISA') { <img src="/img/pay/visa.svg" alt="" /> }
                @else if (brand() === 'MASTERCARD') { <img src="/img/pay/mastercard.svg" alt="" /> }
              </span>
            </div>
            <div class="pan">{{ panPreview() }}</div>
            <div class="row3">
              <span class="col grow"><small>{{ 'card.holderShort' | t }}</small><b>{{ holder().trim() ? holder().toUpperCase() : ('card.holderPh' | t) }}</b></span>
              <span class="col"><small>{{ 'card.expShort' | t }}</small><b>{{ exp() || 'MM/AA' }}</b></span>
            </div>
          </div>
          <div class="face back">
            <div class="strip"></div>
            <div class="sig"><span></span><b>{{ cvv() ? '•'.repeat(cvv().length) : '•••' }}</b></div>
            <small class="back-note">{{ 'card.cvvWhere' | t }}</small>
          </div>
        </div>
      </div>

      <div class="fields">
        <div class="f full">
          <label [for]="uid() + '-n'">{{ 'card.number' | t }}</label>
          <div class="in-wrap">
            <input [id]="uid() + '-n'" type="text" inputmode="numeric" autocomplete="cc-number" maxlength="23" placeholder="0000 0000 0000 0000"
                   [value]="numberFmt()" (input)="onNumber($event)" (blur)="touch('n')"
                   [attr.aria-invalid]="!!err('n')" [attr.aria-describedby]="err('n') ? uid() + '-ne' : null">
            @if (brand() === 'VISA' || brand() === 'MASTERCARD') {
              <span class="in-brand"><img [src]="brand() === 'VISA' ? '/img/pay/visa.svg' : '/img/pay/mastercard.svg'" alt="" /></span>
            }
          </div>
          @if (err('n'); as e) { <span class="ferr" [id]="uid() + '-ne'" role="alert">{{ e | t }}</span> }
        </div>
        <div class="f full">
          <label [for]="uid() + '-h'">{{ 'card.holder' | t }}</label>
          <input [id]="uid() + '-h'" type="text" autocomplete="cc-name" maxlength="50" [placeholder]="'card.holderPh' | t"
                 [value]="holder()" (input)="onHolder($event)" (blur)="touch('h')"
                 [attr.aria-invalid]="!!err('h')" [attr.aria-describedby]="err('h') ? uid() + '-he' : null">
          @if (err('h'); as e) { <span class="ferr" [id]="uid() + '-he'" role="alert">{{ e | t }}</span> }
        </div>
        <div class="f">
          <label [for]="uid() + '-e'">{{ 'card.expiry' | t }}</label>
          <input [id]="uid() + '-e'" type="text" inputmode="numeric" autocomplete="cc-exp" maxlength="5" placeholder="MM/AA"
                 [value]="exp()" (input)="onExp($event)" (blur)="touch('e')"
                 [attr.aria-invalid]="!!err('e')" [attr.aria-describedby]="err('e') ? uid() + '-ee' : null">
          @if (err('e'); as e) { <span class="ferr" [id]="uid() + '-ee'" role="alert">{{ e | t }}</span> }
        </div>
        @if (mode() === 'charge') {
          <div class="f">
            <label [for]="uid() + '-c'">{{ 'card.cvv' | t }}</label>
            <input [id]="uid() + '-c'" type="password" inputmode="numeric" autocomplete="cc-csc" maxlength="3" placeholder="•••"
                   [value]="cvv()" (input)="onCvv($event)" (focus)="flipped.set(true)" (blur)="flipped.set(false); touch('c')"
                   [attr.aria-invalid]="!!err('c')" [attr.aria-describedby]="uid() + '-ch'">
            <span class="fhint" [id]="uid() + '-ch'">{{ (err('c') || 'card.cvvHint') | t }}</span>
          </div>
        } @else {
          <p class="f nocvv"><kf-icon name="shield" [size]="15" />{{ 'card.noCvvPayout' | t }}</p>
        }
      </div>
    </div>
  `,
  styles: [`
    :host { display: block; }
    .cf { display: grid; gap: 1rem; }
    .scene { perspective: 1100px; display: flex; justify-content: center; }
    .card3d { position: relative; width: min(100%, 340px); aspect-ratio: 1.586; transform-style: preserve-3d;
      transition: transform .6s cubic-bezier(.2, .8, .2, 1); }
    .card3d.flip { transform: rotateY(180deg); }
    .face { position: absolute; inset: 0; border-radius: 16px; padding: 1.1rem 1.2rem; color: #fff; backface-visibility: hidden;
      display: flex; flex-direction: column; justify-content: space-between; overflow: hidden;
      box-shadow: 0 22px 40px -22px rgba(33, 37, 41, .75), inset 0 0 0 1px rgba(255, 255, 255, .08);
      background: radial-gradient(120% 120% at 100% 0%, rgba(125, 147, 189, .35), transparent 55%), linear-gradient(135deg, #055160, #212529 70%); }
    .front[data-b="VISA"] { background: radial-gradient(120% 120% at 100% 0%, rgba(125, 147, 189, .4), transparent 55%), linear-gradient(135deg, #102a56, #0b1f42 75%); }
    .front[data-b="MASTERCARD"] { background: radial-gradient(120% 120% at 100% 0%, rgba(253, 126, 20, .35), transparent 55%), linear-gradient(135deg, #212529, #212529 75%); }
    .row1 { display: flex; align-items: center; gap: .6rem; }
    .chip { width: 40px; height: 30px; border-radius: 6px; background: linear-gradient(135deg, #e8cd78, #d4af37); display: grid; gap: 3px; padding: 5px; box-sizing: border-box; }
    .chip i { display: block; border-radius: 2px; background: rgba(102, 77, 3, .25); }
    .brand { margin-left: auto; height: 30px; min-width: 52px; display: flex; justify-content: flex-end; }
    .brand img { height: 100%; width: auto; max-width: 70px; padding: 4px 6px; box-sizing: border-box; border-radius: 6px; background: #fff; }
    .pan { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: clamp(1rem, 4.6vw, 1.32rem); letter-spacing: .08em;
      text-shadow: 0 1px 2px rgba(0, 0, 0, .4); white-space: nowrap; }
    .row3 { display: flex; gap: 1rem; align-items: flex-end; }
    .col { display: flex; flex-direction: column; min-width: 0; }
    .col.grow { flex: 1; }
    .col small { font-size: .58rem; letter-spacing: .1em; text-transform: uppercase; opacity: .7; }
    .col b { font-size: .86rem; font-weight: 600; letter-spacing: .05em; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .back { transform: rotateY(180deg); padding: 1.1rem 0; justify-content: flex-start; gap: 1rem; }
    .strip { height: 40px; background: #212529; }
    .sig { display: flex; align-items: center; margin: 0 1.2rem; height: 36px; border-radius: 4px; overflow: hidden;
      background: repeating-linear-gradient(135deg, #f8f9fa 0 6px, #dee2e6 6px 12px); }
    .sig span { flex: 1; }
    .sig b { background: #fff; color: #212529; height: 100%; display: grid; place-items: center; padding: 0 .8rem; font-family: ui-monospace, monospace; letter-spacing: .15em;
      outline: 2px solid #dc3545; outline-offset: -2px; }
    .back-note { margin: 0 1.2rem; font-size: .68rem; opacity: .75; }
    .fields { display: grid; grid-template-columns: 1fr 1fr; gap: .75rem .8rem; }
    .f { display: flex; flex-direction: column; gap: .3rem; min-width: 0; margin: 0; }
    .f.full { grid-column: 1 / -1; }
    .f label { font-size: .8rem; font-weight: 600; color: var(--ink-700, var(--ink-900)); }
    .f input { margin: 0; font-variant-numeric: tabular-nums; font-size: 1rem; }
    .f input[aria-invalid="true"] { border-color: var(--red-600, #dc3545); }
    .in-wrap { position: relative; }
    .in-wrap input { padding-right: 4.2rem; letter-spacing: .04em; font-weight: 600; }
    .in-brand { position: absolute; right: .55rem; top: 50%; translate: 0 -50%; height: 26px; padding: 3px 6px; box-sizing: border-box; border-radius: 6px;
      background: #fff; box-shadow: 0 0 0 1px rgba(33, 37, 41, .12); display: flex; }
    .in-brand img { height: 100%; width: auto; max-width: 44px; }
    .ferr { font-size: .76rem; color: var(--red-600, #dc3545); font-weight: 600; }
    .fhint { font-size: .74rem; color: var(--ink-600); }
    .f input[aria-invalid="true"] + .fhint { color: var(--red-600, #dc3545); font-weight: 600; }
    .nocvv { grid-column: 2; flex-direction: row; align-items: flex-start; gap: .4rem; align-self: end; padding: .55rem .7rem; border-radius: 10px;
      background: var(--brand-50); color: var(--ink-700, var(--ink-900)); font-size: .76rem; line-height: 1.4; }
    .nocvv kf-icon { color: var(--brand); flex: none; margin-top: .05rem; }
    @media (max-width: 420px) { .nocvv { grid-column: 1 / -1; } }
    @media (prefers-reduced-motion: reduce) { .card3d { transition: none; } }
  `]
})
export class CardFormComponent {
  /** charge : la carte est débitée (CVV demandé) ; payout : la carte reçoit l'argent (pas de CVV). */
  readonly mode = input<'charge' | 'payout'>('charge');
  readonly uid = input('card');
  /** Affiche toutes les erreurs (après une tentative de validation). */
  readonly showErrors = input(false);

  readonly digits = signal('');
  readonly holder = signal('');
  readonly exp = signal('');
  readonly cvv = signal('');
  readonly flipped = signal(false);
  private readonly touched = signal<Record<string, boolean>>({});

  readonly brand = computed(() => cardBrand(this.digits()));
  readonly numberFmt = computed(() => this.digits().replace(/(\d{4})(?=\d)/g, '$1 '));
  readonly panPreview = computed(() => {
    const d = this.digits().padEnd(16, '•');
    return d.replace(/(.{4})(?=.)/g, '$1 ');
  });

  private readonly errors = computed<Record<string, string | null>>(() => {
    const d = this.digits();
    const b = this.brand();
    let n: string | null = null;
    if (!d) { n = 'card.err.numberRequired'; }
    else if (b === 'OTHER') { n = 'card.err.brand'; }
    else if (!(b === 'VISA' ? [13, 16, 19] : [16]).includes(d.length) || !luhnOk(d)) { n = 'card.err.number'; }

    const name = this.holder().trim();
    const h = !name ? 'card.err.holderRequired' : !/^[\p{L}][\p{L} '.-]{1,49}$/u.test(name) ? 'card.err.holder' : null;

    let e: string | null = null;
    const m = /^(\d{2})\/(\d{2})$/.exec(this.exp());
    if (!this.exp()) { e = 'card.err.expiryRequired'; }
    else if (!m || Number(m[1]) < 1 || Number(m[1]) > 12) { e = 'card.err.expiry'; }
    else {
      const now = new Date();
      const y = 2000 + Number(m[2]), mo = Number(m[1]);
      const cur = now.getFullYear() * 12 + now.getMonth() + 1, val = y * 12 + mo;
      if (val < cur) { e = 'card.err.expired'; } else if (val > cur + 12 * 20) { e = 'card.err.expiry'; }
    }

    const c = this.mode() !== 'charge' ? null : !this.cvv() ? 'card.err.cvvRequired' : !/^\d{3}$/.test(this.cvv()) ? 'card.err.cvv' : null;
    return { n, h, e, c };
  });

  readonly valid = computed(() => Object.values(this.errors()).every(v => !v));

  err(k: 'n' | 'h' | 'e' | 'c'): string | null {
    return this.showErrors() || this.touched()[k] ? this.errors()[k] : null;
  }

  touch(k: string): void { this.touched.update(t => ({ ...t, [k]: true })); }

  onNumber(ev: Event): void {
    const el = ev.target as HTMLInputElement;
    this.digits.set(el.value.replace(/\D/g, '').slice(0, 19));
    el.value = this.numberFmt();
  }

  onHolder(ev: Event): void { this.holder.set((ev.target as HTMLInputElement).value.slice(0, 50)); }

  onExp(ev: Event): void {
    const el = ev.target as HTMLInputElement;
    let d = el.value.replace(/\D/g, '').slice(0, 4);
    if (d.length === 1 && Number(d) > 1) { d = '0' + d; }
    const v = d.length > 2 ? d.slice(0, 2) + '/' + d.slice(2) : d;
    this.exp.set(v);
    el.value = v;
  }

  onCvv(ev: Event): void {
    const el = ev.target as HTMLInputElement;
    const v = el.value.replace(/\D/g, '').slice(0, 3);
    this.cvv.set(v);
    el.value = v;
  }

  /** Numéro sans espaces (pour un retrait vers la carte). Le CVV n'est jamais transmis au serveur KIFAA. */
  cardNumber(): string { return this.digits(); }
  holderName(): string { return this.holder().trim(); }

  /** Efface toutes les données saisies (après une opération ou en quittant le formulaire). */
  clear(): void {
    this.digits.set(''); this.holder.set(''); this.exp.set(''); this.cvv.set(''); this.touched.set({});
  }
}
