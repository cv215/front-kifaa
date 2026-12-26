import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { OperationWatcher } from '../core/operation-watcher.service';
import { IconComponent } from './icon';
import { TranslatePipe } from './pipes';

/** Résultat des opérations (dépôt, retrait, paiement), visible depuis n'importe quelle page de l'espace utilisateur. */
@Component({
  selector: 'kf-op-toaster',
  standalone: true,
  imports: [RouterLink, IconComponent, TranslatePipe],
  template: `
    <div class="toasts" aria-live="polite" aria-atomic="false">
      @for (t of ops.toasts(); track t.id) {
        <div class="toast show" [attr.data-tone]="t.tone" [attr.role]="t.tone === 'error' ? 'alert' : 'status'">
          <span class="ic"><kf-icon [name]="t.tone === 'success' ? 'tick' : t.tone === 'error' ? 'alert' : 'clock'" [size]="18" /></span>
          <span class="tx"><strong>{{ t.title }}</strong><small>{{ t.text }}</small>
            @if (t.link) { <a [routerLink]="t.link" (click)="ops.dismiss(t.id)">{{ 'ops.see' | t }}</a> }
          </span>
          <button type="button" class="x" (click)="ops.dismiss(t.id)" [attr.aria-label]="'track.close' | t"><kf-icon name="close" [size]="14" /></button>
        </div>
      }
    </div>
  `,
  styles: [`
    .toasts { position: fixed; z-index: 1000; right: 1rem; bottom: 1rem; display: flex; flex-direction: column; gap: .6rem;
      width: min(380px, calc(100vw - 2rem)); pointer-events: none; }
    .toast { --c: #13795b; pointer-events: auto; display: flex; gap: .7rem; align-items: flex-start; padding: .85rem .9rem;
      border-radius: 14px; border: 1px solid var(--line); border-left: 4px solid var(--c); background: var(--surface);
      box-shadow: 0 18px 40px -20px rgba(0, 0, 0, .45); animation: in .28s cubic-bezier(.2, .8, .2, 1); }
    .toast[data-tone="error"] { --c: #dc3545; }
    .toast[data-tone="info"] { --c: #fd7e14; }
    .ic { flex: none; width: 30px; height: 30px; border-radius: 50%; display: grid; place-items: center; color: #fff; background: var(--c); }
    .tx { flex: 1; display: flex; flex-direction: column; gap: .15rem; min-width: 0; }
    .tx strong { font-size: .92rem; color: var(--ink-900); }
    .tx small { font-size: .82rem; color: var(--ink-600); line-height: 1.4; }
    .tx a { font-size: .8rem; font-weight: 700; color: var(--c); margin-top: .15rem; }
    .x { flex: none; width: 26px; height: 26px; border-radius: 8px; border: 0; background: transparent; color: var(--ink-600); cursor: pointer; display: grid; place-items: center; }
    .x:hover { background: var(--bg); }
    @keyframes in { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: none; } }
    @media (max-width: 560px) { .toasts { right: .5rem; left: .5rem; bottom: .5rem; width: auto; } }
    @media (prefers-reduced-motion: reduce) { .toast { animation: none; } }
  `]
})
export class OpToasterComponent {
  readonly ops = inject(OperationWatcher);
}
