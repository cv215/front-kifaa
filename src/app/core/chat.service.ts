import { Injectable, inject, signal } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import { environment } from '../../environments/environment';
import { SessionService } from './session.service';

export interface ChatParty {
  userCode: string | null; name: string; kind: 'INDIVIDUAL' | 'BUSINESS' | 'STAFF' | 'SUPPORT' | 'DELETED' | string;
  hasPhoto: boolean; online: boolean; lastSeenAt: string | null;
}
export interface ChatConversation {
  id: number; kind: 'DIRECT' | 'SUPPORT' | 'GUEST'; other: ChatParty; lastPreview: string | null; lastMessageAt: string | null;
  lastFromMe: boolean; unread: number; blockedByMe: boolean; canWrite: boolean;
  /** Visiteurs non inscrits : coordonnées laissées (facultatives). */
  email?: string | null; phone?: string | null; notifyEmail?: boolean;
}
export interface ChatMessage { id: number; mine: boolean; senderName: string | null; body: string; createdAt: string; read: boolean; }
export interface ChatThread { conversation: ChatConversation; messages: ChatMessage[]; hasMore: boolean; }
export interface ChatUnread { mine: number; support: number; guests: number; }

/**
 * Messagerie KIFAA : discussions entre utilisateurs (par ID KIFAA), service client, et messages du personnel.
 * Le compteur de non-lus est partagé par les menus (espace utilisateur et console).
 */
@Injectable({ providedIn: 'root' })
export class ChatService {
  private readonly http = inject(HttpClient);
  private readonly session = inject(SessionService);
  private readonly base = `${environment.apiBase}/chat`;

  readonly unread = signal<ChatUnread>({ mine: 0, support: 0, guests: 0 });

  refreshUnread(): void {
    if (!this.session.isAuthenticated()) { return; }
    this.http.get<ChatUnread>(`${this.base}/unread`).subscribe({ next: u => this.unread.set(u), error: () => {} });
  }

  conversations(): Observable<ChatConversation[]> {
    return this.http.get<ChatConversation[]>(`${this.base}/conversations`);
  }

  supportInbox(q: string, unreadOnly: boolean): Observable<ChatConversation[]> {
    let p = new HttpParams().set('unreadOnly', unreadOnly);
    if (q.trim()) { p = p.set('q', q.trim()); }
    return this.http.get<ChatConversation[]>(`${this.base}/support/inbox`, { params: p });
  }

  openDirect(userCode: string): Observable<ChatConversation> {
    return this.http.post<ChatConversation>(`${this.base}/conversations/direct`, { userCode: userCode.trim().toUpperCase() });
  }

  openSupport(): Observable<ChatConversation> {
    return this.http.post<ChatConversation>(`${this.base}/conversations/support`, {});
  }

  startSupport(userCode: string): Observable<ChatConversation> {
    return this.http.post<ChatConversation>(`${this.base}/support/start`, { userCode: userCode.trim().toUpperCase() });
  }

  thread(id: number, opts: { after?: number; before?: number } = {}): Observable<ChatThread> {
    let p = new HttpParams();
    if (opts.after) { p = p.set('after', opts.after); }
    if (opts.before) { p = p.set('before', opts.before); }
    return this.http.get<ChatThread>(`${this.base}/conversations/${id}/messages`, { params: p })
      .pipe(tap(() => this.refreshUnread()));
  }

  send(id: number, body: string): Observable<ChatMessage> {
    return this.http.post<ChatMessage>(`${this.base}/conversations/${id}/messages`, { body });
  }

  // ---------- Visiteurs non inscrits (service client) ----------

  guestInbox(q: string, unreadOnly: boolean): Observable<ChatConversation[]> {
    let p = new HttpParams().set('unreadOnly', unreadOnly);
    if (q.trim()) { p = p.set('q', q.trim()); }
    return this.http.get<ChatConversation[]>(`${this.base}/guests`, { params: p });
  }

  guestThread(id: number, opts: { before?: number } = {}): Observable<ChatThread> {
    let p = new HttpParams();
    if (opts.before) { p = p.set('before', opts.before); }
    return this.http.get<ChatThread>(`${this.base}/guests/${id}/messages`, { params: p }).pipe(tap(() => this.refreshUnread()));
  }

  guestSend(id: number, body: string): Observable<ChatMessage> {
    return this.http.post<ChatMessage>(`${this.base}/guests/${id}/messages`, { body });
  }

  guestClose(id: number): Observable<unknown> {
    return this.http.post(`${this.base}/guests/${id}/close`, {});
  }

  block(id: number, on: boolean): Observable<unknown> {
    const url = `${this.base}/conversations/${id}/block`;
    return on ? this.http.post(url, {}) : this.http.delete(url);
  }
}
