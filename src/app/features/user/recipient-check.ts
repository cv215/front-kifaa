import { Component, inject, input, output, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { environment } from '../../../environments/environment';
import { I18nService } from '../../core/i18n.service';
import { errorMessage } from '../../core/api';
import { RecipientView } from '../../core/models';
import { TranslatePipe } from '../../shared/pipes';

/**
 * Recherche d'un utilisateur par son ID public et affichage des informations minimales
 * (nom masqué + photo) pour vérification avant confirmation (CDC §6, §12).
 */
@Component({
  selector: 'kf-recipient-check',
  imports: [FormsModule, TranslatePipe],
  template: `
    <div class="field">
      <label for="rc">{{ label() | t }}</label>
      <div class="d-flex flex-wrap align-items-center gap-2">
        <input id="rc" [(ngModel)]="code" placeholder="KFXXXXXXXX" style="flex:1;text-transform:uppercase" (input)="reset()">
        <button type="button" class="btn btn-outline-primary" (click)="lookup()" [disabled]="!code || busy()">{{ 'transfer.check' | t }}</button>
      </div>
    </div>
    @if (error()) { <div class="alert alert-danger">{{ error() }}</div> }
    @if (found(); as r) {
      <div class="card card-body d-flex flex-wrap align-items-center gap-2" style="border:2px solid var(--emerald-500)">
        @if (photoUrl()) { <img [src]="photoUrl()" alt="" width="64" height="64" style="border-radius:50%;object-fit:cover"> }
        <div><strong>{{ r.displayName }}</strong><div class="mono small">{{ r.userCode }}</div>
          <div class="hint">{{ 'transfer.verifyIdentity' | t }}</div></div>
      </div>
    }
  `
})
export class RecipientCheck {
  private http = inject(HttpClient);
  private i18n = inject(I18nService);
  readonly label = input('transfer.recipientId');
  readonly confirmed = output<RecipientView | null>();
  readonly found = signal<RecipientView | null>(null);
  readonly photoUrl = signal<string | null>(null);
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);
  code = '';

  reset(): void {
    if (this.found()) { this.found.set(null); this.confirmed.emit(null); }
  }

  lookup(): void {
    this.busy.set(true);
    this.error.set(null);
    const code = this.code.trim().toUpperCase();
    this.http.get<RecipientView>(`${environment.apiBase}/users/lookup/${encodeURIComponent(code)}`).subscribe({
      next: r => {
        this.busy.set(false);
        this.found.set(r);
        this.confirmed.emit(r);
        this.photoUrl.set(null);
        if (r.hasPhoto) {
          this.http.get(`${environment.apiBase}/users/${encodeURIComponent(r.userCode)}/photo`, { responseType: 'blob' })
            .subscribe({ next: b => this.photoUrl.set(URL.createObjectURL(b)), error: () => {} });
        }
      },
      error: e => { this.busy.set(false); this.found.set(null); this.confirmed.emit(null); this.error.set(errorMessage(e, this.i18n)); }
    });
  }
}
