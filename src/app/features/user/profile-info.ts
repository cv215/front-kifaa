import { ChangeDetectionStrategy, Component, effect, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { environment } from '../../../environments/environment';
import { SessionService } from '../../core/session.service';
import { I18nService, Lang } from '../../core/i18n.service';
import { errorMessage } from '../../core/api';
import { UserSummary } from '../../core/models';
import { TranslatePipe } from '../../shared/pipes';
import { IconComponent } from '../../shared/icon';

/** Informations personnelles modifiables : ville et langue des notifications. Nom, e-mail et téléphone sont en lecture seule. */
@Component({
  selector: 'kf-profile-info',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, TranslatePipe, IconComponent],
  template: `
    @if (session.user(); as u) {
      <section class="panel info-card">
        <header class="panel-head"><div><h3>{{ 'profile.title' | t }}</h3><p>{{ 'profile.sub' | t }}</p></div></header>
        <dl class="ro">
          <div><dt>{{ 'profile.name' | t }}</dt><dd>{{ u.firstName }} {{ u.lastName }}</dd></div>
          <div><dt>{{ 'profile.userId' | t }}</dt><dd class="mono">{{ u.userCode }}</dd></div>
          <div><dt>{{ 'profile.accountType' | t }}</dt><dd>{{ 'profile.type.' + u.accountType | t }}</dd></div>
        </dl>
        <form class="edit" (ngSubmit)="save()">
          <div class="field"><label for="pcity">{{ 'profile.city' | t }}</label>
            <input id="pcity" name="city" [(ngModel)]="city" maxlength="100" required autocomplete="address-level2"></div>
          <div class="field"><label for="plang">{{ 'profile.language' | t }}</label>
            <select id="plang" name="lang" [(ngModel)]="lang"><option value="fr">Français</option><option value="en">English</option></select>
            <p class="hint">{{ 'profile.languageHint' | t }}</p></div>
          <div class="actions">
            <button class="btn btn-primary btn-sm" type="submit" [disabled]="busy() || !city.trim() || !dirty()">{{ 'common.save' | t }}</button>
            @if (info()) { <span class="msg ok" role="status"><kf-icon name="check" [size]="15" />{{ info() }}</span> }
            @if (error()) { <span class="msg err" role="alert"><kf-icon name="alert" [size]="15" />{{ error() }}</span> }
          </div>
        </form>
      </section>
    }
  `,
  styles: [`
    .info-card { margin-bottom: 1.25rem; }
    .ro { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: .8rem; margin: 0 0 1rem; }
    .ro div { padding: .7rem .85rem; border-radius: 12px; background: var(--bg); border: 1px solid var(--line); min-width: 0; }
    .ro dt { font-size: .72rem; font-weight: 700; letter-spacing: .05em; text-transform: uppercase; color: var(--ink-500); }
    .ro dd { margin: .25rem 0 0; font-weight: 600; color: var(--ink-900); overflow: hidden; text-overflow: ellipsis; }
    .edit { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0 1rem; }
    .actions { grid-column: 1 / -1; display: flex; flex-wrap: wrap; align-items: center; gap: .8rem; }
    .msg { display: inline-flex; align-items: center; gap: .35rem; font-size: .85rem; font-weight: 600; }
    .msg.ok { color: var(--brand); } .msg.err { color: var(--red-700); }
    @media (max-width: 700px) { .ro, .edit { grid-template-columns: minmax(0, 1fr); } }
  `]
})
export class ProfileInfoComponent {
  readonly session = inject(SessionService);
  private readonly http = inject(HttpClient);
  private readonly i18n = inject(I18nService);
  readonly busy = signal(false);
  readonly info = signal<string | null>(null);
  readonly error = signal<string | null>(null);
  city = '';
  lang: Lang = 'fr';

  constructor() {
    effect(() => {
      const u = this.session.user();
      if (u) { this.city = u.city ?? ''; this.lang = u.preferredLanguage; }
    });
  }

  dirty(): boolean {
    const u = this.session.user();
    return !!u && (this.city.trim() !== (u.city ?? '') || this.lang !== u.preferredLanguage);
  }

  save(): void {
    this.busy.set(true);
    this.info.set(null);
    this.error.set(null);
    this.http.put<UserSummary>(`${environment.apiBase}/users/me/profile`, { city: this.city.trim(), language: this.lang }).subscribe({
      next: u => { this.session.setUser(u); this.i18n.use(u.preferredLanguage); this.busy.set(false); this.info.set(this.i18n.t('profile.saved')); },
      error: e => { this.busy.set(false); this.error.set(errorMessage(e, this.i18n)); }
    });
  }
}
