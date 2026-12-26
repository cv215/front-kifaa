import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '../../shared/pipes';
import { IconComponent } from '../../shared/icon';
import { VisitTrackerService } from '../../core/visit-tracker.service';
import { LegalService } from '../../core/legal.service';
import { I18nService } from '../../core/i18n.service';
import { LegalSections } from './legal.pages';
import { PRIVACY } from './legal-texts';

/** Ce que le site enregistre dans le navigateur : liste exacte, tenue à jour avec le code (aucun traceur tiers). */
const ITEMS: { name: string; kind: 'cookie' | 'local' | 'session'; key: string; consent?: boolean }[] = [
  { name: 'kf_consent', kind: 'cookie', key: 'consent' },
  { name: 'kifaa.refresh', kind: 'session', key: 'session' },
  { name: 'kifaa.deviceId', kind: 'local', key: 'device' },
  { name: 'kifaa.lang kifaa.theme', kind: 'local', key: 'prefs' },
  { name: 'kifaa.push.owner kifaa.push.later', kind: 'local', key: 'push' },
  { name: 'kf.guestChat', kind: 'local', key: 'guestChat' },
  { name: 'kf.invite', kind: 'local', key: 'invite' },
  { name: 'kf.visitor', kind: 'local', key: 'visitor', consent: true }
];

@Component({
  selector: 'kf-privacy',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, TranslatePipe, IconComponent, LegalSections],
  template: `
    <section class="wrap">
      <span class="ico"><kf-icon name="shield" [size]="26" /></span>
      <h1>{{ 'privacy.title' | t }}</h1>
      <p class="lead">{{ 'privacy.intro' | t }}</p>
      <p class="ver">{{ 'legal.version' | t:{ v: legal.info()?.termsVersion ?? '…' } }} ·
        <a routerLink="/terms">{{ 'legal.termsTitle' | t }}</a> · <a routerLink="/legal">{{ 'legal.noticeTitle' | t }}</a></p>

      <div class="card card-body policy"><kf-legal-sections [sections]="policy()" /></div>

      <h2 id="cookies">{{ 'privacy.cookiesTitle' | t }}</h2>

      <div class="choice card card-body">
        <div>
          <strong>{{ 'privacy.choiceTitle' | t }}</strong>
          <p>{{ ('privacy.choice.' + (tracker.blockedByBrowser() ? 'browser' : (tracker.consent() ?? 'none'))) | t }}</p>
        </div>
        @if (!tracker.blockedByBrowser()) {
          <div class="acts">
            <button type="button" class="btn btn-outline-primary btn-sm" (click)="tracker.setConsent('no')" [disabled]="tracker.consent() === 'no'">{{ 'invite.refuse' | t }}</button>
            <button type="button" class="btn btn-primary btn-sm" (click)="tracker.setConsent('yes')" [disabled]="tracker.consent() === 'yes'">{{ 'invite.accept' | t }}</button>
          </div>
        }
      </div>

      <h2>{{ 'privacy.storedTitle' | t }}</h2>
      <p class="muted">{{ 'privacy.storedSub' | t }}</p>
      <div class="tbl">
        <table>
          <thead><tr><th>{{ 'privacy.col.name' | t }}</th><th>{{ 'privacy.col.kind' | t }}</th><th>{{ 'privacy.col.purpose' | t }}</th><th>{{ 'privacy.col.duration' | t }}</th></tr></thead>
          <tbody>
            @for (i of items; track i.name) {
              <tr>
                <td><div class="names">@for (n of i.name.split(' '); track n) { <code>{{ n }}</code> }</div></td>
                <td>{{ 'privacy.kind.' + i.kind | t }}</td>
                <td>{{ 'privacy.item.' + i.key | t }}
                  <span class="pill" [class.opt]="i.consent">{{ (i.consent ? 'privacy.withConsent' : 'privacy.necessary') | t }}</span></td>
                <td>{{ 'privacy.dur.' + i.key | t }}</td>
              </tr>
            }
          </tbody>
        </table>
      </div>

      <h2>{{ 'privacy.noThirdTitle' | t }}</h2>
      <p>{{ 'privacy.noThirdText' | t }}</p>
    </section>
  `,
  styles: `
    .wrap { max-width: 860px; margin: 2.5rem auto 4rem; padding: 0 1rem; }
    .ico { width: 54px; height: 54px; border-radius: 50%; display: inline-grid; place-items: center; background: var(--bg); color: var(--brand); }
    h1 { font-size: clamp(1.5rem, 4vw, 2rem); margin: .8rem 0 .4rem; }
    h2 { font-size: 1.15rem; margin: 2rem 0 .4rem; }
    .lead, .muted { color: var(--ink-500); }
    .ver { font-size: .88rem; color: var(--ink-500); margin: .2rem 0 1.2rem; }
    .policy { padding: 1.4rem 1.5rem; margin-bottom: .5rem; }
    .choice { display: flex; gap: 1rem; align-items: center; justify-content: space-between; padding: 1rem 1.2rem; margin-top: 1.4rem; }
    .choice p { margin: .25rem 0 0; color: var(--ink-500); font-size: .9rem; }
    .acts { display: flex; gap: .4rem; flex: none; }
    @media (max-width: 640px) { .choice { flex-direction: column; align-items: stretch; } .acts { justify-content: flex-end; } }
    .tbl { overflow-x: auto; border: 1px solid var(--line); border-radius: 14px; background: var(--surface); }
    table { width: 100%; border-collapse: collapse; font-size: .88rem; }
    th, td { text-align: left; padding: .7rem .8rem; border-bottom: 1px solid var(--line); vertical-align: top; }
    tr:last-child td { border-bottom: 0; }
    th { font-size: .75rem; text-transform: uppercase; letter-spacing: .04em; color: var(--ink-500); }
    .names { display: flex; flex-direction: column; gap: .2rem; }
    code { font-size: .8rem; white-space: nowrap; }
    .pill { display: inline-block; margin-left: .35rem; padding: .05rem .5rem; border-radius: 999px; font-size: .7rem; font-weight: 600;
      background: color-mix(in srgb, var(--brand) 12%, transparent); color: var(--brand); }
    .pill.opt { background: color-mix(in srgb, #a8862a 16%, transparent); color: #7d6420; }
    @media (max-width: 640px) {
      table, thead, tbody, tr, th, td { display: block; }
      thead { display: none; }
      tr { padding: .6rem .8rem; border-bottom: 1px solid var(--line); }
      tr:last-child { border-bottom: 0; }
      td { border: 0; padding: .15rem 0; }
      td:first-child { font-weight: 600; }
      .names { flex-direction: row; flex-wrap: wrap; gap: .2rem .8rem; }
    }
  `
})
export class PrivacyPage {
  readonly tracker = inject(VisitTrackerService);
  readonly legal = inject(LegalService);
  private readonly i18n = inject(I18nService);
  readonly items = ITEMS;
  readonly policy = computed(() => PRIVACY[this.i18n.lang() === 'en' ? 'en' : 'fr']);
  constructor() { this.legal.load(); }
}
