import { Component, computed, inject, signal } from '@angular/core';
import { HttpClient, HttpResponse } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { environment } from '../../../environments/environment';
import { SessionService } from '../../core/session.service';
import { I18nService } from '../../core/i18n.service';
import { errorMessage } from '../../core/api';
import { VerificationView } from '../../core/models';
import { DateTimePipe, TranslatePipe } from '../../shared/pipes';
import { IconComponent } from '../../shared/icon';
import { CameraButtonComponent, CameraFacing, CameraGuide } from '../../shared/camera';
import { isImage, toJpeg } from '../../shared/image-prep';
import { BackButtonComponent } from '../../shared/back-button';

const MAX_UPLOAD = 10 * 1024 * 1024;
/** Photos des pièces : assez nettes pour lire un document, assez légères pour une connexion mobile. */
const DOC_SIDE = 2560;
const SELFIE_DOCS = ['FACE_PHOTO', 'SELFIE_WITH_ID'];
const CARD_DOCS = ['ID_DOCUMENT', 'LEGAL_REP_ID'];
const PHOTO_ONLY = ['FACE_PHOTO', 'SELFIE_WITH_ID', 'PREMISES_PHOTO'];

/** Onboarding KYC/KYB : choix du profil, téléversement des pièces, soumission et suivi du statut. */
@Component({
  selector: 'kf-verification',
  imports: [FormsModule, TranslatePipe, DateTimePipe, IconComponent, CameraButtonComponent, BackButtonComponent],
  template: `
    <p class="privacy"><kf-icon name="lock" [size]="15" />{{ 'kyc.privacy' | t }}</p>
    @if (error()) { <div class="alert alert-danger" role="alert">{{ error() }}</div> }
    @if (info()) { <div class="alert alert-success" role="status">{{ info() }}</div> }
    @if (session.user()?.kycStatus !== 'VERIFIED') { <div class="alert alert-info" role="note">{{ 'fees.unverifiedNotice' | t }}</div> }

    @if (loaded()) {
      <ol class="kyc-steps" [attr.aria-label]="'kyc.progress' | t">
        @for (st of stepKeys; track st; let i = $index) {
          <li [class.on]="stepIndex() === i" [class.done]="stepIndex() > i" [attr.aria-current]="stepIndex() === i ? 'step' : null">
            <span class="dot">@if (stepIndex() > i) { <kf-icon name="check" [size]="14" [stroke]="2.6" /> } @else { {{ i + 1 }} }</span>
            <span class="lbl">{{ st | t }}</span>
          </li>
        }
      </ol>

      @if (current(); as v) {
        <section class="panel kyc-card">
          @if (v.status === 'DRAFT') {
            <div class="draft-top">
              <kf-back [custom]="true" label="kyc.changeProfile" [disabled]="busy()" (back)="askChange(v)" />
            </div>
          }
          <header class="kyc-head">
            <span class="kyc-ico" [attr.data-p]="v.profileType"><kf-icon [name]="profileIcon(v.profileType)" [size]="22" /></span>
            <div class="kyc-title"><small>{{ 'kyc.yourProfile' | t }}</small><h2>{{ 'kyc.profile.' + v.profileType | t }}</h2></div>
            <span class="pill" [attr.data-tone]="tone(v.status)">{{ 'kyc.status.' + v.status | t }}</span>
          </header>

          @if (confirmChange()) {
            <div class="change-box" role="alertdialog" aria-labelledby="chg-t" aria-describedby="chg-d">
              <span class="change-ico"><kf-icon name="alert" [size]="20" /></span>
              <div>
                <strong id="chg-t">{{ 'kyc.changeTitle' | t }}</strong>
                <p id="chg-d">{{ 'kyc.changeText' | t: { profile: ('kyc.profile.' + v.profileType | t), n: v.documents.length } }}</p>
                <div class="d-flex flex-wrap align-items-center gap-2">
                  <button type="button" class="btn btn-primary btn-sm" (click)="abandon(v)" [disabled]="busy()">{{ 'kyc.changeYes' | t }}</button>
                  <button type="button" class="btn btn-outline-primary btn-sm" (click)="confirmChange.set(false)" [disabled]="busy()">{{ 'common.cancel' | t }}</button>
                </div>
              </div>
            </div>
          }

          @if (v.status === 'REJECTED') {
            <div class="alert alert-danger">{{ 'kyc.rejectedReason' | t }} {{ v.rejectionReason }}</div>
            <button class="btn btn-primary" (click)="start(v.profileType)">{{ 'kyc.resubmit' | t }}</button>
          }
          @if (v.status === 'PENDING') {
            <div class="state-box pending"><kf-icon name="clock" [size]="20" /><p>{{ 'kyc.pendingText' | t }} <span class="muted">({{ v.submittedAt | dt }})</span></p></div>
          }
          @if (v.status === 'VERIFIED') {
            <div class="state-box ok"><kf-icon name="check" [size]="20" /><p>{{ 'kyc.status.VERIFIED' | t }}</p></div>
            @if (v.profileType === 'CLIENT' && isIndividual()) {
              <p class="muted">{{ 'kyc.supplierUpgrade' | t }}</p>
              <button class="btn btn-primary" (click)="start('SUPPLIER')">{{ 'kyc.startSupplier' | t }}</button>
            }
          }
          @if (v.status === 'DRAFT') {
            <div class="docs-head"><h3>{{ 'kyc.documents' | t }}</h3>
              <span class="count">{{ doneCount(v) }}/{{ v.requiredDocuments.length }}</span></div>
            <div class="bar" aria-hidden="true"><span [style.width.%]="100 * doneCount(v) / (v.requiredDocuments.length || 1)"></span></div>
            <ul class="doc-list">
              @for (doc of allowed(v); track doc) {
                <li [class.ok]="has(v, doc)">
                  <span class="doc-state" aria-hidden="true"><kf-icon [name]="has(v, doc) ? 'check' : 'upload'" [size]="16" /></span>
                  <span class="doc-txt"><strong>{{ 'kyc.doc.' + doc | t }}</strong>
                    <small>@if (has(v, doc)) { {{ 'kyc.uploaded' | t }} } @else { {{ 'kyc.missing' | t }} }
                      @if (!v.requiredDocuments.includes(doc)) { · {{ 'common.optional' | t }} }</small></span>
                  <span class="doc-actions">
                    @if (uploading() === doc) {
                      <span class="sending"><span class="spin" aria-hidden="true"></span>{{ 'kyc.uploading' | t }}</span>
                    } @else {
                      <label class="btn btn-outline-primary btn-sm file-btn" [class.is-disabled]="busy()">
                        <kf-icon name="upload" [size]="15" />{{ (has(v, doc) ? 'kyc.replace' : 'kyc.import') | t }}
                        <input type="file" [accept]="photoOnly(doc) ? 'image/*' : 'image/*,application/pdf'" [attr.aria-label]="'kyc.doc.' + doc | t"
                               (change)="pick(v, doc, $event)" [disabled]="busy()">
                      </label>
                      <kf-camera-button [facing]="facing(doc)" [guide]="guide(doc)" variant="primary" label="camera.take"
                                        (photo)="upload(v, doc, $event)" [disabled]="busy()" />
                    }
                  </span>
                </li>
              }
            </ul>
            @if (v.profileType === 'BUSINESS') {
              <div class="grid grid-2" style="margin-top:1rem">
                <div class="field"><label for="rccm">{{ 'kyc.rccmNumber' | t }}</label><input id="rccm" [(ngModel)]="rccm"></div>
                <div class="field"><label for="tax">{{ 'kyc.taxId' | t }}</label><input id="tax" [(ngModel)]="taxId"></div>
              </div>
              <div class="field"><label for="bo">{{ 'kyc.beneficialOwners' | t }}</label><textarea id="bo" rows="3" [(ngModel)]="owners"></textarea></div>
            }
            <p class="hint rules">{{ 'kyc.fileRules' | t }}</p>
            <button class="btn btn-primary btn-lg submit" (click)="submit(v)" [disabled]="busy() || !complete(v)">
              <kf-icon name="send" [size]="17" />{{ 'kyc.submit' | t }}</button>
          }
          @if (v.documents.length && v.status !== 'DRAFT') {
            <h3 class="sent-h">{{ 'kyc.sentDocuments' | t }}</h3>
            <ul class="sent-list">
              @for (d of v.documents; track d.id) {
                <li><kf-icon name="fileText" [size]="16" /><span>{{ 'kyc.doc.' + d.documentType | t }} <small class="muted">· {{ d.createdAt | dt }}</small></span>
                  <button class="btn btn-outline-primary btn-sm" (click)="view(d.id)">{{ 'common.view' | t }}</button></li>
              }
            </ul>
          }
        </section>
      } @else {
        <section class="panel kyc-card">
          <header class="choose-head"><h2>{{ 'kyc.choose' | t }}</h2><p class="muted">{{ 'kyc.chooseSub' | t }}</p></header>
          <div class="choices">
            @for (p of choices(); track p) {
              <button type="button" class="choice" [attr.data-p]="p" (click)="start(p)" [disabled]="busy()">
                <span class="kyc-ico" [attr.data-p]="p"><kf-icon [name]="profileIcon(p)" [size]="24" /></span>
                <span class="choice-txt"><strong>{{ 'kyc.profile.' + p | t }}</strong>
                  <small>{{ docsKey(p) | t }}</small></span>
                <span class="choice-go">{{ 'kyc.start' | t }}<kf-icon name="arrowRight" [size]="16" /></span>
              </button>
            }
          </div>
        </section>
      }
    }
  `,
  styles: [`
    :host { display: block; }
    .privacy { display: flex; gap: .45rem; align-items: flex-start; margin: 0 0 1rem; font-size: .84rem; color: var(--ink-600); }
    .privacy kf-icon { color: var(--brand); flex: none; margin-top: .1rem; }
    .kyc-steps { list-style: none; margin: 0 0 1.2rem; padding: 0; display: flex; gap: .5rem; counter-reset: s; }
    .kyc-steps li { flex: 1; display: flex; align-items: center; gap: .55rem; padding: .6rem .75rem; border-radius: 12px; min-width: 0;
      border: 1px solid var(--line); background: var(--surface); color: var(--ink-600); font-size: .84rem; font-weight: 600; }
    .kyc-steps .dot { width: 26px; height: 26px; border-radius: 50%; flex: none; display: grid; place-items: center; font-size: .78rem;
      background: var(--bg); border: 1.5px solid var(--line); }
    .kyc-steps .lbl { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .kyc-steps li.on { border-color: var(--brand); color: var(--ink-900); background: color-mix(in srgb, var(--brand) 6%, var(--surface)); }
    .kyc-steps li.on .dot { background: var(--brand); border-color: var(--brand); color: #fff; }
    .kyc-steps li.done { color: var(--brand); }
    .kyc-steps li.done .dot { background: var(--brand-50); border-color: var(--brand); color: var(--brand); }
    .kyc-card { padding: 1.3rem 1.4rem; }
    .draft-top { margin-bottom: 1rem; }
    .kyc-head { display: flex; align-items: center; gap: .85rem; margin-bottom: 1rem; }
    .kyc-title { flex: 1; min-width: 0; }
    .kyc-title small { font-size: .74rem; color: var(--ink-600); text-transform: uppercase; letter-spacing: .06em; font-weight: 700; }
    .kyc-title h2 { margin: .1rem 0 0; font-size: 1.25rem; }
    .kyc-ico { width: 48px; height: 48px; border-radius: 14px; display: grid; place-items: center; flex: none; color: #fff;
      background: linear-gradient(135deg, var(--brand), color-mix(in srgb, var(--brand) 60%, #212529)); box-shadow: 0 10px 22px -12px var(--brand); }
    .kyc-ico[data-p="SUPPLIER"] { background: linear-gradient(135deg, #d4af37, #fd7e14); box-shadow: 0 10px 22px -12px #fd7e14; }
    .kyc-ico[data-p="BUSINESS"] { background: linear-gradient(135deg, #102a56, #102a56); box-shadow: 0 10px 22px -12px #102a56; }
    .change-box { display: flex; gap: .8rem; padding: .9rem 1rem; margin-bottom: 1rem; border-radius: 14px;
      background: var(--amber-50); border: 1px solid color-mix(in srgb, var(--amber-700) 25%, transparent); animation: rise .25s ease-out; }
    .change-ico { color: var(--amber-700); flex: none; margin-top: .1rem; }
    .change-box strong { color: var(--ink-900); }
    .change-box p { margin: .25rem 0 .7rem; font-size: .86rem; color: var(--ink-700, var(--ink-900)); }
    .state-box { display: flex; gap: .6rem; align-items: center; padding: .8rem 1rem; border-radius: 12px; margin-bottom: 1rem; }
    .state-box p { margin: 0; }
    .state-box.pending { background: var(--amber-50); color: var(--amber-700); }
    .state-box.ok { background: var(--brand-50); color: var(--brand); font-weight: 600; }
    .docs-head { display: flex; align-items: baseline; justify-content: space-between; gap: 1rem; }
    .docs-head h3 { margin: 0; font-size: 1rem; }
    .count { font-family: var(--font-display); font-weight: 800; color: var(--brand); }
    .bar { height: 6px; border-radius: 999px; background: var(--line); overflow: hidden; margin: .55rem 0 .9rem; }
    .bar span { display: block; height: 100%; border-radius: inherit; background: var(--brand); transition: width .4s ease; }
    .doc-list { list-style: none; margin: 0; padding: 0; display: grid; gap: .55rem; }
    .doc-list li { display: flex; align-items: center; gap: .75rem; padding: .7rem .8rem; border-radius: 14px; border: 1px solid var(--line); background: var(--surface); }
    .doc-list li.ok { border-color: color-mix(in srgb, var(--brand) 35%, var(--line)); background: color-mix(in srgb, var(--brand) 4%, var(--surface)); }
    .doc-state { width: 34px; height: 34px; border-radius: 10px; flex: none; display: grid; place-items: center; background: var(--bg); color: var(--ink-600); }
    .doc-list li.ok .doc-state { background: var(--brand); color: #fff; }
    .doc-txt { flex: 1; min-width: 0; display: flex; flex-direction: column; }
    .doc-txt strong { font-size: .9rem; }
    .doc-txt small { font-size: .76rem; color: var(--ink-600); }
    .doc-list li.ok .doc-txt small { color: var(--brand); font-weight: 600; }
    .doc-actions { display: flex; flex-wrap: wrap; gap: .4rem; justify-content: flex-end; }
    .rules { margin: .9rem 0; }
    .submit { width: 100%; justify-content: center; gap: .5rem; }
    .file-btn { position: relative; overflow: hidden; cursor: pointer; }
    .file-btn input { position: absolute; inset: 0; opacity: 0; cursor: pointer; }
    .file-btn:focus-within { outline: 2px solid var(--brand); outline-offset: 2px; }
    .file-btn.is-disabled { opacity: .55; pointer-events: none; }
    .sending { display: inline-flex; align-items: center; gap: .45rem; font-size: .86rem; font-weight: 600; color: var(--brand); }
    .spin { width: 16px; height: 16px; border-radius: 50%; border: 2px solid color-mix(in srgb, var(--brand) 25%, transparent);
      border-top-color: var(--brand); animation: spin .8s linear infinite; }
    .sent-h { margin: 1.3rem 0 .6rem; font-size: 1rem; }
    .sent-list { list-style: none; margin: 0; padding: 0; display: grid; gap: .4rem; }
    .sent-list li { display: flex; align-items: center; gap: .6rem; padding: .5rem .2rem; border-bottom: 1px solid var(--line); }
    .sent-list li > span { flex: 1; min-width: 0; }
    .sent-list kf-icon { color: var(--ink-600); flex: none; }
    .choose-head h2 { margin: 0 0 .25rem; font-size: 1.2rem; }
    .choose-head p { margin: 0 0 1.1rem; }
    .choices { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 260px), 1fr)); gap: .9rem; }
    .choice { display: flex; flex-direction: column; align-items: flex-start; gap: .8rem; padding: 1.1rem; text-align: left; font: inherit;
      color: var(--ink-900); background: var(--surface); border: 1.5px solid var(--line); border-radius: 18px; cursor: pointer;
      transition: border-color .15s, transform .15s, box-shadow .15s; }
    .choice:hover:not(:disabled) { border-color: var(--brand); transform: translateY(-2px); box-shadow: 0 16px 30px -22px var(--brand); }
    .choice:focus-visible { outline: 3px solid color-mix(in srgb, var(--brand) 40%, transparent); outline-offset: 2px; }
    .choice:disabled { opacity: .6; cursor: progress; }
    .choice-txt { display: flex; flex-direction: column; gap: .25rem; }
    .choice-txt strong { font-size: 1.02rem; }
    .choice-txt small { font-size: .84rem; color: var(--ink-600); line-height: 1.45; }
    .choice-go { margin-top: auto; display: inline-flex; align-items: center; gap: .35rem; font-weight: 700; font-size: .88rem; color: var(--brand); }
    .choice:hover .choice-go kf-icon { transform: translateX(3px); }
    .choice-go kf-icon { transition: transform .15s; }
    @keyframes spin { to { transform: rotate(360deg); } }
    @keyframes rise { from { opacity: 0; transform: translateY(-4px); } }
    @media (max-width: 640px) {
      .kyc-card { padding: 1rem; }
      .kyc-steps li { flex-direction: column; gap: .3rem; padding: .55rem .3rem; text-align: center; font-size: .74rem; }
      .kyc-steps .lbl { white-space: normal; }
      .doc-list li { flex-wrap: wrap; }
      .doc-actions { width: 100%; justify-content: flex-start; padding-left: calc(34px + .75rem); }
      .kyc-head { flex-wrap: wrap; }
      .kyc-title { flex: 1 1 calc(100% - 64px); }
      .kyc-head .pill { margin-left: calc(48px + .85rem); }
    }
    @media (prefers-reduced-motion: reduce) { .choice, .bar span, .change-box { transition: none; animation: none; } }
  `]
})
export class VerificationPage {
  private http = inject(HttpClient);
  readonly session = inject(SessionService);
  private i18n = inject(I18nService);
  readonly current = signal<VerificationView | null>(null);
  readonly loaded = signal(false);
  readonly busy = signal(false);
  readonly uploading = signal<string | null>(null);
  readonly error = signal<string | null>(null);
  readonly info = signal<string | null>(null);
  /** Demande de confirmation avant d'abandonner un dossier qui contient déjà des pièces. */
  readonly confirmChange = signal(false);
  readonly stepKeys = ['kyc.stepProfile', 'kyc.stepDocs', 'kyc.stepReview'];
  readonly stepIndex = computed(() => {
    const v = this.current();
    return !v ? 0 : v.status === 'DRAFT' ? 1 : 2;
  });
  rccm = '';
  taxId = '';
  owners = '';

  constructor() {
    this.load();
  }

  isIndividual(): boolean {
    return this.session.user()?.accountType === 'INDIVIDUAL';
  }

  choices(): string[] { return this.isIndividual() ? ['CLIENT', 'SUPPLIER'] : ['BUSINESS']; }
  profileIcon(p: string): string { return p === 'BUSINESS' ? 'building' : p === 'SUPPLIER' ? 'store' : 'user'; }
  docsKey(p: string): string { return p === 'BUSINESS' ? 'kyc.businessDocs' : p === 'SUPPLIER' ? 'kyc.supplierDocs' : 'kyc.clientDocs'; }
  tone(status: string): string { return status === 'VERIFIED' ? 'green' : status === 'REJECTED' ? 'red' : status === 'PENDING' ? 'amber' : 'gray'; }
  doneCount(v: VerificationView): number { return v.requiredDocuments.filter(d => this.has(v, d)).length; }

  /** « Changer de profil » : sans pièce déposée, retour immédiat au choix ; sinon, confirmation d'abord. */
  askChange(v: VerificationView): void {
    if (v.documents.length === 0) { this.abandon(v); } else { this.confirmChange.set(true); }
  }

  /** Abandonne le brouillon côté serveur et revient au choix du profil (ou au dossier précédent). */
  abandon(v: VerificationView): void {
    this.run(this.http.delete<void>(`${environment.apiBase}/verifications/${v.id}`), () => {
      this.confirmChange.set(false);
      this.current.set(null);
      this.load();
      setTimeout(() => window.scrollTo({ top: 0, behavior: 'smooth' }), 50);
    });
  }

  allowed(v: VerificationView): string[] {
    return v.profileType === 'BUSINESS' ? [...v.requiredDocuments, 'BENEFICIAL_OWNERS'] : v.requiredDocuments;
  }

  has(v: VerificationView, doc: string): boolean {
    return v.documents.some(d => d.documentType === doc);
  }

  complete(v: VerificationView): boolean {
    return v.requiredDocuments.every(d => this.has(v, d));
  }

  load(): void {
    this.http.get<VerificationView>(`${environment.apiBase}/verifications/me`, { observe: 'response' }).subscribe({
      next: (r: HttpResponse<VerificationView>) => { this.current.set(r.status === 204 ? null : r.body); this.loaded.set(true); },
      error: e => { this.loaded.set(true); this.error.set(errorMessage(e, this.i18n)); }
    });
  }

  start(profileType: string): void {
    this.run(this.http.post<VerificationView>(`${environment.apiBase}/verifications`, { profileType }), v => { this.confirmChange.set(false); this.current.set(v); });
  }

  photoOnly(doc: string): boolean {
    return PHOTO_ONLY.includes(doc);
  }

  facing(doc: string): CameraFacing {
    return SELFIE_DOCS.includes(doc) ? 'user' : 'environment';
  }

  guide(doc: string): CameraGuide {
    if (doc === 'FACE_PHOTO') { return 'face'; }
    if (doc === 'SELFIE_WITH_ID') { return 'selfie'; }
    if (CARD_DOCS.includes(doc)) { return 'card'; }
    return doc === 'PREMISES_PHOTO' ? 'none' : 'doc';
  }

  pick(v: VerificationView, type: string, ev: Event): void {
    const input = ev.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (file) { void this.upload(v, type, file); }
  }

  /**
   * Les photos sont redressées, allégées et débarrassées de leurs métadonnées (position GPS) avant l'envoi.
   * Les PDF partent tels quels. Le serveur revérifie le type réel du fichier.
   */
  async upload(v: VerificationView, type: string, file: File): Promise<void> {
    this.error.set(null);
    this.info.set(null);
    let body: Blob = file;
    let name = file.name || 'document';
    const pdf = file.type === 'application/pdf' || /\.pdf$/i.test(name);
    if (pdf) {
      if (this.photoOnly(type)) { this.error.set(this.i18n.t('errors.PHOTO_REQUIRED')); return; }
    } else if (isImage(file)) {
      try {
        body = await toJpeg(file, { maxSide: DOC_SIDE, quality: 0.9 });
        name = name.replace(/\.[^.]*$/, '') + '.jpg';
      } catch {
        // Image que le navigateur ne sait pas lire : envoyée telle quelle si c'est un JPEG/PNG, sinon refusée.
        if (!/^image\/(jpeg|png)$/.test(file.type)) { this.error.set(this.i18n.t('kyc.imageUnreadable')); return; }
      }
    } else {
      this.error.set(this.i18n.t('errors.FILE_TYPE_NOT_ALLOWED'));
      return;
    }
    if (body.size > MAX_UPLOAD) { this.error.set(this.i18n.t('errors.FILE_TOO_LARGE')); return; }
    const fd = new FormData();
    fd.append('type', type);
    fd.append('file', body, name);
    this.uploading.set(type);
    this.run(this.http.post(`${environment.apiBase}/verifications/${v.id}/documents`, fd), () => {
      this.uploading.set(null);
      this.info.set(this.i18n.t('kyc.docReceived', { doc: this.i18n.t('kyc.doc.' + type) }));
      this.load();
    }, () => this.uploading.set(null));
  }

  submit(v: VerificationView): void {
    const body = v.profileType === 'BUSINESS' ? { rccmNumber: this.rccm, taxId: this.taxId, beneficialOwnersInfo: this.owners } : {};
    this.run(this.http.post<VerificationView>(`${environment.apiBase}/verifications/${v.id}/submit`, body), r => {
      this.current.set(r);
      this.info.set(this.i18n.t('kyc.submitted'));
      this.session.reloadUser().catch(() => {});
    });
  }

  view(docId: number): void {
    this.http.get(`${environment.apiBase}/verifications/documents/${docId}`, { responseType: 'blob' }).subscribe({
      next: blob => { const url = URL.createObjectURL(blob); window.open(url, '_blank', 'noopener'); setTimeout(() => URL.revokeObjectURL(url), 60000); },
      error: e => this.error.set(errorMessage(e, this.i18n))
    });
  }

  private run<T>(obs: import('rxjs').Observable<T>, ok: (v: T) => void, failed?: () => void): void {
    this.busy.set(true);
    this.error.set(null);
    this.info.set(null);
    obs.subscribe({
      next: v => { this.busy.set(false); ok(v); },
      error: e => { this.busy.set(false); failed?.(); this.error.set(errorMessage(e, this.i18n)); }
    });
  }
}
