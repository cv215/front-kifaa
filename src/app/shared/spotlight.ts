import { Directive, ElementRef, inject } from '@angular/core';
import { TouchFocusDirective } from './touch-motion';

/**
 * Halo lumineux qui suit la souris sur une carte (classe .spot-card, styles dans styles.css).
 * Met à jour --sx / --sy directement sur l'élément (sans détection de changement).
 * Sur écran tactile, la carte s'illumine quand elle passe au centre de l'écran (classe t-focus) et au toucher.
 */
@Directive({
  selector: '[kfSpotlight]',
  hostDirectives: [TouchFocusDirective],
  host: { class: 'spot-card', '(pointermove)': 'move($event)', '(pointerdown)': 'move($event)' }
})
export class SpotlightDirective {
  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef);

  move(e: PointerEvent): void {
    const node = this.el.nativeElement;
    const r = node.getBoundingClientRect();
    node.style.setProperty('--sx', `${e.clientX - r.left}px`);
    node.style.setProperty('--sy', `${e.clientY - r.top}px`);
  }
}
