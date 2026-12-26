import { Component, ElementRef, effect, input, output, viewChild } from '@angular/core';
import { IconComponent } from './icon';

/**
 * Fenêtre de confirmation (élément <dialog> natif : focus piégé, touche Échap, fond assombri).
 * Le contenu est projeté ; « Confirmer » peut être désactivé (ex. suppression impossible).
 */
@Component({
  selector: 'kf-confirm-dialog',
  imports: [IconComponent],
  template: `
    <dialog #dlg class="cdlg" [class.danger]="tone() === 'danger'" [attr.aria-labelledby]="'cdlg-' + uid"
            (cancel)="$event.preventDefault(); cancelled.emit()" (click)="backdrop($event)">
      <div class="inner">
        <span class="ico"><kf-icon [name]="icon()" [size]="22" [stroke]="2" /></span>
        <h2 [id]="'cdlg-' + uid">{{ heading() }}</h2>
        <div class="body"><ng-content /></div>
        <div class="actions">
          <button type="button" class="btn btn-outline-primary" (click)="cancelled.emit()" [disabled]="busy()">{{ cancelLabel() }}</button>
          @if (!hideConfirm()) {
          <button type="button" class="btn" [class.btn-danger]="tone() === 'danger'" [class.btn-primary]="tone() !== 'danger'"
                  (click)="confirmed.emit()" [disabled]="busy() || confirmDisabled()">{{ confirmLabel() }}</button>
          }
        </div>
      </div>
    </dialog>
  `,
  styles: `
    .cdlg { border: 0; padding: 0; border-radius: 18px; max-width: min(460px, calc(100vw - 2rem)); width: 100%;
      background: var(--surface); color: var(--ink-900, inherit); box-shadow: 0 24px 60px rgba(33, 37, 41, .28); }
    .cdlg::backdrop { background: rgba(33, 37, 41, .55); -webkit-backdrop-filter: blur(3px); backdrop-filter: blur(3px); }
    .cdlg[open] { animation: cdlg-in .18s ease-out; }
    @keyframes cdlg-in { from { opacity: 0; transform: translateY(8px) scale(.98); } }
    @media (prefers-reduced-motion: reduce) { .cdlg[open] { animation: none; } }
    .inner { padding: 1.5rem 1.5rem 1.25rem; }
    .ico { width: 44px; height: 44px; border-radius: 12px; display: grid; place-items: center; margin-bottom: .8rem;
      color: var(--brand); background: color-mix(in srgb, var(--brand) 12%, transparent); }
    .danger .ico { color: var(--red-700, #dc3545); background: color-mix(in srgb, var(--red-700, #dc3545) 12%, transparent); }
    h2 { margin: 0 0 .5rem; font-size: 1.2rem; }
    .body { color: var(--ink-600); font-size: .93rem; line-height: 1.5; }
    .actions { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: .6rem; margin-top: 1.3rem; }
    @media (max-width: 480px) { .actions .btn { flex: 1 1 100%; } .actions { flex-direction: column-reverse; } }
  `
})
export class ConfirmDialogComponent {
  private static seq = 0;
  readonly uid = ++ConfirmDialogComponent.seq;
  readonly open = input(false);
  readonly heading = input.required<string>();
  readonly confirmLabel = input.required<string>();
  readonly cancelLabel = input.required<string>();
  readonly tone = input<'danger' | 'primary'>('primary');
  readonly icon = input('alert');
  readonly busy = input(false);
  readonly confirmDisabled = input(false);
  /** Action impossible : seul le bouton d'annulation (ex. « Fermer ») reste. */
  readonly hideConfirm = input(false);
  readonly confirmed = output<void>();
  readonly cancelled = output<void>();
  private readonly dlg = viewChild.required<ElementRef<HTMLDialogElement>>('dlg');

  constructor() {
    effect(() => {
      const d = this.dlg().nativeElement;
      if (this.open() && !d.open) {
        d.showModal();
      } else if (!this.open() && d.open) {
        d.close();
      }
    });
  }

  /** Clic sur le fond (hors du cadre) = annuler. */
  backdrop(e: MouseEvent): void {
    if (e.target === this.dlg().nativeElement && !this.busy()) {
      this.cancelled.emit();
    }
  }
}
