import { Directive, ElementRef, OnDestroy, afterNextRender, inject, input } from '@angular/core';

/**
 * Apparition au défilement : l'élément reçoit la classe « rv-in » quand il entre dans l'écran.
 * Variantes : kfReveal="up" (défaut) | "left" | "right" | "zoom". Délai : [rvDelay]="ms" (cascade).
 * Les styles sont dans styles.css ([data-rv]). Sans IntersectionObserver ou avec « réduire les animations »,
 * l'élément est affiché directement.
 */
@Directive({
  selector: '[kfReveal]',
  host: {
    '[attr.data-rv]': 'kfReveal() || "up"',
    '[style.--rd]': 'rvDelay() + "ms"'
  }
})
export class RevealDirective implements OnDestroy {
  readonly kfReveal = input<'' | 'up' | 'left' | 'right' | 'zoom'>('');
  readonly rvDelay = input(0);
  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef);
  private observer?: IntersectionObserver;

  constructor() {
    afterNextRender(() => {
      const node = this.el.nativeElement;
      const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      if (reduced || typeof IntersectionObserver === 'undefined') { node.classList.add('rv-in'); return; }
      this.observer = new IntersectionObserver(entries => {
        for (const e of entries) {
          // Visible, ou déjà dépassé (saut direct en bas de page, ancre) : on affiche.
          if (e.isIntersecting || e.boundingClientRect.bottom < 0) { node.classList.add('rv-in'); this.observer?.disconnect(); }
        }
      }, { threshold: [0, 0.12], rootMargin: '0px 0px -8% 0px' });
      this.observer.observe(node);
    });
  }

  ngOnDestroy(): void { this.observer?.disconnect(); }
}
