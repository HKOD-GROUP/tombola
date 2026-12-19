import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Download, LucideAngularModule, Search } from 'lucide-angular';
import { Subject, Subscription, debounceTime } from 'rxjs';

import { AdminOrder, OrderStatus, Page, ShippingStatus } from '../../core/models/esper.models';
import { AdminApiService, filenameFrom, saveBlob } from '../../core/services/admin-api.service';
import { formatDateTimeShort, formatEuros } from '../../core/utils/format';
import { ORDER_STATUS_BADGES, ORDER_STATUS_LABELS, SHIPPING_LABELS, adminError } from './admin-ui';
import { PagerComponent } from './pager.component';
import { TableSkeletonComponent } from './table-skeleton.component';

@Component({
  selector: 'app-admin-orders',
  standalone: true,
  imports: [FormsModule, RouterLink, LucideAngularModule, PagerComponent, TableSkeletonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mb-5 flex flex-wrap items-center justify-between gap-3">
      <h1>Commandes</h1>
      <button data-tour="orders-export" type="button" class="btn-secondary btn-sm" (click)="exportShipping()" [disabled]="exporting()">
        <lucide-icon [img]="icDownload" [size]="16" aria-hidden="true" />
        {{ exporting() ? 'Export…' : exportLabel() }}
      </button>
    </div>

    <div data-tour="orders-filters" class="card mb-4 grid gap-3 p-4 sm:grid-cols-[1fr_170px_170px]">
      <div data-tour="orders-search" class="relative">
        <label class="sr-only" for="q">Rechercher une commande</label>
        <span class="pointer-events-none absolute inset-y-0 left-3 flex items-center text-ink-400"><lucide-icon [img]="icSearch" [size]="16" aria-hidden="true" /></span>
        <input id="q" type="search" class="input !pl-9" placeholder="Référence, nom ou e-mail" [ngModel]="q()" (ngModelChange)="search$.next($event)" />
      </div>
      <div data-tour="orders-filter-status">
        <label class="sr-only" for="status">Statut</label>
        <select id="status" class="input" [ngModel]="status()" (ngModelChange)="status.set($event); reload()">
          <option value="">Tous les statuts</option>
          @for (s of statuses; track s.value) {
            <option [value]="s.value">{{ s.label }}</option>
          }
        </select>
      </div>
      <div data-tour="orders-filter-shipping">
        <label class="sr-only" for="shipping">Expédition</label>
        <select id="shipping" class="input" [ngModel]="shipping()" (ngModelChange)="shipping.set($event); reload()">
          <option value="">Toutes expéditions</option>
          <option value="TO_SHIP">À expédier</option>
          <option value="SHIPPED">Expédiées</option>
        </select>
      </div>
    </div>

    @if (error()) {
      <div class="alert-error mb-4 flex flex-wrap items-center justify-between gap-3" role="alert">
        <span>{{ error() }}</span>
        <button type="button" class="btn-secondary btn-sm" (click)="load()">Réessayer</button>
      </div>
    }

    <div data-tour="orders-table" class="card overflow-x-auto" [class.opacity-60]="loading() && !!result()?.items?.length" [attr.aria-busy]="loading()">
      @if (loading()) {
        <p class="sr-only" role="status">Chargement…</p>
      }
      <table class="table-admin">
        <thead>
          <tr>
            <th>Commande</th>
            <th class="hidden lg:table-cell">Date</th>
            <th class="hidden sm:table-cell">Client</th>
            <th class="hidden text-right md:table-cell">Articles</th>
            <th class="text-right">Total</th>
            <th>Statut</th>
          </tr>
        </thead>
        @if (loading() && !result()?.items?.length) {
          <tbody adminTableSkeleton [cols]="['', 'hidden lg:table-cell', 'hidden sm:table-cell', 'hidden text-right md:table-cell', 'text-right', '']" [rows]="7"></tbody>
        } @else {
        <tbody>
          @for (o of result()?.items ?? []; track o.id) {
            <tr>
              <td>
                <a [attr.data-tour]="o.status === 'PAID' ? (o.shippingStatus === 'SHIPPED' ? 'orders-link-shipped' : 'orders-link-toship') : 'orders-link'" [routerLink]="['/admin/commandes', o.id]" class="whitespace-nowrap font-mono font-medium">{{ o.reference }}</a>
                <span class="block text-xs text-ink-500 lg:hidden">{{ date(o.createdAt) }}</span>
                <span class="block text-xs text-ink-500 sm:hidden">{{ o.customer.firstName }} {{ o.customer.lastName }}</span>
              </td>
              <td class="hidden whitespace-nowrap lg:table-cell">{{ date(o.createdAt) }}</td>
              <td class="hidden sm:table-cell">
                {{ o.customer.firstName }} {{ o.customer.lastName }}
                <span class="block text-xs text-ink-500">{{ o.customer.email }}</span>
              </td>
              <td class="hidden text-right tabular-nums md:table-cell">{{ itemCount(o) }}</td>
              <td class="whitespace-nowrap text-right tabular-nums">{{ euros(o.totalCents) }}</td>
              <td>
                <span data-tour="orders-badges" class="flex flex-wrap gap-1">
                  <span [class]="statusBadges[o.status]">{{ statusLabels[o.status] }}</span>
                  @if (o.status === 'PAID' && o.shippingStatus) {
                    <span [class]="o.shippingStatus === 'SHIPPED' ? 'badge-ink' : 'badge-todo'">{{ shippingLabels[o.shippingStatus] }}</span>
                  }
                </span>
              </td>
            </tr>
          } @empty {
            <tr>
              <td colspan="6" class="!py-10 text-center text-ink-500">
                @if (error()) {
                  Liste indisponible.
                } @else if (filtered()) {
                  Aucune commande ne correspond à ces filtres.
                  <button type="button" class="ml-1 underline" (click)="clearFilters()">Effacer les filtres</button>
                } @else {
                  Aucune commande pour le moment.
                }
              </td>
            </tr>
          }
        </tbody>
        }
      </table>
    </div>
    <app-pager [page]="page()" [size]="pageSize" [total]="result()?.totalItems ?? 0" (pageChange)="page.set($event); load()" />
  `,
})
export class AdminOrdersComponent {
  /** `?expedition=TO_SHIP` depuis le tableau de bord. */
  readonly expedition = input<string | undefined>(undefined);
  private readonly api = inject(AdminApiService);

  readonly icSearch = Search;
  readonly icDownload = Download;
  readonly statusLabels = ORDER_STATUS_LABELS;
  readonly statusBadges = ORDER_STATUS_BADGES;
  readonly shippingLabels = SHIPPING_LABELS;
  readonly statuses = Object.entries(ORDER_STATUS_LABELS).map(([value, label]) => ({ value, label }));
  readonly euros = (c: number) => formatEuros(c);
  readonly date = formatDateTimeShort;

  readonly pageSize = 25;
  readonly q = signal('');
  readonly status = signal<OrderStatus | ''>('');
  readonly shipping = signal<ShippingStatus | ''>('');
  readonly page = signal(0);
  readonly result = signal<Page<AdminOrder> | null>(null);
  readonly loading = signal(false);
  readonly exporting = signal(false);
  readonly error = signal<string | null>(null);
  readonly search$ = new Subject<string>();
  private request?: Subscription;

  constructor() {
    this.search$.pipe(debounceTime(300), takeUntilDestroyed()).subscribe((q) => {
      this.q.set(q);
      this.reload();
    });
    queueMicrotask(() => {
      const expedition = this.expedition();
      if (expedition === 'TO_SHIP' || expedition === 'SHIPPED') {
        this.shipping.set(expedition);
        this.status.set('PAID');
      }
      this.load();
    });
  }

  /** L'export porte sur les commandes payées, restreint au filtre d'expédition choisi. */
  exportLabel(): string {
    switch (this.shipping()) {
      case 'TO_SHIP':
        return 'Exporter les commandes à expédier (CSV)';
      case 'SHIPPED':
        return 'Exporter les commandes expédiées (CSV)';
      default:
        return 'Exporter les commandes payées (CSV)';
    }
  }

  itemCount(order: AdminOrder): number {
    return (order.lines ?? []).reduce((n, l) => n + l.quantity, 0);
  }

  filtered(): boolean {
    return !!(this.q().trim() || this.status() || this.shipping());
  }

  clearFilters(): void {
    this.q.set('');
    this.status.set('');
    this.shipping.set('');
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
      .orders({
        status: this.status() || null,
        shippingStatus: this.shipping() || null,
        q: this.q().trim(),
        page: this.page(),
        pageSize: this.pageSize,
      })
      .subscribe({
        next: (r) => {
          this.result.set(r);
          this.loading.set(false);
        },
        error: (err: unknown) => {
          this.loading.set(false);
          this.error.set(adminError(err, 'Chargement des commandes impossible.'));
        },
      });
  }

  exportShipping(): void {
    this.exporting.set(true);
    this.error.set(null);
    this.api.exportShipping(this.shipping() || null).subscribe({
      next: (res) => {
        this.exporting.set(false);
        if (res.body) {
          saveBlob(res.body, filenameFrom(res, 'esper-expeditions.csv'));
        }
      },
      error: (err: unknown) => {
        this.exporting.set(false);
        // Réponse d'erreur reçue sous forme de Blob : le détail JSON n'est pas lisible directement.
        this.error.set(adminError(err, 'Export impossible.'));
      },
    });
  }
}
