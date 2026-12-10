import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { PhotoService } from '../core/photo.service';

/**
 * Avatar : photo de profil si l'utilisateur en a une, sinon ses initiales.
 * Le style (taille, fond, rayon) vient de la classe posée par le parent, par ex. <kf-avatar class="avatar" …>.
 */
@Component({
  selector: 'kf-avatar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class.has-photo]': '!!src()', 'aria-hidden': 'true' },
  template: `@if (src(); as s) { <img [src]="s" alt="" decoding="async" /> } @else { {{ initials() }} }`,
  styles: [`
    :host { overflow: hidden; }
    :host(.has-photo) { background: var(--bg, #eef2f1); }
    img { display: block; width: 100%; height: 100%; object-fit: cover; border-radius: inherit; }
  `]
})
export class AvatarComponent {
  private readonly photos = inject(PhotoService);

  /** Identifiant KIFAA du titulaire de la photo. */
  readonly code = input<string | null | undefined>(null);
  /** Nom affiché (initiales de secours). */
  readonly name = input<string | null | undefined>('');
  /** Version de la photo (photoVersion) ou simple booléen « a une photo ». */
  readonly photo = input<number | boolean | null | undefined>(null);
  /** Nombre de lettres en secours : 2 pour soi, 1 pour une contrepartie. */
  readonly letters = input(2);

  private readonly url = computed(() => {
    const c = this.code();
    return c && this.photo() ? this.photos.url(c, this.photo()) : null;
  });
  readonly src = computed(() => this.url()?.() ?? null);

  readonly initials = computed(() => {
    const parts = (this.name() ?? '').trim().split(/\s+/).filter(Boolean);
    const s = parts.slice(0, this.letters()).map(p => p[0]).join('');
    return (s || '?').toUpperCase();
  });
}
