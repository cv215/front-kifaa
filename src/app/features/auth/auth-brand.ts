import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '../../shared/pipes';
import { IconComponent } from '../../shared/icon';

/**
 * Panneau de marque des pages Connexion / Inscription : vraie photo sous un voile bleu nuit, logo, accroche,
 * 3 avantages réels et un encart de confiance. Sur mobile il devient un bandeau compact au-dessus du formulaire.
 */
@Component({
  selector: 'kf-auth-brand',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, TranslatePipe, IconComponent],
  template: `
    <aside class="brand">
      <img class="bg" [src]="photo()" alt="" width="900" height="1100" [style.object-position]="focus()">
      <span class="veil" aria-hidden="true"></span>

      <div class="top">
        <a routerLink="/" class="logo" aria-label="KIFAA"><span class="mark"><kf-icon name="shield" [size]="22" [stroke]="2.4" /></span>KIFAA</a>
        <a routerLink="/" class="back"><kf-icon name="arrowLeft" [size]="15" [stroke]="2.4" />{{ 'site.ab.back' | t }}</a>
      </div>

      <div class="mid">
        <h2>{{ texts().h | t }}</h2>
        <p class="lead">{{ texts().lead | t }}</p>
        <ul class="perks">
          @for (k of perks(); track k) {
            <li><span class="tick"><kf-icon name="tick" [size]="13" [stroke]="3.2" /></span>{{ k | t }}</li>
          }
        </ul>
      </div>

      <div class="trust">
        <span class="t-ico"><kf-icon name="lock" [size]="20" [stroke]="2.2" /></span>
        <div>
          <strong>{{ 'site.auth.safeTitle' | t }}</strong>
          <p>{{ 'site.ab.quote' | t }}</p>
          <span class="badges"><span>SSL/TLS</span><span>KYC</span><span>{{ 'site.h2.t3' | t }}</span></span>
        </div>
      </div>
    </aside>
  `,
  styles: `
    :host { display: block; min-width: 0; }
    .brand { position: relative; isolation: isolate; height: 100%; min-height: 640px; overflow: hidden; display: flex; flex-direction: column;
      gap: 2rem; padding: 2rem 2.2rem; color: #fff; background: #0b1f42; }
    .bg { position: absolute; inset: 0; z-index: -2; width: 100%; height: 100%; object-fit: cover; }
    .veil { position: absolute; inset: 0; z-index: -1;
      background: linear-gradient(180deg, rgba(8, 66, 152, .62) 0%, rgba(11, 31, 66, .70) 42%, rgba(5, 40, 96, .95) 100%),
                  linear-gradient(90deg, rgba(16, 42, 86, .55), rgba(16, 42, 86, .1)); }

    .top { display: flex; align-items: center; justify-content: space-between; gap: 1rem; flex-wrap: wrap; }
    .logo { display: inline-flex; align-items: center; gap: .6rem; font-family: var(--font-display); font-size: 1.45rem; font-weight: 900; letter-spacing: .02em;
      color: #fff; text-decoration: none; }
    .mark { width: 40px; height: 40px; border-radius: 12px; display: grid; place-items: center; color: #212529; background: linear-gradient(135deg, #f1e0a8, #d4af37); }
    .back { display: inline-flex; align-items: center; gap: .35rem; padding: .45rem .8rem; border-radius: 999px; font-size: .84rem; font-weight: 600;
      color: #fff; text-decoration: none; background: rgba(255, 255, 255, .1); border: 1px solid rgba(255, 255, 255, .22); }
    .back:hover { background: rgba(255, 255, 255, .18); }

    .mid { margin-top: auto; }
    h2 { margin: 0 0 .9rem; max-width: 15em; font-family: var(--font-display); font-size: clamp(1.7rem, 2.5vw, 2.25rem); line-height: 1.15; font-weight: 900;
      letter-spacing: -.02em; color: #fff; }
    .lead { margin: 0 0 1.4rem; max-width: 30em; font-size: 1rem; line-height: 1.6; color: #e2e8f3; }
    .perks { list-style: none; margin: 0; padding: 0; display: grid; gap: .75rem; }
    .perks li { display: flex; align-items: center; gap: .7rem; font-size: .98rem; font-weight: 600; color: #fff; }
    .tick { width: 24px; height: 24px; flex: none; border-radius: 50%; display: grid; place-items: center; color: #212529; background: linear-gradient(135deg, #f1e0a8, #d4af37); }

    .trust { display: flex; gap: .9rem; align-items: flex-start; padding: 1.1rem 1.2rem; border-radius: 16px;
      background: rgba(5, 40, 96, .55); border: 1px solid rgba(255, 255, 255, .18); -webkit-backdrop-filter: blur(6px); backdrop-filter: blur(6px); }
    .t-ico { width: 42px; height: 42px; flex: none; border-radius: 12px; display: grid; place-items: center; color: #e8cd78; background: rgba(255, 218, 106, .14); }
    .trust strong { display: block; font-size: .98rem; }
    .trust p { margin: .25rem 0 .6rem; font-size: .86rem; line-height: 1.45; color: #a9b8d6; }
    .badges { display: flex; flex-wrap: wrap; gap: .4rem; }
    .badges span { padding: .2rem .55rem; border-radius: 6px; font-size: .72rem; font-weight: 800; letter-spacing: .04em; color: #f1e0a8;
      background: rgba(255, 230, 156, .1); border: 1px solid rgba(255, 230, 156, .3); }

    /* Mobile / tablette : bandeau compact */
    @media (max-width: 1060px) {
      .brand { min-height: 0; gap: 1.2rem; padding: 1.3rem 1.4rem 1.5rem; }
      .mid { margin-top: .4rem; }
      h2 { font-size: 1.5rem; margin-bottom: .5rem; }
      .lead { margin-bottom: 1rem; font-size: .94rem; }
      .perks { gap: .5rem; }
      .perks li { font-size: .9rem; }
      .trust { display: none; }
    }
    @media (max-width: 420px) {
      .logo { font-size: 1.25rem; }
      .mark { width: 34px; height: 34px; }
      .back { padding: .35rem .65rem; font-size: .78rem; }
      h2 { font-size: 1.32rem; }
    }
  `
})
export class AuthBrand {
  readonly mode = input<'login' | 'register' | 'forgot'>('register');
  readonly photo = input('photos/hero-client.webp');
  readonly focus = input('50% 25%');
  protected readonly texts = computed(() => ({
    login: { h: 'site.ab.logH', lead: 'site.ab.logLead' },
    register: { h: 'site.ab.regH', lead: 'site.ab.regLead' },
    forgot: { h: 'site.ab.fgH', lead: 'site.ab.fgLead' }
  })[this.mode()]);
  protected readonly perks = computed(() => ({
    login: ['site.ab.l1', 'site.ab.l2', 'site.ab.l3'],
    register: ['site.ab.r1', 'site.ab.r2', 'site.ab.r3'],
    forgot: ['site.auth.how1', 'site.auth.how2', 'site.auth.how3']
  })[this.mode()]);
}
