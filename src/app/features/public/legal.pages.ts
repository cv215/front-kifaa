import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '../../shared/pipes';
import { IconComponent } from '../../shared/icon';
import { I18nService } from '../../core/i18n.service';
import { LegalInfo, LegalService } from '../../core/legal.service';
import { LegalSection, TERMS } from './legal-texts';

/** Remplace les valeurs {…} des textes juridiques par celles réellement appliquées (GET /public/legal). */
export function fillLegal(text: string, info: LegalInfo | null, lang: string): string {
  const fr = lang !== 'en';
  const todo = fr ? '[à compléter]' : '[to be completed]';
  const company = info?.companyName ?? (fr ? 'l’éditeur de KIFAA' : 'the publisher of KIFAA');
  const dpo = info?.dataProtectionEmail ?? (fr ? 'la page Contact' : 'the Contact page');
  const num = (n: number | undefined) => n === undefined ? todo : n.toLocaleString(fr ? 'fr-FR' : 'en-US');
  return text
    .replaceAll('{company}', company)
    .replaceAll('{dpo}', dpo)
    .replaceAll('{host}', info?.hostingProvider ?? todo)
    .replaceAll('{hours}', num(info?.securityWindowHours))
    .replaceAll('{min}', num(info?.minWithdrawal))
    .replaceAll('{years}', num(info?.kycRetentionYears))
    .replaceAll('{grace}', num(info?.deletionGraceDays))
    .replaceAll('{visits}', num(info?.visitRetentionDays))
    .replaceAll('{backups}', num(info?.backupRetentionDays));
}

/** Sections d'un texte juridique, numérotées, lisibles et imprimables. */
@Component({
  selector: 'kf-legal-sections',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @for (s of sections(); track s.h) {
      <section class="sec"><h2>{{ s.h }}</h2>@for (p of s.p; track $index) { <p>{{ fill(p) }}</p> }</section>
    }
  `,
  styles: `
    .sec { margin: 0 0 1.4rem; }
    h2 { font-size: 1.05rem; margin: 0 0 .45rem; }
    p { margin: 0 0 .45rem; line-height: 1.6; color: var(--ink-700, var(--ink-600)); }
  `
})
export class LegalSections {
  private readonly legal = inject(LegalService);
  private readonly i18n = inject(I18nService);
  readonly sections = input.required<LegalSection[]>();
  fill(t: string): string { return fillLegal(t, this.legal.info(), this.i18n.lang()); }
}

export const LEGAL_PAGE_STYLES = `
  .wrap { max-width: 860px; margin: 2.5rem auto 4rem; padding: 0 1rem; }
  .ico { width: 54px; height: 54px; border-radius: 50%; display: inline-grid; place-items: center; background: var(--bg); color: var(--brand); }
  h1 { font-size: clamp(1.5rem, 4vw, 2rem); margin: .8rem 0 .3rem; }
  .meta { color: var(--ink-500); font-size: .88rem; margin: 0 0 1.6rem; display: flex; gap: .8rem; flex-wrap: wrap; align-items: center; }
  .doc { padding: 1.4rem 1.5rem; }
  .print { border: 0; background: none; color: var(--brand); cursor: pointer; font: inherit; padding: 0; text-decoration: underline; }
  @media print { .print, .meta a { display: none; } .doc { border: 0; padding: 0; } }
`;

/* ------------------------------ CGU ------------------------------ */
@Component({
  selector: 'kf-terms',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, TranslatePipe, IconComponent, LegalSections],
  template: `
    <section class="wrap">
      <span class="ico"><kf-icon name="scale" [size]="26" /></span>
      <h1>{{ 'legal.termsTitle' | t }}</h1>
      <p class="meta">
        <span>{{ 'legal.version' | t:{ v: legal.info()?.termsVersion ?? '…' } }}</span>
        <a routerLink="/privacy">{{ 'privacy.link' | t }}</a> <a routerLink="/legal">{{ 'legal.noticeTitle' | t }}</a>
        <button type="button" class="print" (click)="print()">{{ 'legal.print' | t }}</button>
      </p>
      <div class="card card-body doc"><kf-legal-sections [sections]="sections()" /></div>
    </section>
  `,
  styles: LEGAL_PAGE_STYLES
})
export class TermsPage {
  readonly legal = inject(LegalService);
  private readonly i18n = inject(I18nService);
  readonly sections = computed(() => TERMS[this.i18n.lang() === 'en' ? 'en' : 'fr']);
  constructor() { this.legal.load(); }
  print(): void { window.print(); }
}

/* ------------------------- Mentions légales ------------------------- */
@Component({
  selector: 'kf-legal-notice',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, TranslatePipe, IconComponent],
  template: `
    <section class="wrap">
      <span class="ico"><kf-icon name="building" [size]="26" /></span>
      <h1>{{ 'legal.noticeTitle' | t }}</h1>
      <p class="meta"><span>{{ 'legal.noticeSub' | t }}</span></p>
      <div class="card card-body doc">
        @for (g of groups; track g.title) {
          <h2>{{ g.title | t }}</h2>
          <dl>
            @for (f of g.fields; track f) {
              <div><dt>{{ 'legal.f.' + f | t }}</dt>
                <dd [class.todo]="!value(f)">{{ value(f) ?? ('legal.todo' | t) }}</dd></div>
            }
          </dl>
        }
        <h2>{{ 'legal.paymentsTitle' | t }}</h2>
        <p>{{ 'legal.paymentsText' | t }}</p>
        <p class="muted">{{ 'common.notABank' | t }}</p>
        <p><a routerLink="/terms">{{ 'legal.termsTitle' | t }}</a> · <a routerLink="/privacy">{{ 'privacy.link' | t }}</a></p>
      </div>
    </section>
  `,
  styles: LEGAL_PAGE_STYLES + `
    h2 { font-size: 1.05rem; margin: 1.2rem 0 .5rem; }
    h2:first-child { margin-top: 0; }
    dl { margin: 0; display: grid; gap: .1rem; }
    dl > div { display: grid; grid-template-columns: minmax(0, 14rem) minmax(0, 1fr); gap: 1rem; padding: .45rem 0; border-bottom: 1px solid var(--line); }
    dt { color: var(--ink-500); font-size: .9rem; }
    dd { margin: 0; overflow-wrap: anywhere; }
    .todo { color: #fd7e14; font-style: italic; }
    .muted { color: var(--ink-500); font-size: .88rem; }
    @media (max-width: 600px) { dl > div { grid-template-columns: minmax(0, 1fr); gap: .1rem; } }
  `
})
export class LegalNoticePage {
  readonly legal = inject(LegalService);
  readonly groups: { title: string; fields: (keyof LegalInfo)[] }[] = [
    { title: 'legal.publisherTitle', fields: ['companyName', 'legalForm', 'shareCapital', 'headOffice', 'rccm', 'taxId', 'email', 'phone', 'publicationDirector', 'authorization'] },
    { title: 'legal.hostTitle', fields: ['hostingProvider', 'hostingAddress'] },
    { title: 'legal.dataTitle', fields: ['dataProtectionEmail'] }
  ];
  constructor() { this.legal.load(); }
  value(f: keyof LegalInfo): string | null {
    const v = this.legal.info()?.[f];
    return v === undefined || v === null || v === '' ? null : String(v);
  }
}
