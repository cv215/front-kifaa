import { Component, input } from '@angular/core';

let seq = 0;

/**
 * Logo KIFAA : un « K » dans un bouclier.
 * - le bouclier : la protection de l'argent (séquestre) ;
 * - la barre verticale : KIFAA, le tiers de confiance ;
 * - les deux branches : le client et le fournisseur ;
 * - la pièce dorée validée à leur jonction : l'argent gardé au milieu jusqu'à la confirmation.
 */
@Component({
  selector: 'kf-logo',
  template: `
    <svg viewBox="0 0 64 64" [attr.width]="size()" [attr.height]="size()" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient [attr.id]="id + 's'" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#24467f"/><stop offset="1" stop-color="#07152e"/></linearGradient>
        <linearGradient [attr.id]="id + 'g'" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f6e7b4"/><stop offset=".55" stop-color="#d4af37"/><stop offset="1" stop-color="#a8862a"/></linearGradient>
      </defs>
      <path d="M32 2.5 6.5 11.5v18.2c0 16.4 10.8 28 25.5 31.8 14.7-3.8 25.5-15.4 25.5-31.8V11.5L32 2.5z" [attr.fill]="'url(#' + id + 's)'"/>
      <path d="M32 6.6 10.4 14.3v15.4c0 14.2 9.2 24.3 21.6 27.7 12.4-3.4 21.6-13.5 21.6-27.7V14.3L32 6.6z" fill="none" [attr.stroke]="'url(#' + id + 'g)'" stroke-width="1.6" opacity=".9"/>
      <rect x="19.5" y="17" width="6.6" height="30" rx="3.3" fill="#fff"/>
      <path d="M30.5 31.2 42.4 18.6" stroke="#fff" stroke-width="6.4" stroke-linecap="round"/>
      <path d="M30.5 32.8 43 46" stroke="#fff" stroke-width="6.4" stroke-linecap="round"/>
      <circle cx="30.2" cy="32" r="5.6" [attr.fill]="'url(#' + id + 'g)'" stroke="#0b1f42" stroke-width="1.8"/>
      <path d="M28 32.1l1.6 1.6 3-3.2" fill="none" stroke="#0b1f42" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>
  `,
  styles: `:host { display: inline-flex; flex: none; line-height: 0; filter: drop-shadow(0 4px 8px rgba(7, 21, 46, .28)); }`
})
export class Logo {
  readonly size = input(40);
  readonly id = 'kfl' + (++seq);
}
