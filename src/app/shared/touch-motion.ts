import { DestroyRef, Directive, ElementRef, afterNextRender, inject, signal } from '@angular/core';

/** Écran tactile sans survol (téléphone, tablette). */
export function isTouchUi(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(hover: none), (pointer: coarse)').matches;
}

function reducedMotion(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

const clamp = (v: number) => Math.max(-1, Math.min(1, v));

/**
 * Parallaxe pour écrans tactiles, en remplacement du suivi de la souris :
 *  - inclinaison de l'appareil (gyroscope) quand le navigateur la fournit sans autorisation (Android) ;
 *  - sinon, position de la section dans l'écran pendant le défilement (iOS, appareils sans capteur) ;
 *  - un toucher fait pencher les éléments vers le doigt pendant un court instant.
 * À appeler dans un contexte d'injection (constructeur). `set` reçoit des valeurs entre -1 et 1.
 */
export function touchParallax(host: () => HTMLElement | null | undefined, set: (x: number, y: number) => void): void {
  const destroyRef = inject(DestroyRef);
  afterNextRender(() => {
    const el = host();
    if (!el || !isTouchUi() || reducedMotion()) { return; }

    let gyro = false;
    let baseBeta: number | null = null;
    let touchUntil = 0;
    let frame = 0;
    let tx = 0;
    let ty = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const push = (x: number, y: number) => {
      tx = x; ty = y;
      if (!frame) { frame = requestAnimationFrame(() => { frame = 0; set(+tx.toFixed(3), +ty.toFixed(3)); }); }
    };
    const onScroll = () => {
      if (gyro || Date.now() < touchUntil) { return; }
      const r = el.getBoundingClientRect();
      if (r.bottom < 0 || r.top > innerHeight) { return; }
      const p = clamp(((r.top + r.height / 2) - innerHeight / 2) / innerHeight * 2);
      push(p * -0.6, p);
    };
    const onOrient = (e: DeviceOrientationEvent) => {
      if (e.gamma == null || e.beta == null) { return; }
      // Le point neutre suit lentement la façon dont l'appareil est tenu.
      baseBeta = baseBeta === null ? e.beta : baseBeta + (e.beta - baseBeta) * 0.02;
      gyro = true;
      if (Date.now() < touchUntil) { return; }
      push(clamp(e.gamma / 18), clamp((e.beta - baseBeta) / 18));
    };
    const onDown = (e: PointerEvent) => {
      if (e.pointerType === 'mouse') { return; }
      const r = el.getBoundingClientRect();
      touchUntil = Date.now() + 1100;
      push(clamp(((e.clientX - r.left) / r.width - .5) * 2), clamp(((e.clientY - r.top) / r.height - .5) * 2));
      clearTimeout(timer);
      timer = setTimeout(() => { touchUntil = 0; gyro ? push(0, 0) : onScroll(); }, 1150);
    };

    addEventListener('scroll', onScroll, { passive: true });
    addEventListener('deviceorientation', onOrient);
    el.addEventListener('pointerdown', onDown, { passive: true });
    onScroll();
    destroyRef.onDestroy(() => {
      removeEventListener('scroll', onScroll);
      removeEventListener('deviceorientation', onOrient);
      el.removeEventListener('pointerdown', onDown);
      cancelAnimationFrame(frame);
      clearTimeout(timer);
    });
  });
}

/**
 * Sur écran tactile, ajoute la classe `t-focus` quand l'élément passe au centre de l'écran :
 * les effets réservés au survol de la souris s'activent ainsi au défilement.
 */
@Directive({ selector: '[kfTouchFocus]', host: { '[class.t-focus]': 'focused()' } })
export class TouchFocusDirective {
  readonly focused = signal(false);

  constructor() {
    const el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      if (!isTouchUi() || typeof IntersectionObserver === 'undefined') { return; }
      const io = new IntersectionObserver(([e]) => this.focused.set(e.isIntersecting), { rootMargin: '-38% 0px -38% 0px' });
      io.observe(el);
      destroyRef.onDestroy(() => io.disconnect());
    });
  }
}
