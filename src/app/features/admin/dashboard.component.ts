import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideAngularModule, RefreshCw } from 'lucide-angular';

import { AdminStats } from '../../core/models/esper.models';
import { AdminApiService } from '../../core/services/admin-api.service';
import { formatEuros } from '../../core/utils/format';
import { adminError } from './admin-ui';
import { DailyChartComponent } from './daily-chart.component';

@Component({
  selector: 'app-admin-dashboard',
  standalone: true,
  imports: [RouterLink, LucideAngularModule, DailyChartComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mb-5 flex flex-wrap items-center justify-between gap-3">
      <h1>Tableau de bord</h1>
      <button data-tour="dash-refresh" type="button" class="btn-secondary btn-sm" [disabled]="loading()" (click)="load()">
        <lucide-icon [img]="icRefresh" [size]="15" [class.spin]="loading()" aria-hidden="true" /> Actualiser
      </button>
    </div>

    @if (error()) {
      <div class="alert-error mb-4 flex flex-wrap items-center justify-between gap-3" role="alert">
        <span>{{ error() }}</span>
        <button type="button" class="btn-secondary btn-sm" (click)="load()">Réessayer</button>
      </div>
    }

    @if (stats(); as s) {
      <div data-tour="dash-kpis" class="grid grid-cols-2 gap-3 transition-opacity lg:grid-cols-4" [class.opacity-60]="loading()">
        <div class="card p-4">
          <p class="text-xs text-ink-500">Chiffre d’affaires</p>
          <p class="text-2xl font-medium tabular-nums">{{ euros(s.revenueCents) }}</p>
          <p class="text-xs text-ink-500">dont livraison {{ euros(s.shippingCents) }}</p>
        </div>
        <div class="card p-4">
          <p class="text-xs text-ink-500">Commandes payées</p>
          <p class="text-2xl font-medium tabular-nums">{{ s.paidOrders.toLocaleString('fr-FR') }}</p>
          <p class="text-xs text-ink-500">{{ s.pendingOrders }} en attente · {{ s.refundedOrders }} remboursée{{ s.refundedOrders > 1 ? 's' : '' }}</p>
        </div>
        <div class="card p-4">
          <p class="text-xs text-ink-500">Panier moyen</p>
          <p class="text-2xl font-medium tabular-nums">{{ euros(s.averageBasketCents) }}</p>
          <p class="text-xs text-ink-500">remises accordées {{ euros(s.discountCents) }}</p>
        </div>
        <div data-tour="dash-kpi-association" class="card p-4">
          <p class="text-xs text-ink-500">Reversé aux associations</p>
          <p class="text-2xl font-medium tabular-nums text-esper">{{ euros(s.associationCents) }}</p>
          <p class="text-xs text-ink-500">{{ s.associationPercent }} % de {{ euros(s.merchandiseCents) }} hors livraison</p>
        </div>
      </div>

      @if (s.toShip > 0 || s.unhandledMessages > 0) {
        <div data-tour="dash-alerts" class="mt-3 grid gap-3 sm:grid-cols-2">
          @if (s.toShip > 0) {
            <a routerLink="/admin/commandes" [queryParams]="{ expedition: 'TO_SHIP' }" class="alert-info block no-underline hover:border-ink-400">
              <strong class="font-medium">{{ s.toShip }}</strong> commande{{ s.toShip > 1 ? 's' : '' }} à expédier →
            </a>
          }
          @if (s.unhandledMessages > 0) {
            <a routerLink="/admin/messages" class="alert-info block no-underline hover:border-ink-400">
              <strong class="font-medium">{{ s.unhandledMessages }}</strong> message{{ s.unhandledMessages > 1 ? 's' : '' }} à traiter →
            </a>
          }
        </div>
      }

      <div class="mt-5 grid gap-5 xl:grid-cols-[1fr_360px]">
        <section data-tour="dash-chart" class="card p-5">
          <app-daily-chart [days]="s.daily" />
        </section>
        <section data-tour="dash-lowstock" class="card p-5">
          <div class="mb-3 flex items-center justify-between gap-3">
            <h2>Stocks bas</h2>
            <a routerLink="/admin/stock" [queryParams]="{ bas: 1 }" class="text-xs">Gérer le stock</a>
          </div>
          @if (s.lowStock.length) {
            <ul class="divide-y divide-line text-sm">
              @for (v of s.lowStock.slice(0, lowStockShown); track v.sku) {
                <li class="flex items-center justify-between gap-3 py-2">
                  <a [routerLink]="['/admin/produits', v.productId]" class="min-w-0 no-underline hover:underline">
                    <span class="block truncate">{{ v.productName }}</span>
                    <span class="block text-xs text-ink-500">{{ v.size }} · {{ v.colorName }}</span>
                  </a>
                  <span [class]="v.stock === 0 ? 'badge-danger' : 'badge-todo'" class="shrink-0 tabular-nums">
                    {{ v.stock === 0 ? 'Épuisé' : 'Reste ' + v.stock }}
                  </span>
                </li>
              }
            </ul>
            @if (s.lowStock.length > lowStockShown) {
              <p class="hint">Et {{ s.lowStock.length - lowStockShown }} autre{{ s.lowStock.length - lowStockShown > 1 ? 's' : '' }}.</p>
            }
          } @else {
            <p class="py-6 text-center text-sm text-ink-500">Aucune variante en stock bas.</p>
          }
        </section>
      </div>
    } @else if (loading()) {
      <div aria-busy="true">
        <p class="sr-only" role="status">Chargement…</p>
        <div aria-hidden="true">
          <div class="grid grid-cols-2 gap-3 lg:grid-cols-4">
            @for (i of [0, 1, 2, 3]; track i) {
              <div class="card p-4">
                <div class="py-0.5"><div class="skeleton h-3 w-24 max-w-full"></div></div>
                <div class="flex h-7 items-center"><div class="skeleton h-6 max-w-full" [style.width.px]="96 + i * 10"></div></div>
                <div class="py-0.5"><div class="skeleton h-3 max-w-full" [style.width.px]="150 - i * 12"></div></div>
              </div>
            }
          </div>
          <div class="mt-5 grid gap-5 xl:grid-cols-[1fr_360px]">
            <div class="card p-5">
              <div class="mb-3 flex h-9 items-center"><div class="skeleton h-5 w-52 max-w-full"></div></div>
              <!-- Même proportion que le graphique (720 × 230) : barres posées sur l'axe. -->
              <div class="flex aspect-[720/230] w-full items-end gap-[1.5%] pb-[4%] pl-[8%]">
                @for (b of chartBars; track $index) {
                  <div class="skeleton flex-1" [style.height.%]="b"></div>
                }
              </div>
            </div>
            <div class="card p-5">
              <div class="mb-3 flex items-center justify-between gap-3">
                <div class="skeleton h-5 w-24"></div>
                <div class="skeleton h-3 w-20"></div>
              </div>
              <div class="divide-y divide-line">
                @for (i of [0, 1, 2, 3, 4]; track i) {
                  <div class="flex items-center justify-between gap-3 py-2">
                    <div class="min-w-0 flex-1">
                      <div class="py-0.5"><div class="skeleton h-4 max-w-full" [style.width.px]="150 + (i % 3) * 24"></div></div>
                      <div class="py-0.5"><div class="skeleton h-3 w-20"></div></div>
                    </div>
                    <div class="skeleton h-5 w-16 shrink-0"></div>
                  </div>
                }
              </div>
            </div>
          </div>
        </div>
      </div>
    }
  `,
})
export class AdminDashboardComponent {
  private readonly api = inject(AdminApiService);
  readonly icRefresh = RefreshCw;
  readonly lowStockShown = 8;
  /** Hauteurs (en %) des barres du squelette de la courbe. */
  readonly chartBars = [35, 55, 42, 70, 48, 62, 85, 58, 40, 66, 78, 52, 60, 45];
  readonly stats = signal<AdminStats | null>(null);
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);
  readonly euros = (c: number) => formatEuros(c);

  constructor() {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.error.set(null);
    this.api.stats().subscribe({
      next: (s) => {
        this.stats.set(s);
        this.loading.set(false);
      },
      error: (err: unknown) => {
        this.loading.set(false);
        this.error.set(adminError(err, 'Statistiques indisponibles.'));
      },
    });
  }
}
