import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Check, LucideAngularModule, Mail } from 'lucide-angular';
import { Subscription } from 'rxjs';

import { ContactMessage, Page } from '../../core/models/esper.models';
import { AdminApiService } from '../../core/services/admin-api.service';
import { formatDateTimeShort } from '../../core/utils/format';
import { adminError } from './admin-ui';
import { PagerComponent } from './pager.component';

type Filter = 'todo' | 'done' | 'all';

/** Messages reçus par le formulaire de contact. */
@Component({
  selector: 'app-admin-messages',
  standalone: true,
  imports: [FormsModule, LucideAngularModule, PagerComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mb-5 flex flex-wrap items-center justify-between gap-3">
      <h1>Messages</h1>
      <div data-tour="messages-filter">
        <label class="sr-only" for="msg-filter">Afficher</label>
        <select id="msg-filter" class="input !w-auto" [ngModel]="filter()" (ngModelChange)="filter.set($event); reload()">
          <option value="todo">À traiter</option>
          <option value="done">Traités</option>
          <option value="all">Tous les messages</option>
        </select>
      </div>
    </div>

    @if (error()) {
      <div class="alert-error mb-4 flex flex-wrap items-center justify-between gap-3" role="alert">
        <span>{{ error() }}</span>
        <button type="button" class="btn-secondary btn-sm" (click)="load()">Réessayer</button>
      </div>
    }

    @if (loading()) {
      <p class="sr-only" role="status">Chargement…</p>
    }
    <ul data-tour="messages-list" class="space-y-3" [class.opacity-60]="loading() && !!result()?.items?.length" [attr.aria-busy]="loading()">
      @for (m of result()?.items ?? []; track m.id) {
        <li data-tour="messages-item" class="card p-4 sm:p-5" [class.!border-l-2]="!m.handled" [class.!border-l-esper]="!m.handled">
          <div class="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
            <div class="min-w-0">
              <h2 class="break-words">{{ m.subject || 'Sans objet' }}</h2>
              <p class="break-all text-sm text-ink-600">
                {{ m.name }} · <a [href]="'mailto:' + m.email">{{ m.email }}</a>
              </p>
            </div>
            <div class="flex shrink-0 items-center gap-2 text-xs text-ink-500">
              <span class="whitespace-nowrap">{{ date(m.createdAt) }}</span>
              <span [class]="m.handled ? 'badge-ink' : 'badge-todo'">{{ m.handled ? 'Traité' : 'À traiter' }}</span>
            </div>
          </div>
          <p class="mt-3 whitespace-pre-line break-words text-sm leading-relaxed text-ink-800">{{ m.message }}</p>
          <div class="mt-4 flex flex-wrap gap-2">
            <a data-tour="messages-reply" class="btn-secondary btn-sm" [href]="replyLink(m)">
              <lucide-icon [img]="icMail" [size]="15" aria-hidden="true" /> Répondre par e-mail
            </a>
            @if (!m.handled) {
              <button data-tour="messages-handle" type="button" class="btn-primary btn-sm" [disabled]="marking() === m.id" (click)="markHandled(m)">
                <lucide-icon [img]="icCheck" [size]="15" aria-hidden="true" />
                {{ marking() === m.id ? 'Patientez…' : 'Marquer comme traité' }}
              </button>
            }
          </div>
        </li>
      } @empty {
        @if (loading()) {
          @for (i of [0, 1, 2, 3]; track i) {
            <li class="card p-4 sm:p-5" aria-hidden="true">
              <div class="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
                <div class="min-w-0">
                  <div class="py-0.5"><div class="skeleton h-5 max-w-full" [style.width.px]="180 + i * 28"></div></div>
                  <div class="py-0.5"><div class="skeleton h-4 w-56 max-w-full"></div></div>
                </div>
                <div class="skeleton h-5 w-36 shrink-0"></div>
              </div>
              <div class="mt-3 space-y-2 py-0.5">
                <div class="skeleton h-4 w-full"></div>
                <div class="skeleton h-4 w-2/3"></div>
              </div>
              <div class="mt-4 flex flex-wrap gap-2">
                <div class="skeleton h-9 w-44"></div>
                <div class="skeleton h-9 w-44"></div>
              </div>
            </li>
          }
        } @else {
        <li class="card px-4 py-10 text-center text-sm text-ink-500">
          @if (error()) {
            Messages indisponibles.
          } @else if (filter() === 'todo') {
            Aucun message à traiter.
          } @else if (filter() === 'done') {
            Aucun message traité.
          } @else {
            Aucun message reçu pour le moment.
          }
        </li>
        }
      }
    </ul>
    <app-pager [page]="page()" [size]="pageSize" [total]="result()?.totalItems ?? 0" (pageChange)="page.set($event); load()" />
  `,
})
export class AdminMessagesComponent {
  private readonly api = inject(AdminApiService);

  readonly icMail = Mail;
  readonly icCheck = Check;
  readonly date = formatDateTimeShort;

  readonly pageSize = 20;
  readonly filter = signal<Filter>('todo');
  readonly page = signal(0);
  readonly result = signal<Page<ContactMessage> | null>(null);
  readonly loading = signal(false);
  readonly marking = signal<string | null>(null);
  readonly error = signal<string | null>(null);
  private request?: Subscription;

  constructor() {
    this.load();
  }

  replyLink(m: ContactMessage): string {
    return `mailto:${m.email}?subject=${encodeURIComponent('Re: ' + (m.subject || 'Votre message'))}`;
  }

  reload(): void {
    this.page.set(0);
    this.load();
  }

  load(): void {
    this.request?.unsubscribe();
    this.loading.set(true);
    this.error.set(null);
    const filter = this.filter();
    this.request = this.api
      .messages({ handled: filter === 'all' ? null : filter === 'done', page: this.page(), pageSize: this.pageSize })
      .subscribe({
        next: (r) => {
          this.result.set(r);
          this.loading.set(false);
        },
        error: (err: unknown) => {
          this.loading.set(false);
          this.error.set(adminError(err, 'Chargement des messages impossible.'));
        },
      });
  }

  markHandled(message: ContactMessage): void {
    this.marking.set(message.id);
    this.error.set(null);
    this.api.markMessageHandled(message.id).subscribe({
      next: () => {
        this.marking.set(null);
        // Le message reste visible, marqué « Traité », jusqu'au prochain rechargement de la liste.
        this.result.update((r) => (r ? { ...r, items: r.items.map((m) => (m.id === message.id ? { ...m, handled: true } : m)) } : r));
      },
      error: (err: unknown) => {
        this.marking.set(null);
        this.error.set(adminError(err, 'Le message n’a pas pu être marqué comme traité.'));
      },
    });
  }
}
