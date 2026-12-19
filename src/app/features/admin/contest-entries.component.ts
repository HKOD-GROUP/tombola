import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { LucideAngularModule, Search } from 'lucide-angular';
import { Subject, Subscription, debounceTime } from 'rxjs';

import { AdminContestEntry, AdminContestEntryStatus, Page } from '../../core/models/esper.models';
import { AdminApiService } from '../../core/services/admin-api.service';
import { formatDateTimeShort } from '../../core/utils/format';
import { adminError } from './admin-ui';
import { ConfirmDialogComponent } from './confirm-dialog.component';
import { PagerComponent } from './pager.component';
import { TableSkeletonComponent } from './table-skeleton.component';

const STATUS_LABELS: Record<AdminContestEntryStatus, string> = { ACTIVE: 'Active', CANCELLED: 'Annulée' };
const STATUS_BADGES: Record<AdminContestEntryStatus, string> = { ACTIVE: 'badge-go', CANCELLED: 'badge-ink' };

/** Participations du concours : recherche, filtre de statut, annulation motivée. */
@Component({
  selector: 'app-admin-contest-entries',
  standalone: true,
  imports: [FormsModule, RouterLink, LucideAngularModule, PagerComponent, ConfirmDialogComponent, TableSkeletonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div data-tour="entries-filters" class="card mb-4 grid gap-3 p-4 sm:grid-cols-[1fr_190px]">
      <div class="relative">
        <label class="sr-only" for="entry-q">Rechercher une participation</label>
        <span class="pointer-events-none absolute inset-y-0 left-3 flex items-center text-ink-400"><lucide-icon [img]="icSearch" [size]="16" aria-hidden="true" /></span>
        <input id="entry-q" type="search" class="input !pl-9" placeholder="Numéro, référence de commande ou e-mail" [ngModel]="q()" (ngModelChange)="search$.next($event)" />
      </div>
      <div>
        <label class="sr-only" for="entry-status">Statut</label>
        <select id="entry-status" class="input" [ngModel]="status()" (ngModelChange)="status.set($event); reload()">
          <option value="">Tous les statuts</option>
          <option value="ACTIVE">Actives</option>
          <option value="CANCELLED">Annulées</option>
        </select>
      </div>
    </div>

    @if (notice()) {
      <p class="alert-success mb-4" role="status">{{ notice() }}</p>
    }
    @if (error()) {
      <div class="alert-error mb-4 flex flex-wrap items-center justify-between gap-3" role="alert">
        <span>{{ error() }}</span>
        <button type="button" class="btn-secondary btn-sm" (click)="load()">Réessayer</button>
      </div>
    }

    <div data-tour="entries-table" class="card overflow-x-auto" [class.opacity-60]="loading() && !!result()?.items?.length" [attr.aria-busy]="loading()">
      @if (loading()) {
        <p class="sr-only" role="status">Chargement…</p>
      }
      <table class="table-admin">
        <thead>
          <tr>
            <th>Numéro</th>
            <th class="hidden sm:table-cell">Commande</th>
            <th class="hidden md:table-cell">Client</th>
            <th class="hidden lg:table-cell">Attribuée le</th>
            <th>Statut</th>
            <th><span class="sr-only">Actions</span></th>
          </tr>
        </thead>
        @if (loading() && !result()?.items?.length) {
          <tbody adminTableSkeleton [cols]="['', 'hidden sm:table-cell', 'hidden md:table-cell', 'hidden lg:table-cell', '', 'text-right']" [rows]="7"></tbody>
        } @else {
        <tbody>
          @for (e of result()?.items ?? []; track e.id) {
            <tr>
              <td>
                <span class="whitespace-nowrap font-mono font-medium">{{ e.ticketNumber }}</span>
                <span class="block text-xs text-ink-500 sm:hidden">{{ e.orderReference }}</span>
                <span class="block break-all text-xs text-ink-500 md:hidden">{{ e.email }}</span>
              </td>
              <td class="hidden whitespace-nowrap sm:table-cell">
                @if (e.orderId) {
                  <a [routerLink]="['/admin/commandes', e.orderId]" class="font-mono">{{ e.orderReference || 'Voir la commande' }}</a>
                } @else {
                  <span class="font-mono">{{ e.orderReference || '—' }}</span>
                }
              </td>
              <td class="hidden md:table-cell">
                {{ e.firstName }} {{ e.lastName }}
                <span class="block break-all text-xs text-ink-500">{{ e.email }}</span>
              </td>
              <td class="hidden whitespace-nowrap lg:table-cell">{{ e.createdAt ? date(e.createdAt) : '—' }}</td>
              <td>
                <span [class]="badges[e.status] || 'badge-ink'">{{ labels[e.status] || e.status }}</span>
                @if (e.cancelReason) {
                  <span class="mt-0.5 block max-w-[220px] text-xs text-ink-500">{{ e.cancelReason }}</span>
                }
              </td>
              <td class="whitespace-nowrap text-right">
                @if (e.status === 'ACTIVE') {
                  <button data-tour="entries-cancel" type="button" class="btn-ghost btn-sm hover:!text-danger-600" (click)="askCancel(e)">Annuler<span class="sr-only"> la participation {{ e.ticketNumber }}</span></button>
                }
              </td>
            </tr>
          } @empty {
            <tr>
              <td colspan="6" class="!py-10 text-center text-ink-500">
                @if (error()) {
                  Liste indisponible.
                } @else if (filtered()) {
                  Aucune participation ne correspond à ces filtres.
                  <button type="button" class="ml-1 underline" (click)="clearFilters()">Effacer les filtres</button>
                } @else {
                  Aucune participation pour le moment.
                }
              </td>
            </tr>
          }
        </tbody>
        }
      </table>
    </div>
    <app-pager [page]="page()" [size]="pageSize" [total]="result()?.totalItems ?? 0" (pageChange)="page.set($event); load()" />

    <app-confirm-dialog
      [open]="!!toCancel()"
      title="Annuler cette participation ?"
      confirmLabel="Annuler la participation"
      cancelLabel="Retour"
      [busy]="cancelling()"
      (confirm)="cancelEntry()"
      (cancel)="toCancel.set(null)"
    >
      <p>
        La participation <strong class="font-mono font-medium">{{ toCancel()?.ticketNumber }}</strong> ne figurera plus dans les exports du tirage.
        Cette annulation est définitive.
      </p>
      <label class="label mt-3" for="cancel-reason">Motif (obligatoire)</label>
      <textarea id="cancel-reason" class="input" maxlength="300" [ngModel]="reason()" (ngModelChange)="reason.set($event); cancelError.set(null)"
        [class.!border-danger-600]="cancelError()"></textarea>
      @if (cancelError()) {
        <p class="field-error" role="alert">{{ cancelError() }}</p>
      }
    </app-confirm-dialog>
  `,
})
export class AdminContestEntriesComponent {
  private readonly api = inject(AdminApiService);

  readonly icSearch = Search;
  readonly labels = STATUS_LABELS;
  readonly badges = STATUS_BADGES;
  readonly date = formatDateTimeShort;

  readonly pageSize = 25;
  readonly q = signal('');
  readonly status = signal<AdminContestEntryStatus | ''>('');
  readonly page = signal(0);
  readonly result = signal<Page<AdminContestEntry> | null>(null);
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);
  readonly notice = signal<string | null>(null);
  readonly toCancel = signal<AdminContestEntry | null>(null);
  readonly reason = signal('');
  readonly cancelling = signal(false);
  readonly cancelError = signal<string | null>(null);
  readonly search$ = new Subject<string>();
  private request?: Subscription;

  constructor() {
    this.search$.pipe(debounceTime(300), takeUntilDestroyed()).subscribe((q) => {
      this.q.set(q);
      this.reload();
    });
    this.load();
  }

  filtered(): boolean {
    return !!(this.q().trim() || this.status());
  }

  clearFilters(): void {
    this.q.set('');
    this.status.set('');
    this.reload();
  }

  reload(): void {
    this.page.set(0);
    this.load();
  }

  load(): void {
    this.request?.unsubscribe();
    this.loading.set(true);
    this.error.set(null);
    this.request = this.api
      .contestEntries({ q: this.q().trim(), status: this.status() || null, page: this.page(), pageSize: this.pageSize })
      .subscribe({
        next: (r) => {
          this.result.set(r);
          this.loading.set(false);
        },
        error: (err: unknown) => {
          this.loading.set(false);
          this.error.set(adminError(err, 'Chargement des participations impossible.'));
        },
      });
  }

  askCancel(entry: AdminContestEntry): void {
    this.reason.set('');
    this.cancelError.set(null);
    this.notice.set(null);
    this.toCancel.set(entry);
  }

  cancelEntry(): void {
    const entry = this.toCancel();
    if (!entry) {
      return;
    }
    const reason = this.reason().trim();
    if (!reason) {
      this.cancelError.set('Indiquez le motif de l’annulation.');
      return;
    }
    this.cancelling.set(true);
    this.cancelError.set(null);
    this.api.cancelContestEntry(entry.id, reason).subscribe({
      next: () => {
        this.cancelling.set(false);
        this.toCancel.set(null);
        this.notice.set(`Participation ${entry.ticketNumber} annulée.`);
        this.load();
      },
      error: (err: unknown) => {
        this.cancelling.set(false);
        this.cancelError.set(adminError(err, 'Annulation impossible.'));
      },
    });
  }
}
