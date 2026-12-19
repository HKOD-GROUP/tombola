import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { LucideAngularModule, Pencil, Plus, Search, Trash2 } from 'lucide-angular';
import { Subject, Subscription, debounceTime } from 'rxjs';

import { AdminCategory, AdminProduct, Page, Universe } from '../../core/models/esper.models';
import { AdminApiService } from '../../core/services/admin-api.service';
import { formatEuros } from '../../core/utils/format';
import { UNIVERSE_LABELS, UNIVERSE_OPTIONS, adminError } from './admin-ui';
import { ConfirmDialogComponent } from './confirm-dialog.component';
import { PagerComponent } from './pager.component';
import { TableSkeletonComponent } from './table-skeleton.component';

@Component({
  selector: 'app-admin-products',
  standalone: true,
  imports: [FormsModule, RouterLink, LucideAngularModule, PagerComponent, ConfirmDialogComponent, TableSkeletonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mb-5 flex flex-wrap items-center justify-between gap-3">
      <h1>Produits</h1>
      <a data-tour="products-new" routerLink="/admin/produits/nouveau" class="btn-primary btn-sm">
        <lucide-icon [img]="icPlus" [size]="16" aria-hidden="true" /> Nouveau produit
      </a>
    </div>

    <div data-tour="products-filters" class="card mb-4 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-[1fr_150px_200px_150px]">
      <div class="relative">
        <label class="sr-only" for="q">Rechercher un produit</label>
        <span class="pointer-events-none absolute inset-y-0 left-3 flex items-center text-ink-400"><lucide-icon [img]="icSearch" [size]="16" aria-hidden="true" /></span>
        <input id="q" type="search" class="input !pl-9" placeholder="Nom, slug ou SKU" [ngModel]="q()" (ngModelChange)="search$.next($event)" />
      </div>
      <div>
        <label class="sr-only" for="universe">Univers</label>
        <select id="universe" class="input" [ngModel]="universe()" (ngModelChange)="universe.set($event); reload()">
          <option value="">Tous les univers</option>
          @for (u of universes; track u.value) {
            <option [value]="u.value">{{ u.label }}</option>
          }
        </select>
      </div>
      <div>
        <label class="sr-only" for="category">Catégorie</label>
        <select id="category" class="input" [ngModel]="category()" (ngModelChange)="category.set($event); reload()">
          <option value="">Toutes les catégories</option>
          @for (c of categories(); track c.id) {
            <option [value]="c.slug">{{ c.name }}</option>
          }
        </select>
      </div>
      <div>
        <label class="sr-only" for="active">État</label>
        <select id="active" class="input" [ngModel]="active()" (ngModelChange)="active.set($event); reload()">
          <option value="">Actifs et inactifs</option>
          <option value="true">Actifs</option>
          <option value="false">Inactifs</option>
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

    <div data-tour="products-table" class="card overflow-x-auto" [class.opacity-60]="loading() && !!result()?.items?.length" [attr.aria-busy]="loading()">
      @if (loading()) {
        <p class="sr-only" role="status">Chargement…</p>
      }
      <table class="table-admin">
        <thead>
          <tr>
            <th>Produit</th>
            <th class="hidden md:table-cell">Univers</th>
            <th class="hidden md:table-cell">Catégorie</th>
            <th class="text-right">Prix</th>
            <th class="hidden text-right sm:table-cell">Stock</th>
            <th class="hidden sm:table-cell">État</th>
            <th><span class="sr-only">Actions</span></th>
          </tr>
        </thead>
        @if (loading() && !result()?.items?.length) {
          <tbody adminTableSkeleton [cols]="['', 'hidden md:table-cell', 'hidden md:table-cell', 'text-right', 'hidden text-right sm:table-cell', 'hidden sm:table-cell', 'text-right']" [rows]="7" [thumb]="true"></tbody>
        } @else {
        <tbody>
          @for (p of result()?.items ?? []; track p.id) {
            <tr>
              <td>
                <a data-tour="products-link" [routerLink]="['/admin/produits', p.id]" class="flex items-center gap-3 no-underline">
                  <span class="flex h-12 w-10 shrink-0 items-center justify-center overflow-hidden bg-mist">
                    @if (cover(p); as src) {
                      <img [src]="src" alt="" class="h-full w-full object-cover" loading="lazy" />
                    }
                  </span>
                  <span class="min-w-0">
                    <span class="block font-medium">{{ p.name }}</span>
                    <span class="block text-xs text-ink-500">
                      {{ p.variants.length }} variante{{ p.variants.length > 1 ? 's' : '' }}
                      <span class="md:hidden"> · {{ universeLabels[p.universe] }}</span>
                      <span class="sm:hidden"> · stock {{ p.totalStock }}{{ p.active ? '' : ' · inactif' }}</span>
                    </span>
                  </span>
                </a>
              </td>
              <td class="hidden md:table-cell">{{ universeLabels[p.universe] }}</td>
              <td class="hidden md:table-cell">{{ p.categoryName || '—' }}</td>
              <td class="whitespace-nowrap text-right tabular-nums">
                {{ euros(p.priceCents) }}
                @if (p.compareAtPriceCents) {
                  <span class="block text-xs text-ink-400 line-through">{{ euros(p.compareAtPriceCents) }}</span>
                }
              </td>
              <td class="hidden text-right tabular-nums sm:table-cell">{{ p.totalStock }}</td>
              <td class="hidden sm:table-cell">
                <span data-tour="products-badges" class="flex flex-wrap gap-1">
                  <span [class]="p.active ? 'badge-go' : 'badge-ink'">{{ p.active ? 'Actif' : 'Inactif' }}</span>
                  @if (p.soldOut) { <span class="badge-danger">Épuisé</span> }
                  @if (p.featured) { <span class="badge-dark">En avant</span> }
                  @if (p.isNew) { <span class="badge-ink">Nouveau</span> }
                </span>
              </td>
              <td data-tour="products-row-actions" class="whitespace-nowrap text-right">
                <a [routerLink]="['/admin/produits', p.id]" class="icon-btn !h-9 !w-9" [attr.aria-label]="'Modifier ' + p.name" title="Modifier">
                  <lucide-icon [img]="icEdit" [size]="16" aria-hidden="true" />
                </a>
                <button type="button" class="icon-btn !h-9 !w-9 hover:!text-danger-600" [attr.aria-label]="'Supprimer ' + p.name" title="Supprimer" (click)="toDelete.set(p)">
                  <lucide-icon [img]="icTrash" [size]="16" aria-hidden="true" />
                </button>
              </td>
            </tr>
          } @empty {
            <tr>
              <td colspan="7" class="!py-10 text-center text-ink-500">
                @if (error()) {
                  Liste indisponible.
                } @else if (filtered()) {
                  Aucun produit ne correspond à ces filtres.
                  <button type="button" class="ml-1 underline" (click)="clearFilters()">Effacer les filtres</button>
                } @else {
                  Aucun produit pour le moment.
                  <a routerLink="/admin/produits/nouveau" class="ml-1">Créer le premier produit</a>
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
      [open]="!!toDelete()"
      title="Supprimer ce produit ?"
      confirmLabel="Supprimer"
      [busy]="deleting()"
      (confirm)="remove()"
      (cancel)="toDelete.set(null)"
    >
      « {{ toDelete()?.name }} » et ses {{ toDelete()?.variants?.length ?? 0 }} variante(s) seront supprimés définitivement.
      S’il a déjà été commandé, il sera seulement désactivé (retiré de la vente) pour préserver l’historique des commandes.
    </app-confirm-dialog>
  `,
})
export class AdminProductsComponent {
  private readonly api = inject(AdminApiService);

  readonly icPlus = Plus;
  readonly icSearch = Search;
  readonly icEdit = Pencil;
  readonly icTrash = Trash2;
  readonly universes = UNIVERSE_OPTIONS;
  readonly universeLabels = UNIVERSE_LABELS;
  readonly euros = (c: number) => formatEuros(c);

  readonly pageSize = 25;
  readonly q = signal('');
  readonly universe = signal<Universe | ''>('');
  readonly category = signal('');
  readonly active = signal<'' | 'true' | 'false'>('');
  readonly page = signal(0);
  readonly categories = signal<AdminCategory[]>([]);
  readonly result = signal<Page<AdminProduct> | null>(null);
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);
  readonly notice = signal<string | null>(null);
  readonly toDelete = signal<AdminProduct | null>(null);
  readonly deleting = signal(false);
  readonly search$ = new Subject<string>();
  private request?: Subscription;

  constructor() {
    this.search$.pipe(debounceTime(300), takeUntilDestroyed()).subscribe((q) => {
      this.q.set(q);
      this.reload();
    });
    // Le filtre par catégorie est un confort : son échec ne bloque pas la liste.
    this.api.categories().subscribe({
      next: (list) => this.categories.set([...list].sort((a, b) => a.position - b.position)),
      error: () => this.categories.set([]),
    });
    this.load();
  }

  filtered(): boolean {
    return !!(this.q().trim() || this.universe() || this.category() || this.active());
  }

  clearFilters(): void {
    this.q.set('');
    this.universe.set('');
    this.category.set('');
    this.active.set('');
    this.reload();
  }

  cover(p: AdminProduct): string | null {
    const images = [...(p.images ?? [])].sort((a, b) => a.position - b.position);
    return images[0]?.url ?? null;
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
      .products({
        q: this.q().trim(),
        universe: this.universe() || null,
        category: this.category(),
        active: this.active() === '' ? null : this.active() === 'true',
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
          this.error.set(adminError(err, 'Chargement des produits impossible.'));
        },
      });
  }

  remove(): void {
    const product = this.toDelete();
    if (!product) {
      return;
    }
    this.deleting.set(true);
    this.notice.set(null);
    this.api.deleteProduct(product.id).subscribe({
      next: (res) => {
        this.deleting.set(false);
        this.toDelete.set(null);
        this.notice.set(
          res?.outcome === 'DEACTIVATED'
            ? `« ${product.name} » a déjà été commandé : il a été désactivé et retiré de la vente, sans être supprimé.`
            : `« ${product.name} » a été supprimé.`,
        );
        // Dernier élément d'une page : on recule d'une page pour ne pas afficher une page vide.
        if ((this.result()?.items.length ?? 0) <= 1 && this.page() > 0 && res?.outcome !== 'DEACTIVATED') {
          this.page.update((n) => n - 1);
        }
        this.load();
      },
      error: (err: unknown) => {
        this.deleting.set(false);
        this.toDelete.set(null);
        this.error.set(adminError(err, 'Suppression impossible.'));
      },
    });
  }
}
