import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, computed, effect, inject, input, signal, untracked, viewChild } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { interval } from 'rxjs';
import { ChatConversation, ChatMessage, ChatService } from '../../core/chat.service';
import { SessionService } from '../../core/session.service';
import { I18nService } from '../../core/i18n.service';
import { errorMessage } from '../../core/api';
import { TranslatePipe } from '../../shared/pipes';
import { IconComponent } from '../../shared/icon';
import { AvatarComponent } from '../../shared/avatar';
import { ConfirmDialogComponent } from '../../shared/confirm-dialog';

const THREAD_POLL_MS = 4000;
const LIST_POLL_MS = 15000;
const MAX_BODY = 2000;

type Tab = 'mine' | 'support' | 'guests';

/**
 * Messagerie façon WhatsApp, partagée par l'espace utilisateur et la console :
 * - utilisateurs : discussions entre clients, fournisseurs et entreprises (par ID KIFAA) et avec le service client ;
 * - personnel : boîte du service client (permission SUPPORT_CHAT) et messages à n'importe quel compte (CHAT_ANYONE).
 * Actualisation par interrogation régulière (4 s dans une discussion ouverte, 15 s pour la liste).
 */
@Component({
  selector: 'kf-chat-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, RouterLink, TranslatePipe, IconComponent, AvatarComponent, ConfirmDialogComponent],
  host: { '[class.has-thread]': '!!selectedId()' },
  template: `
    <div class="wa">
      <!-- Liste des discussions -->
      <aside class="list" [attr.aria-label]="'chat.title' | t">
        <header class="lh">
          <h2>{{ 'chat.title' | t }}</h2>
          @if (canStart()) {
            <button type="button" class="btn btn-primary btn-sm" (click)="openNew()"><kf-icon name="plus" [size]="15" /><span>{{ 'chat.new' | t }}</span></button>
          }
        </header>
        @if (staff() && canSupport()) {
          <div class="tabs" role="tablist">
            <button type="button" role="tab" [attr.aria-selected]="tab() === 'support'" [class.on]="tab() === 'support'" (click)="setTab('support')">
              {{ 'chat.tabSupport' | t }} @if (chat.unread().support) { <b class="badge">{{ chat.unread().support }}</b> }</button>
            <button type="button" role="tab" [attr.aria-selected]="tab() === 'mine'" [class.on]="tab() === 'mine'" (click)="setTab('mine')">
              {{ 'chat.tabMine' | t }} @if (chat.unread().mine) { <b class="badge">{{ chat.unread().mine }}</b> }</button>
            <button type="button" role="tab" [attr.aria-selected]="tab() === 'guests'" [class.on]="tab() === 'guests'" (click)="setTab('guests')">
              {{ 'chat.tabGuests' | t }} @if (chat.unread().guests) { <b class="badge">{{ chat.unread().guests }}</b> }</button>
          </div>
        }
        <div class="search">
          <kf-icon name="search" [size]="15" />
          <input type="search" [ngModel]="q()" (ngModelChange)="onSearch($event)" [placeholder]="'chat.search' | t" [attr.aria-label]="'chat.search' | t" />
        </div>
        @if (tab() === 'support' || tab() === 'guests') {
          <label class="only"><input type="checkbox" [ngModel]="unreadOnly()" (ngModelChange)="unreadOnly.set($event); loadList()" /> {{ 'chat.unreadOnly' | t }}</label>
        }

        <div class="items">
          @if (!staff() && !supportConv()) {
            <button type="button" class="item support" (click)="contactSupport()">
              <span class="av sup"><kf-icon name="headphones" [size]="18" /></span>
              <span class="meta"><strong>{{ 'chat.supportName' | t }}</strong><small>{{ 'chat.supportHint' | t }}</small></span>
            </button>
          }
          @for (c of filtered(); track c.id) {
            <a class="item" [routerLink]="link(c)" [class.active]="isActive(c)" [class.unread]="c.unread > 0">
              <span class="av-wrap">
                @if (c.other.kind === 'SUPPORT') { <span class="av sup"><kf-icon name="headphones" [size]="18" /></span> }
                @else if (c.kind === 'GUEST') { <span class="av guest"><kf-icon name="user" [size]="18" /></span> }
                @else { <kf-avatar class="av" [code]="c.other.userCode" [name]="c.other.name" [photo]="c.other.hasPhoto" [letters]="2" /> }
                @if (c.other.online) { <i class="dot" [attr.aria-label]="'chat.online' | t"></i> }
              </span>
              <span class="meta">
                <span class="row1"><strong>{{ c.other.name }}</strong><time>{{ shortTime(c.lastMessageAt) }}</time></span>
                <span class="row2">
                  <small>
                    @if (c.lastFromMe) { <kf-icon name="tick" [size]="13" /> }
                    @if (c.blockedByMe) { <em>{{ 'chat.blocked' | t }}</em> }
                    @else if (c.kind === 'GUEST' && !c.canWrite) { <em>{{ 'chat.guestClosed' | t }}</em> }
                    @else { {{ c.lastPreview ?? ('chat.noMessage' | t) }} }
                  </small>
                  @if (c.unread > 0) { <b class="badge">{{ c.unread }}</b> }
                </span>
              </span>
            </a>
          } @empty {
            @if (listLoaded()) {
              <div class="empty"><kf-icon name="message" [size]="22" /><p>{{ (tab() === 'support' ? 'chat.emptySupport' : tab() === 'guests' ? 'chat.emptyGuests' : 'chat.empty') | t }}</p></div>
            }
          }
        </div>
      </aside>

      <!-- Discussion ouverte -->
      <section class="pane">
        @if (conv(); as c) {
          <header class="th">
            <span class="av-wrap">
              @if (c.other.kind === 'SUPPORT') { <span class="av sup"><kf-icon name="headphones" [size]="18" /></span> }
              @else if (c.kind === 'GUEST') { <span class="av guest"><kf-icon name="user" [size]="18" /></span> }
              @else { <kf-avatar class="av" [code]="c.other.userCode" [name]="c.other.name" [photo]="c.other.hasPhoto" [letters]="2" /> }
              @if (c.other.online) { <i class="dot"></i> }
            </span>
            <div class="peer">
              <strong>{{ c.other.name }}</strong>
              <small>{{ status(c) }}</small>
              @if (c.kind === 'GUEST' && (c.email || c.phone)) {
                <small class="contact">{{ c.email ?? '' }}@if (c.email && c.phone) { · }{{ c.phone ?? '' }}
                  @if (c.notifyEmail) { · {{ 'chat.guestNotified' | t }} }</small>
              }
            </div>
            @if (c.kind === 'GUEST' && c.canWrite) {
              <button type="button" class="btn btn-outline-primary btn-sm" (click)="closeGuest()" [disabled]="closing()">
                <kf-icon name="lock" [size]="15" /><span>{{ 'chat.guestClose' | t }}</span></button>
            }
            @if (c.kind === 'DIRECT' && c.other.kind !== 'STAFF' && !staff()) {
              <button type="button" class="btn btn-outline-primary btn-sm" (click)="blockOpen.set(true)">
                <kf-icon name="shield" [size]="15" /><span>{{ (c.blockedByMe ? 'chat.unblock' : 'chat.block') | t }}</span></button>
            }
          </header>

          <div class="msgs" #scroller role="log" aria-live="polite" (scroll)="onScroll()">
            @if (hasMore()) {
              <button type="button" class="older" (click)="loadOlder()" [disabled]="loadingOlder()">{{ 'chat.older' | t }}</button>
            }
            @if (c.kind === 'SUPPORT' && !staff()) {
              <p class="notice"><kf-icon name="lock" [size]="13" />{{ 'chat.supportNotice' | t }}</p>
            }
            @for (m of messages(); track m.id) {
              @if (dayLabel($index); as d) { <p class="day"><span>{{ d }}</span></p> }
              <div class="b-row" [class.mine]="m.mine">
                <div class="bubble">
                  @if (!m.mine && m.senderName && (staff() || c.kind === 'SUPPORT')) { <small class="sender">{{ m.senderName }}</small> }
                  <p>{{ m.body }}</p>
                  <span class="stamp">{{ clock(m.createdAt) }}
                    @if (m.mine) {
                      <span class="ticks" [class.read]="m.read" [attr.aria-label]="(m.read ? 'chat.read' : 'chat.sent') | t">
                        <kf-icon name="tick" [size]="14" />@if (m.read) { <kf-icon name="tick" [size]="14" /> }
                      </span>
                    }
                  </span>
                </div>
              </div>
            } @empty {
              @if (threadLoaded()) { <div class="empty"><kf-icon name="send" [size]="20" /><p>{{ 'chat.startHint' | t }}</p></div> }
            }
          </div>

          @if (c.canWrite) {
            <form class="composer" (ngSubmit)="send()">
              <textarea name="body" rows="1" [(ngModel)]="body" [maxlength]="max" [placeholder]="'chat.placeholder' | t"
                        (keydown.enter)="onEnter($event)" [attr.aria-label]="'chat.placeholder' | t"></textarea>
              <button type="submit" class="send" [disabled]="sending() || !body.trim()" [attr.aria-label]="'chat.send' | t"><kf-icon name="send" [size]="18" /></button>
            </form>
          } @else {
            <p class="locked"><kf-icon name="lock" [size]="14" />{{ (c.kind === 'GUEST' ? 'chat.guestClosed' : c.blockedByMe ? 'chat.youBlocked' : 'chat.cannotWrite') | t }}</p>
          }
          @if (error()) { <p class="err" role="alert"><kf-icon name="alert" [size]="14" />{{ error() }}</p> }
        } @else {
          <div class="chat-empty">
            <span class="big"><kf-icon name="message" [size]="34" /></span>
            <h3>{{ 'chat.pickTitle' | t }}</h3>
            <p>{{ (staff() ? 'chat.pickStaff' : 'chat.pickUser') | t }}</p>
            @if (error()) { <p class="err" role="alert">{{ error() }}</p> }
          </div>
        }
      </section>
    </div>

    <kf-confirm-dialog [open]="newOpen()" [heading]="'chat.new' | t" [confirmLabel]="'chat.startBtn' | t" [cancelLabel]="'common.cancel' | t"
                       icon="message" [busy]="starting()" [confirmDisabled]="!validCode()" (confirmed)="start()" (cancelled)="newOpen.set(false)">
      <label class="fld">{{ 'chat.userId' | t }}
        <input [(ngModel)]="newCode" name="newCode" placeholder="KFXXXXXXXX" autocomplete="off" style="text-transform: uppercase" (keydown.enter)="start()" />
      </label>
      <p class="hint">{{ (staff() ? 'chat.userIdHintStaff' : 'chat.userIdHint') | t }}</p>
      @if (staff() && canSupport() && canAnyone()) {
        <fieldset class="via">
          <label><input type="radio" name="via" value="support" [(ngModel)]="via" /> {{ 'chat.viaSupport' | t }}</label>
          <label><input type="radio" name="via" value="direct" [(ngModel)]="via" /> {{ 'chat.viaDirect' | t }}</label>
        </fieldset>
      }
      @if (newError()) { <p class="err" role="alert">{{ newError() }}</p> }
    </kf-confirm-dialog>

    @if (conv(); as c) {
      <kf-confirm-dialog [open]="blockOpen()" [heading]="(c.blockedByMe ? 'chat.unblockTitle' : 'chat.blockTitle') | t: { name: c.other.name }"
                         [confirmLabel]="(c.blockedByMe ? 'chat.unblock' : 'chat.block') | t" [cancelLabel]="'common.cancel' | t"
                         [tone]="c.blockedByMe ? 'primary' : 'danger'" icon="shield" (confirmed)="toggleBlock()" (cancelled)="blockOpen.set(false)">
        <p>{{ (c.blockedByMe ? 'chat.unblockText' : 'chat.blockText') | t }}</p>
      </kf-confirm-dialog>
    }
  `,
  styles: [`
    :host { display: block; }
    .wa { display: grid; grid-template-columns: minmax(260px, 340px) 1fr; height: max(440px, calc(100dvh - 300px));
      border: 1px solid var(--line); border-radius: 18px; overflow: hidden; background: var(--surface); }
    .list { display: flex; flex-direction: column; border-right: 1px solid var(--line); min-height: 0; }
    .lh { display: flex; align-items: center; justify-content: space-between; gap: .5rem; padding: .9rem 1rem .5rem; }
    .lh h2 { margin: 0; font-size: 1.1rem; }
    .tabs { display: flex; gap: .25rem; margin: 0 1rem .5rem; padding: .2rem; background: var(--bg); border-radius: 10px; }
    .tabs button { flex: 1; border: 0; background: none; padding: .45rem; border-radius: 8px; font-weight: 600; font-size: .82rem; color: var(--ink-500); cursor: pointer;
      display: inline-flex; gap: .35rem; align-items: center; justify-content: center; }
    .tabs button.on { background: var(--surface); color: var(--ink-900, inherit); box-shadow: 0 1px 2px rgba(0,0,0,.08); }
    .search { display: flex; align-items: center; gap: .45rem; margin: 0 1rem .5rem; padding: 0 .7rem; border: 1px solid var(--line); border-radius: 10px; background: var(--bg); }
    .search input { border: 0; background: none; padding: .5rem 0; flex: 1; min-width: 0; outline: none; }
    .only { display: flex; gap: .4rem; align-items: center; margin: 0 1rem .5rem; font-size: .8rem; color: var(--ink-500); }
    .items { flex: 1; overflow-y: auto; min-height: 0; }
    .item { display: flex; gap: .7rem; align-items: center; width: 100%; padding: .65rem 1rem; border: 0; background: none; text-align: left;
      color: inherit; text-decoration: none; cursor: pointer; border-bottom: 1px solid var(--line); }
    .item:hover { background: var(--bg); }
    .item.active { background: color-mix(in srgb, var(--brand) 9%, transparent); }
    .item.support { background: color-mix(in srgb, var(--brand) 6%, transparent); }
    .av-wrap { position: relative; flex: none; }
    .av { width: 44px; height: 44px; border-radius: 50%; display: grid; place-items: center; font-weight: 700; font-size: .85rem;
      background: var(--blue-50); color: var(--blue-700); }
    .av.sup { background: var(--brand); color: #fff; }
    .av.guest { background: var(--surface-2, #e9ecef); color: var(--ink-2, #495057); border: 1px dashed var(--line, #ced4da); }
    .peer .contact { display: block; color: var(--ink-3, #6c757d); font-size: .74rem; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .dot { position: absolute; right: 1px; bottom: 1px; width: 11px; height: 11px; border-radius: 50%; background: #198754; border: 2px solid var(--surface); }
    .meta { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: .15rem; }
    .meta small { color: var(--ink-500); font-size: .8rem; }
    .row1, .row2 { display: flex; justify-content: space-between; align-items: center; gap: .5rem; }
    .row1 strong { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-size: .92rem; }
    .row1 time { font-size: .72rem; color: var(--ink-500); flex: none; }
    .row2 small { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; display: inline-flex; gap: .25rem; align-items: center; }
    .unread .row1 time { color: #198754; font-weight: 700; }
    .unread .row2 small { color: inherit; font-weight: 600; }
    .badge { min-width: 20px; height: 20px; padding: 0 6px; border-radius: 999px; background: #198754; color: #fff; font-size: .72rem;
      display: inline-grid; place-items: center; font-weight: 700; }
    .empty { text-align: center; color: var(--ink-500); padding: 2rem 1rem; display: grid; justify-items: center; gap: .4rem; }
    .empty p { margin: 0; font-size: .88rem; }
    .pane { display: flex; flex-direction: column; min-height: 0; min-width: 0;
      background: var(--bg) radial-gradient(color-mix(in srgb, var(--brand) 7%, transparent) 1px, transparent 1px) 0 0 / 18px 18px; }
    .th { display: flex; align-items: center; gap: .7rem; padding: .6rem 1rem; background: var(--surface); border-bottom: 1px solid var(--line); }
    .th .av { width: 38px; height: 38px; }
    .peer { flex: 1; min-width: 0; display: flex; flex-direction: column; align-items: flex-start; }
    .peer strong { max-width: 100%; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .peer small { color: var(--ink-500); font-size: .76rem; }
    .msgs { flex: 1; overflow-y: auto; padding: 1rem 5%; display: flex; flex-direction: column; gap: .3rem; min-height: 0; }
    .older { align-self: center; border: 1px solid var(--line); background: var(--surface); border-radius: 999px; padding: .3rem .9rem; font-size: .78rem; cursor: pointer; }
    .notice { align-self: center; max-width: 520px; text-align: center; font-size: .76rem; background: #f8f0d8; color: #7d6420; padding: .4rem .8rem;
      border-radius: 8px; display: inline-flex; gap: .35rem; align-items: center; margin: 0 0 .5rem; }
    .day { text-align: center; margin: .5rem 0; font-size: .72rem; font-weight: 600; color: var(--ink-500); }
    .day span { background: var(--surface); padding: .2rem .7rem; border-radius: 8px; box-shadow: 0 1px 1px rgba(0,0,0,.06); }
    .b-row { display: flex; }
    .b-row.mine { justify-content: flex-end; }
    .bubble { max-width: min(75%, 560px); padding: .4rem .6rem .3rem; border-radius: 4px 12px 12px 12px; background: var(--surface);
      box-shadow: 0 1px 1px rgba(0,0,0,.08); }
    .mine .bubble { border-radius: 12px 4px 12px 12px; background: color-mix(in srgb, var(--brand) 16%, var(--surface)); }
    .sender { display: block; font-size: .72rem; font-weight: 700; color: var(--brand); }
    .bubble p { margin: 0; white-space: pre-wrap; overflow-wrap: anywhere; font-size: .92rem; line-height: 1.4; }
    .stamp { display: flex; justify-content: flex-end; align-items: center; gap: .2rem; font-size: .66rem; color: var(--ink-500); margin-top: .1rem; }
    .ticks { display: inline-flex; color: var(--ink-500); }
    .ticks kf-icon + kf-icon { margin-left: -9px; }
    .ticks.read { color: var(--brand); }
    .composer { display: flex; gap: .5rem; align-items: flex-end; padding: .6rem .8rem; background: var(--surface); border-top: 1px solid var(--line); }
    .composer textarea { flex: 1; resize: none; max-height: 140px; border: 1px solid var(--line); border-radius: 22px; padding: .6rem 1rem; font: inherit; background: var(--bg); }
    .send { width: 44px; height: 44px; flex: none; border-radius: 50%; border: 0; background: var(--brand); color: #fff; display: grid; place-items: center; cursor: pointer; }
    .send:disabled { opacity: .45; cursor: default; }
    .locked { margin: 0; padding: .8rem; text-align: center; font-size: .85rem; color: var(--ink-500); background: var(--surface); border-top: 1px solid var(--line);
      display: flex; gap: .4rem; justify-content: center; align-items: center; }
    .err { color: var(--red-600, #dc3545); font-size: .82rem; margin: .4rem .8rem; display: flex; gap: .3rem; align-items: center; }
    .chat-empty { margin: auto; text-align: center; max-width: 360px; padding: 2rem; color: var(--ink-500); }
    .chat-empty h3 { color: var(--ink-900, inherit); margin: .8rem 0 .3rem; }
    .big { width: 72px; height: 72px; border-radius: 50%; display: inline-grid; place-items: center; background: var(--surface); color: var(--brand); }
    .fld { display: grid; gap: .35rem; font-weight: 600; font-size: .88rem; }
    .fld input { padding: .6rem .75rem; border: 1px solid var(--line); border-radius: 10px; font: inherit; }
    .hint { font-size: .8rem; color: var(--ink-500); margin: .5rem 0 0; }
    .via { border: 0; padding: 0; margin: .7rem 0 0; display: grid; gap: .35rem; font-size: .85rem; }
    @media (max-width: 820px) {
      .wa { grid-template-columns: 1fr; height: max(420px, calc(100dvh - 140px)); }
      .pane { display: none; }
      :host(.has-thread) .list { display: none; }
      :host(.has-thread) .pane { display: flex; }
      .msgs { padding: .8rem; }
      .bubble { max-width: 85%; }
    }
  `]
})
export class ChatPage {
  readonly chat = inject(ChatService);
  private readonly session = inject(SessionService);
  private readonly i18n = inject(I18nService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly destroy = inject(DestroyRef);

  /** Paramètre de route : discussion ouverte. */
  readonly id = input<string | undefined>();
  /** Donnée de route : espace utilisateur ou console. */
  readonly space = input<'user' | 'admin'>('user');
  /** Paramètre de route : discussion d'un visiteur non inscrit (console uniquement). */
  readonly gid = input<string | undefined>();

  readonly max = MAX_BODY;
  readonly staff = computed(() => this.space() === 'admin');
  readonly base = computed(() => this.staff() ? '/admin/messages' : '/app/messages');
  readonly canSupport = computed(() => { this.session.user(); return this.session.hasPermission('SUPPORT_CHAT'); });
  readonly canAnyone = computed(() => { this.session.user(); return this.session.hasPermission('CHAT_ANYONE'); });
  readonly canStart = computed(() => !this.staff() || this.canSupport() || this.canAnyone());
  readonly guest = computed(() => this.staff() && !!this.gid());
  readonly selectedId = computed(() => { const n = Number(this.guest() ? this.gid() : this.id()); return Number.isFinite(n) && n > 0 ? n : null; });
  /** Clé de la discussion ouverte : un identifiant de visiteur et un identifiant de discussion peuvent coïncider. */
  private readonly selectedKey = computed(() => { const id = this.selectedId(); return id ? (this.guest() ? 'g' : 'c') + id : null; });

  readonly tab = signal<Tab>('mine');
  readonly q = signal('');
  readonly unreadOnly = signal(false);
  readonly list = signal<ChatConversation[]>([]);
  readonly listLoaded = signal(false);
  readonly supportConv = computed(() => this.list().find(c => c.kind === 'SUPPORT') ?? null);
  readonly filtered = computed(() => {
    if (this.tab() !== 'mine') { return this.list(); }
    const q = this.q().trim().toLowerCase();
    return q ? this.list().filter(c => c.other.name.toLowerCase().includes(q) || (c.other.userCode ?? '').toLowerCase().includes(q)) : this.list();
  });

  readonly conv = signal<ChatConversation | null>(null);
  readonly messages = signal<ChatMessage[]>([]);
  readonly hasMore = signal(false);
  readonly threadLoaded = signal(false);
  readonly loadingOlder = signal(false);
  readonly sending = signal(false);
  readonly error = signal<string | null>(null);
  body = '';

  readonly newOpen = signal(false);
  readonly starting = signal(false);
  readonly newError = signal<string | null>(null);
  newCode = '';
  via: 'support' | 'direct' = 'support';
  readonly blockOpen = signal(false);
  readonly closing = signal(false);

  private readonly scroller = viewChild<ElementRef<HTMLElement>>('scroller');
  private stickToBottom = true;
  private searchTimer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    effect(() => {
      // Onglet par défaut de la console : la boîte du service client pour les agents.
      if (this.staff() && this.canSupport()) { untracked(() => this.tab.set(this.gid() ? 'guests' : 'support')); }
    });
    effect(() => {
      this.tab();
      untracked(() => this.loadList());
    });
    effect(() => {
      this.selectedKey();
      const id = this.selectedId();
      untracked(() => {
        this.conv.set(null); this.messages.set([]); this.threadLoaded.set(false); this.error.set(null); this.body = '';
        if (id) { this.loadThread(id, true); }
      });
    });
    // Ouverture directe : ?to=KFXXXX (depuis la fiche d'un compte ou la liste des utilisateurs actifs).
    const to = this.route.snapshot.queryParamMap.get('to');
    if (to) { queueMicrotask(() => { this.newCode = to; this.via = this.canSupport() ? 'support' : 'direct'; this.start(); }); }
    // Depuis la page Contact (?support=1) : un utilisateur connecté ouvre directement sa discussion avec le service client.
    if (!this.staff() && this.route.snapshot.queryParamMap.get('support') === '1') { queueMicrotask(() => this.contactSupport()); }

    interval(THREAD_POLL_MS).pipe(takeUntilDestroyed()).subscribe(() => {
      const id = this.selectedId();
      if (id && !document.hidden) { this.loadThread(id, false); }
    });
    interval(LIST_POLL_MS).pipe(takeUntilDestroyed()).subscribe(() => { if (!document.hidden) { this.loadList(); } });
    this.destroy.onDestroy(() => { if (this.searchTimer) { clearTimeout(this.searchTimer); } });
  }

  validCode(): boolean {
    return /^[A-Za-z0-9-]{4,20}$/.test(this.newCode.trim());
  }

  setTab(t: Tab): void {
    this.tab.set(t);
    this.q.set('');
  }

  onSearch(v: string): void {
    this.q.set(v);
    if (this.tab() === 'mine') { return; }
    if (this.searchTimer) { clearTimeout(this.searchTimer); }
    this.searchTimer = setTimeout(() => this.loadList(), 300);
  }

  loadList(): void {
    const obs = !this.staff() || this.tab() === 'mine' ? this.chat.conversations()
      : this.tab() === 'guests' ? this.chat.guestInbox(this.q(), this.unreadOnly())
      : this.chat.supportInbox(this.q(), this.unreadOnly());
    obs.subscribe({
      next: l => { this.list.set(l); this.listLoaded.set(true); },
      error: e => { this.listLoaded.set(true); this.error.set(errorMessage(e, this.i18n)); }
    });
    this.chat.refreshUnread();
  }

  /** Charge la page la plus récente et fusionne : nouveaux messages et accusés de lecture à jour. */
  private loadThread(id: number, first: boolean): void {
    const key = this.selectedKey();
    (this.guest() ? this.chat.guestThread(id) : this.chat.thread(id)).subscribe({
      next: t => {
        if (key !== this.selectedKey()) { return; }
        const known = this.messages();
        const lastKnown = known.length ? known[known.length - 1].id : 0;
        const fresh = new Map(t.messages.map(m => [m.id, m]));
        const older = known.filter(m => !fresh.has(m.id) && m.id < (t.messages[0]?.id ?? Infinity));
        this.messages.set([...older, ...t.messages]);
        if (first) { this.hasMore.set(t.hasMore); }
        this.conv.set(t.conversation);
        this.threadLoaded.set(true);
        const last = t.messages.length ? t.messages[t.messages.length - 1].id : 0;
        if (first || (last > lastKnown && this.stickToBottom)) { this.scrollDown(); }
        // La liste reflète la lecture (badge remis à zéro).
        this.list.update(l => l.map(c => c.id === id ? { ...c, unread: 0 } : c));
      },
      error: e => {
        if (first) { this.error.set(errorMessage(e, this.i18n)); this.threadLoaded.set(true); }
      }
    });
  }

  loadOlder(): void {
    const id = this.selectedId();
    const firstId = this.messages()[0]?.id;
    if (!id || !firstId) { return; }
    this.loadingOlder.set(true);
    const el = this.scroller()?.nativeElement;
    const prevHeight = el?.scrollHeight ?? 0;
    (this.guest() ? this.chat.guestThread(id, { before: firstId }) : this.chat.thread(id, { before: firstId })).subscribe({
      next: t => {
        this.messages.update(m => [...t.messages.filter(x => x.id < firstId), ...m]);
        this.hasMore.set(t.hasMore);
        this.loadingOlder.set(false);
        requestAnimationFrame(() => { if (el) { el.scrollTop = el.scrollHeight - prevHeight; } });
      },
      error: () => this.loadingOlder.set(false)
    });
  }

  onScroll(): void {
    const el = this.scroller()?.nativeElement;
    if (el) { this.stickToBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 80; }
  }

  private scrollDown(): void {
    this.stickToBottom = true;
    requestAnimationFrame(() => { const el = this.scroller()?.nativeElement; if (el) { el.scrollTop = el.scrollHeight; } });
  }

  onEnter(ev: Event): void {
    const k = ev as KeyboardEvent;
    if (k.shiftKey || k.isComposing) { return; }
    ev.preventDefault();
    this.send();
  }

  send(): void {
    const id = this.selectedId();
    const text = this.body.trim();
    if (!id || !text || this.sending()) { return; }
    this.sending.set(true);
    this.error.set(null);
    (this.guest() ? this.chat.guestSend(id, text) : this.chat.send(id, text)).subscribe({
      next: m => {
        this.body = '';
        this.messages.update(l => l.some(x => x.id === m.id) ? l : [...l, m]);
        this.sending.set(false);
        this.scrollDown();
        this.loadList();
      },
      error: e => { this.sending.set(false); this.error.set(errorMessage(e, this.i18n)); }
    });
  }

  contactSupport(): void {
    this.chat.openSupport().subscribe({
      next: c => { this.list.update(l => [c, ...l.filter(x => x.id !== c.id)]); this.router.navigate([this.base(), c.id]); },
      error: e => this.error.set(errorMessage(e, this.i18n))
    });
  }

  openNew(): void {
    this.newCode = '';
    this.newError.set(null);
    this.via = this.canSupport() ? 'support' : 'direct';
    this.newOpen.set(true);
  }

  start(): void {
    if (!this.validCode() || this.starting()) { return; }
    const asSupport = this.staff() && this.canSupport() && (this.via === 'support' || !this.canAnyone());
    this.starting.set(true);
    this.newError.set(null);
    (asSupport ? this.chat.startSupport(this.newCode) : this.chat.openDirect(this.newCode)).subscribe({
      next: c => {
        this.starting.set(false);
        this.newOpen.set(false);
        if (asSupport) { this.tab.set('support'); } else if (this.tab() !== 'mine') { this.tab.set('mine'); } else { this.loadList(); }
        this.router.navigate([this.base(), c.id], { replaceUrl: true });
      },
      error: e => {
        this.starting.set(false);
        const msg = errorMessage(e, this.i18n);
        if (this.newOpen()) { this.newError.set(msg); } else { this.error.set(msg); }
      }
    });
  }

  link(c: ChatConversation): unknown[] {
    return c.kind === 'GUEST' ? [this.base(), 'visitor', c.id] : [this.base(), c.id];
  }

  isActive(c: ChatConversation): boolean {
    return c.id === this.selectedId() && (c.kind === 'GUEST') === this.guest();
  }

  /** Clôture la discussion d'un visiteur : il ne peut plus y écrire et peut en ouvrir une nouvelle. */
  closeGuest(): void {
    const id = this.selectedId();
    if (!id || !this.guest() || this.closing()) { return; }
    this.closing.set(true);
    this.chat.guestClose(id).subscribe({
      next: () => { this.closing.set(false); this.loadThread(id, false); this.loadList(); },
      error: e => { this.closing.set(false); this.error.set(errorMessage(e, this.i18n)); }
    });
  }

  toggleBlock(): void {
    const c = this.conv();
    if (!c) { return; }
    this.chat.block(c.id, !c.blockedByMe).subscribe({
      next: () => { this.blockOpen.set(false); this.loadThread(c.id, false); this.loadList(); },
      error: e => { this.blockOpen.set(false); this.error.set(errorMessage(e, this.i18n)); }
    });
  }

  status(c: ChatConversation): string {
    if (c.other.kind === 'SUPPORT') { return this.i18n.t('chat.supportSub'); }
    if (c.kind === 'GUEST') {
      const seen = c.other.online ? this.i18n.t('chat.online') : c.other.lastSeenAt ? this.i18n.t('chat.lastSeen', { when: this.relative(c.other.lastSeenAt) }) : '';
      return this.i18n.t('chat.guestLabel') + (seen ? ' · ' + seen : '');
    }
    if (c.other.online) { return this.i18n.t('chat.online'); }
    if (c.other.lastSeenAt) { return this.i18n.t('chat.lastSeen', { when: this.relative(c.other.lastSeenAt) }); }
    const kinds: Record<string, string> = { STAFF: 'chat.kind.STAFF', BUSINESS: 'chat.kind.BUSINESS', INDIVIDUAL: 'chat.kind.INDIVIDUAL' };
    return kinds[c.other.kind] ? this.i18n.t(kinds[c.other.kind]) : '';
  }

  private locale(): string {
    return this.i18n.lang() === 'en' ? 'en-GB' : 'fr-FR';
  }

  clock(iso: string): string {
    return new Date(iso).toLocaleTimeString(this.locale(), { hour: '2-digit', minute: '2-digit' });
  }

  shortTime(iso: string | null): string {
    if (!iso) { return ''; }
    const d = new Date(iso);
    const days = dayDiff(d);
    if (days === 0) { return this.clock(iso); }
    if (days === 1) { return this.i18n.t('chat.yesterday'); }
    if (days < 7) { return d.toLocaleDateString(this.locale(), { weekday: 'short' }); }
    return d.toLocaleDateString(this.locale(), { day: '2-digit', month: '2-digit', year: '2-digit' });
  }

  private relative(iso: string): string {
    const d = new Date(iso);
    const days = dayDiff(d);
    if (days === 0) { return this.i18n.t('chat.todayAt', { time: this.clock(iso) }); }
    if (days === 1) { return this.i18n.t('chat.yesterdayAt', { time: this.clock(iso) }); }
    return d.toLocaleDateString(this.locale(), { day: 'numeric', month: 'short' });
  }

  dayLabel(i: number): string | null {
    const l = this.messages();
    const cur = new Date(l[i].createdAt);
    if (i > 0 && new Date(l[i - 1].createdAt).toDateString() === cur.toDateString()) { return null; }
    const days = dayDiff(cur);
    if (days === 0) { return this.i18n.t('chat.today'); }
    if (days === 1) { return this.i18n.t('chat.yesterday'); }
    return cur.toLocaleDateString(this.locale(), { weekday: 'long', day: 'numeric', month: 'long', year: days > 300 ? 'numeric' : undefined });
  }
}

function dayDiff(d: Date): number {
  const a = new Date(); a.setHours(0, 0, 0, 0);
  const b = new Date(d); b.setHours(0, 0, 0, 0);
  return Math.round((a.getTime() - b.getTime()) / 86400000);
}
