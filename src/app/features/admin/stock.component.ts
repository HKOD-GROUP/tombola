import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { LucideAngularModule, RefreshCw, Search } from 'lucide-angular';
import { Subscription } from 'rxjs';

import { AdminStockItem } from '../../core/models/esper.models';
import { AdminApiService } from '../../core/services/admin-api.service';
import { adminError } from './admin-ui';
import { TableSkeletonComponent } from './table-skeleton.component';

/** Stock par variante, modifiable en ligne (une requête par variante enregistrée). */
@Component({
  selector: 'app-admin-stock',
  standalone: true,
  imports: [FormsModule, RouterLink, LucideAngularModule, TableSkeletonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mb-5 flex flex-wrap items-center justify-between gap-3">
      <h1>Stock</h1>
      <button data-tour="stock-refresh" type="button" class="btn-secondary btn-sm" [disabled]="loading()" (click)="load()">
        <lucide-icon [img]="icRefresh" [size]="15" [class.spin]="loading()" aria-hidden="true" /> Actualiser
      </button>
    </div>
    <p data-tour="stock-legend" class="mb-4 text-sm text-ink-500">
      « Disponible » = quantité vendable. « Réservé » = articles bloqués par des commandes en cours de paiement ; ils reviennent en stock si le paiement n’aboutit pas.
    </p>

    <div class="card mb-4 flex flex-wrap items-center gap-x-6 gap-y-3 p-4">
      <div data-tour="stock-search" class="relative min-w-[200px] flex-1">
        <label class="sr-only" for="stock-q">Filtrer</label>
        <span class="pointer-events-none absolute inset-y-0 left-3 flex items-center text-ink-400"><lucide-icon [img]="icSearch" [size]="16" aria-hidden="true" /></span>
        <input id="stock-q" type="search" class="input !pl-9" placeholder="Produit, taille, couleur ou SKU" [ngModel]="q()" (ngModelChange)="q.set($event)" />
      </div>
      <label data-tour="stock-low" class="flex items-center gap-2.5 text-sm">
        <input type="checkbox" class="checkbox !mt-0" [ngModel]="lowOnly()" (ngModelChange)="lowOnly.set($event); load()" />
        Stock bas uniquement
      </label>
    </div>

    @if (notice()) {
      <p class="alert-success mb-4" role="status">{{ notice() }}</p>
    }
    @if (error()) {
      <p class="alert-error mb-4" role="alert">{{ error() }}</p>
    }

    <div data-tour="stock-table" class="card overflow-x-auto" [class.opacity-60]="loading() && items().length" [attr.aria-busy]="loading()">
      @if (loading()) {
        <p class="sr-only" role="status">Chargement…</p>
      }
      <table class="table-admin">
        <thead>
          <tr>
            <th>Variante</th>
            <th class="hidden md:table-cell">SKU</th>
            <th class="hidden text-right sm:table-cell">Réservé</th>
            <th>Disponible</th>
          </tr>
        </thead>
        @if (loading() && !items().length) {
          <tbody adminTableSkeleton [cols]="['', 'hidden md:table-cell', 'hidden text-right sm:table-cell', '']" [rows]="7"></tbody>
        } @else {
        <tbody>
          @for (s of visible(); track s.sku) {
            <tr>
              <td data-tour="stock-row">
                <a [routerLink]="['/admin/produits', s.productId]" class="font-medium no-underline hover:underline">{{ s.productName }}</a>
                <span class="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-600">
                  <span class="inline-block h-3 w-3 shrink-0 border border-ink-300" [style.background]="s.colorHex" aria-hidden="true"></span>
                  {{ s.size }} · {{ s.colorName }}
                  @if (s.low) { <span [class]="s.stock === 0 ? 'badge-danger' : 'badge-todo'">{{ s.stock === 0 ? 'Épuisé' : 'Stock bas' }}</span> }
                  @if (!s.productActive) { <span class="badge-ink">Produit inactif</span> } @else if (!s.active) { <span class="badge-ink">Variante inactive</span> }
                  @if (s.reserved > 0) { <span class="sm:hidden">{{ s.reserved }} réservé{{ s.reserved > 1 ? 's' : '' }}</span> }
                </span>
              </td>
              <td class="hidden font-mono text-xs text-ink-500 md:table-cell">{{ s.sku }}</td>
              <td class="hidden text-right tabular-nums sm:table-cell">{{ s.reserved }}</td>
              <td>
                <form data-tour="stock-input" class="flex items-center gap-2" (ngSubmit)="save(s)">
                  <label class="sr-only" [for]="'stock-' + s.sku">Stock disponible — {{ s.productName }}, {{ s.size }}, {{ s.colorName }}</label>
                  <input [id]="'stock-' + s.sku" [name]="'stock-' + s.sku" type="number" min="0" step="1" inputmode="numeric" class="input !w-24"
                    [class.!border-flame-500]="changed(s)" [class.!border-danger-600]="changed(s) && !valid(s)"
                    [ngModel]="drafts()[s.sku]" (ngModelChange)="setDraft(s.sku, $event)" />
                  <button type="submit" class="btn-secondary btn-sm" [disabled]="!changed(s) || !valid(s) || saving() === s.sku">
                    {{ saving() === s.sku ? '…' : 'OK' }}<span class="sr-only"> — enregistrer le stock</span>
                  </button>
                </form>
              </td>
            </tr>
          } @empty {
            <tr>
              <td colspan="4" class="!py-10 text-center text-ink-500">
                @if (loadFailed()) {
                  Stock indisponible. <button type="button" class="ml-1 underline" (click)="load()">Réessayer</button>
                } @else if (q().trim()) {
                  Aucune variante ne correspond à « {{ q().trim() }} ».
                } @else if (lowOnly()) {
                  Aucune variante en stock bas.
                } @else {
                  Aucune variante. Ajoutez des variantes depuis la fiche d’un produit.
                }
              </td>
            </tr>
          }
        </tbody>
        }
      </table>
    </div>
    @if (items().length) {
      <p data-tour="stock-count" class="hint">{{ visible().length }} variante{{ visible().length > 1 ? 's' : '' }} affichée{{ visible().length > 1 ? 's' : '' }} sur {{ items().length }}. Entrée ou « OK » enregistre la ligne.</p>
    }
  `,
})
export class AdminStockComponent {
  /** `?bas=1` depuis le tableau de bord. */
  readonly bas = input<string | undefined>(undefined);
  private readonly api = inject(AdminApiService);

  readonly icRefresh = RefreshCw;
  readonly icSearch = Search;

  readonly items = signal<AdminStockItem[]>([]);
  /** Valeurs en cours de saisie, par SKU (`null` : champ vidé). */
  readonly drafts = signal<Record<string, number | null>>({});
  readonly q = signal('');
  readonly lowOnly = signal(false);
  readonly loading = signal(true);
  readonly loadFailed = signal(false);
  readonly saving = signal<string | null>(null);
  readonly error = signal<string | null>(null);
  readonly notice = signal<string | null>(null);
  private request?: Subscription;

  readonly visible = computed(() => {
    const q = this.q().trim().toLowerCase();
    if (!q) {
      return this.items();
    }
    return this.items().filter((s) => `${s.productName} ${s.size} ${s.colorName} ${s.sku}`.toLowerCase().includes(q));
  });

  constructor() {
    queueMicrotask(() => {
      if (this.bas()) {
        this.lowOnly.set(true);
      }
      this.load();
    });
  }

  load(): void {
    this.request?.unsubscribe();
    this.loading.set(true);
    this.loadFailed.set(false);
    this.error.set(null);
    this.request = this.api.stock(this.lowOnly()).subscribe({
      next: (list) => {
        this.items.set(list);
        this.drafts.set(Object.fromEntries(list.map((s) => [s.sku, s.stock])));
        this.loading.set(false);
      },
      error: (err: unknown) => {
        this.loading.set(false);
        this.loadFailed.set(true);
        this.items.set([]);
        this.error.set(adminError(err, 'Chargement du stock impossible.'));
      },
    });
  }

  setDraft(sku: string, value: number | string | null): void {
    const parsed = value === null || value === '' ? null : Number(value);
    this.drafts.update((m) => ({ ...m, [sku]: parsed }));
  }

  changed(item: AdminStockItem): boolean {
    return this.drafts()[item.sku] !== item.stock;
  }

  valid(item: AdminStockItem): boolean {
    const value = this.drafts()[item.sku];
    return value !== null && Number.isInteger(value) && value >= 0;
  }

  save(item: AdminStockItem): void {
    const value = this.drafts()[item.sku];
    if (!this.changed(item) || this.saving()) {
      return;
    }
    if (value === null || !Number.isInteger(value) || value < 0) {
      this.notice.set(null);
      this.error.set('Le stock doit être un nombre entier positif ou nul.');
      return;
    }
    this.error.set(null);
    this.notice.set(null);
    this.saving.set(item.sku);
    this.api.updateStock(item.sku, value).subscribe({
      next: (updated) => {
        this.saving.set(null);
        // La réponse porte l'état réel (stock, réservé, indicateur « bas ») ; à défaut, on applique la valeur saisie.
        const next: AdminStockItem = updated?.sku ? updated : { ...item, stock: value };
        this.items.update((list) => list.map((s) => (s.sku === item.sku ? next : s)));
        this.drafts.update((m) => ({ ...m, [item.sku]: next.stock }));
        this.notice.set(`Stock de « ${item.productName} — ${item.size} / ${item.colorName} » : ${next.stock}.`);
      },
      error: (err: unknown) => {
        this.saving.set(null);
        this.error.set(adminError(err, 'Mise à jour du stock impossible.'));
      },
    });
  }
}
