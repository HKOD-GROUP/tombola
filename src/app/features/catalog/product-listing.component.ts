import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Params, Router, RouterLink } from '@angular/router';
import { LucideAngularModule, SlidersHorizontal, X } from 'lucide-angular';
import { Subject, catchError, combineLatest, distinctUntilChanged, map, of, startWith, switchMap, tap } from 'rxjs';

import { ColorSwatch, Page, ProductCard, ProductFacets, ProductQuery, ProductSort, Universe } from '../../core/models/esper.models';
import { CatalogService } from '../../core/services/catalog.service';
import { injectSsrStatusSetter } from '../../core/tokens/platform.tokens';
import { plural } from '../../core/utils/format';
import { ProductCardComponent } from '../../shared/components/product-card.component';
import { ProductGridSkeletonComponent } from '../../shared/components/product-grid-skeleton.component';

const PAGE_SIZE = 24;

/** Valeurs du paramètre d'URL `tri` ; `NEWEST` est le tri par défaut (paramètre absent). */
const SORT_BY_SLUG: Record<string, ProductSort> = {
  'prix-croissant': 'PRICE_ASC',
  'prix-decroissant': 'PRICE_DESC',
};
const SORT_OPTIONS: readonly { slug: string; label: string }[] = [
  { slug: '', label: 'Nouveautés' },
  { slug: 'prix-croissant', label: 'Prix croissant' },
  { slug: 'prix-decroissant', label: 'Prix décroissant' },
];

function csv(value: string | null): string[] {
  return (value ?? '')
    .split(',')
    .map((v) => v.trim())
    .filter(Boolean);
}

/**
 * Grille de produits avec filtres taille / couleur, tri et pagination.
 *
 * Tout l'état vit dans l'URL (`?taille=S,M&couleur=Noir&tri=prix-croissant&page=2`) :
 * la liste est rendue telle quelle par le serveur, partageable, et le bouton
 * « précédent » du navigateur fonctionne. Les filtres et la pagination sont de
 * vrais liens ; seul le tri (liste déroulante) passe par le routeur.
 *
 * Le périmètre (univers, catégorie, recherche) vient de la page hôte.
 */
@Component({
  selector: 'app-product-listing',
  standalone: true,
  imports: [RouterLink, LucideAngularModule, ProductCardComponent, ProductGridSkeletonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section [attr.aria-label]="label()" [attr.aria-busy]="loading()">
      <!-- Barre d'outils -->
      <div class="flex flex-wrap items-center gap-x-5 border-y border-line py-2">
          @if (facetsLoading()) {
            <!-- Facettes en cours de chargement : même encombrement que le bouton « Filtrer » -->
            <span class="flex h-12 shrink-0 items-center" aria-hidden="true"><span class="skeleton h-3.5 w-[5.5rem]"></span></span>
          } @else if (hasFacets()) {
            <button
              type="button"
              class="-ml-1 inline-flex h-12 shrink-0 items-center gap-2.5 px-1 text-xs font-medium uppercase tracking-label text-ink transition-colors duration-200 hover:text-esper"
              [attr.aria-expanded]="panelOpen()"
              aria-controls="filtres-liste"
              (click)="panelOpen.set(!panelOpen())"
            >
              <lucide-icon [img]="icFilters" [size]="16" [strokeWidth]="1.25" aria-hidden="true" />
              Filtrer
              @if (activeCount() > 0) {
                <span class="text-esper">({{ activeCount() }})</span>
              }
            </button>
          }
          <p class="order-last w-full pb-1 pt-2 text-xs uppercase tracking-[0.1em] text-ink-500 sm:order-none sm:w-auto sm:p-0" role="status">
            @if (showSkeleton()) {
              <span class="skeleton inline-block h-3 w-20 align-middle" aria-hidden="true"></span>
              <span class="sr-only">Chargement…</span>
            } @else if (page()) {
              {{ plural(page()!.totalItems, 'article') }}
            }
          </p>
        <label class="ml-auto flex min-w-0 items-center gap-3 text-xs uppercase tracking-[0.1em] text-ink-500">
          <span class="hidden sm:inline">Trier par</span>
          <span class="sr-only sm:hidden">Trier par</span>
          <select
            class="input !w-auto min-w-0 max-w-[12rem] text-sm"
            [value]="sortSlug()"
            (change)="setSort($any($event.target).value)"
          >
            @for (option of sortOptions; track option.slug) {
              <option [value]="option.slug" [selected]="option.slug === sortSlug()">{{ option.label }}</option>
            }
          </select>
        </label>
      </div>

      <!-- Filtres : de vrais liens, l'état est dans l'URL -->
      @if (hasFacets() && panelOpen()) {
        <div id="filtres-liste" class="grid animate-fade-in gap-8 border-b border-line py-7 md:grid-cols-2 md:gap-12">
          @if (facetSizes().length) {
            <div>
              <h2 class="eyebrow mb-3.5">Taille</h2>
              <ul class="flex flex-wrap gap-2">
                @for (size of facetSizes(); track size) {
                  <li>
                    <a
                      [routerLink]="[]"
                      [queryParams]="toggle('taille', size)"
                      queryParamsHandling="merge"
                      rel="nofollow"
                      class="inline-flex h-10 min-w-[44px] items-center justify-center border px-3 text-sm no-underline transition-colors duration-200"
                      [class]="isSize(size) ? 'border-ink bg-ink text-white hover:text-white' : 'border-ink-300 text-ink hover:border-ink'"
                      [attr.aria-current]="isSize(size) ? 'true' : null"
                    >
                      {{ size }}
                    </a>
                  </li>
                }
              </ul>
            </div>
          }
          @if (facetColors().length) {
            <div>
              <h2 class="eyebrow mb-3.5">Couleur</h2>
              <ul class="flex flex-wrap gap-2">
                @for (color of facetColors(); track color.name) {
                  <li>
                    <a
                      [routerLink]="[]"
                      [queryParams]="toggle('couleur', color.name)"
                      queryParamsHandling="merge"
                      rel="nofollow"
                      class="inline-flex h-10 items-center gap-2.5 border pl-2.5 pr-3.5 text-sm text-ink no-underline transition-colors duration-200"
                      [class]="isColor(color.name) ? 'border-ink' : 'border-ink-300 hover:border-ink'"
                      [attr.aria-current]="isColor(color.name) ? 'true' : null"
                    >
                      <span class="h-4 w-4 rounded-full border border-ink-300" [class.swatch-none]="!color.hex" [style.background-color]="color.hex || null" aria-hidden="true"></span>
                      {{ color.name }}
                    </a>
                  </li>
                }
              </ul>
            </div>
          }
          @if (activeCount() > 0) {
            <p class="md:col-span-2">
              <a [routerLink]="[]" [queryParams]="clearParams" queryParamsHandling="merge" rel="nofollow" class="link-label">
                Effacer les filtres
              </a>
            </p>
          }
        </div>
      }

      <!-- Filtres actifs (rappel quand le panneau est fermé) -->
      @if (activeCount() > 0 && !panelOpen()) {
        <ul class="flex flex-wrap items-center gap-2 pt-5" aria-label="Filtres actifs">
          @for (size of sizes(); track size) {
            <li>
              <a [routerLink]="[]" [queryParams]="toggle('taille', size)" queryParamsHandling="merge" rel="nofollow" class="badge-ink !py-1.5 no-underline hover:text-ink">
                Taille {{ size }} <lucide-icon [img]="icClose" [size]="12" aria-hidden="true" /><span class="sr-only">(retirer)</span>
              </a>
            </li>
          }
          @for (color of colors(); track color) {
            <li>
              <a [routerLink]="[]" [queryParams]="toggle('couleur', color)" queryParamsHandling="merge" rel="nofollow" class="badge-ink !py-1.5 no-underline hover:text-ink">
                {{ color }} <lucide-icon [img]="icClose" [size]="12" aria-hidden="true" /><span class="sr-only">(retirer)</span>
              </a>
            </li>
          }
        </ul>
      }

      <!-- Résultats -->
      @if (error()) {
        <div class="mx-auto max-w-md py-20 text-center">
          <h2 class="text-xl font-normal">La collection est momentanément indisponible</h2>
          <p class="mt-3 font-light text-ink-600">Nous n’avons pas pu charger les articles. Merci de réessayer dans un instant.</p>
          <button type="button" class="btn-secondary mt-8" (click)="retry()">Réessayer</button>
        </div>
      } @else if (showSkeleton()) {
        <!-- Premier chargement, ou rechargement d'une liste vide : grille fantôme -->
        <app-product-grid-skeleton class="pt-8 sm:pt-10 lg:gap-y-14" [count]="8" />
      } @else if (page()) {
        @let p = page()!;
        @if (p.items.length) {
          <ul
            class="grid grid-cols-2 gap-x-4 gap-y-10 pt-8 transition-opacity duration-300 sm:gap-x-6 sm:pt-10 lg:grid-cols-4 lg:gap-x-8 lg:gap-y-14"
            [class.opacity-50]="loading()"
          >
            @for (product of p.items; track product.slug; let i = $index) {
              <li><app-product-card [product]="product" [eager]="i < 4" /></li>
            }
          </ul>

          @if (p.totalPages > 1) {
            <nav class="mt-14 flex items-center justify-between gap-4 border-t border-line pt-6 sm:mt-20" aria-label="Pagination">
              @if (p.page > 0) {
                <a [routerLink]="[]" [queryParams]="pageParams(p.page - 1)" queryParamsHandling="merge" class="link-label" rel="prev">Précédent</a>
              } @else {
                <span class="text-xs uppercase tracking-label text-ink-300" aria-hidden="true">Précédent</span>
              }
              <p class="text-xs uppercase tracking-[0.1em] text-ink-500">Page {{ p.page + 1 }} sur {{ p.totalPages }}</p>
              @if (p.page + 1 < p.totalPages) {
                <a [routerLink]="[]" [queryParams]="pageParams(p.page + 1)" queryParamsHandling="merge" class="link-label" rel="next">Suivant</a>
              } @else {
                <span class="text-xs uppercase tracking-label text-ink-300" aria-hidden="true">Suivant</span>
              }
            </nav>
          }
        } @else {
          <div class="mx-auto max-w-md py-20 text-center">
            @if (activeCount() > 0) {
              <h2 class="text-xl font-normal">Aucun article ne correspond à ces filtres</h2>
              <p class="mt-3 font-light text-ink-600">Essayez une autre taille ou une autre couleur.</p>
              <a [routerLink]="[]" [queryParams]="clearParams" queryParamsHandling="merge" rel="nofollow" class="btn-secondary mt-8">Effacer les filtres</a>
            } @else {
              <h2 class="text-xl font-normal">{{ emptyTitle() }}</h2>
              <p class="mt-3 font-light text-ink-600">{{ emptyText() }}</p>
              <a routerLink="/" class="btn-secondary mt-8">Retour à l’accueil</a>
            }
          </div>
        }
      }
    </section>
  `,
  host: { class: 'block' },
})
export class ProductListingComponent {
  readonly universe = input<Universe | null>(null);
  /** Slug de catégorie. */
  readonly category = input<string | null>(null);
  /** Recherche plein texte. */
  readonly q = input<string | null>(null);
  /** Affiche les filtres taille / couleur (facettes de l'API). */
  readonly filters = input(true);
  readonly label = input('Articles');
  readonly emptyTitle = input('La collection arrive bientôt');
  readonly emptyText = input('Aucun article n’est disponible ici pour le moment.');

  private readonly catalog = inject(CatalogService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly setStatus = injectSsrStatusSetter();

  readonly icFilters = SlidersHorizontal;
  readonly icClose = X;
  readonly plural = plural;
  readonly sortOptions = SORT_OPTIONS;
  readonly clearParams: Params = { taille: null, couleur: null, page: null };

  private readonly params = toSignal(this.route.queryParamMap, { initialValue: this.route.snapshot.queryParamMap });

  readonly sizes = computed(() => csv(this.params().get('taille')));
  readonly colors = computed(() => csv(this.params().get('couleur')));
  readonly sortSlug = computed(() => {
    const slug = this.params().get('tri') ?? '';
    return SORT_BY_SLUG[slug] ? slug : '';
  });
  readonly activeCount = computed(() => this.sizes().length + this.colors().length);

  private readonly query = computed<ProductQuery>(() => {
    const page = Number.parseInt(this.params().get('page') ?? '1', 10);
    return {
      universe: this.universe(),
      category: this.category(),
      q: this.q(),
      sizes: this.sizes(),
      colors: this.colors(),
      sort: SORT_BY_SLUG[this.sortSlug()] ?? 'NEWEST',
      page: Number.isFinite(page) && page > 1 ? page - 1 : 0,
      pageSize: PAGE_SIZE,
    };
  });

  readonly page = signal<Page<ProductCard> | null>(null);
  readonly loading = signal(true);
  readonly error = signal(false);
  readonly facets = signal<ProductFacets | null>(null);
  readonly facetsLoading = signal(false);

  /**
   * Grille fantôme : aucun résultat encore reçu, ou rechargement d'une liste
   * vide. Une liste déjà affichée reste en place, atténuée, pendant son rechargement.
   */
  readonly showSkeleton = computed(() => !this.error() && (this.page() === null || (this.loading() && this.page()!.items.length === 0)));

  readonly facetSizes = computed(() => this.facets()?.sizes ?? []);
  readonly facetColors = computed<ColorSwatch[]>(() => this.facets()?.colors ?? []);
  readonly hasFacets = computed(() => this.filters() && (this.facetSizes().length > 0 || this.facetColors().length > 0));

  /** Panneau de filtres replié par défaut ; fermé, les filtres actifs restent rappelés sous la barre. */
  readonly panelOpen = signal(false);

  private readonly retry$ = new Subject<void>();

  constructor() {
    combineLatest([
      toObservable(this.query).pipe(distinctUntilChanged((a, b) => JSON.stringify(a) === JSON.stringify(b))),
      this.retry$.pipe(startWith(undefined)),
    ])
      .pipe(
        tap(() => this.loading.set(true)),
        switchMap(([query]) =>
          this.catalog.products(query).pipe(
            map((page) => ({ page: normalizePage(page), failed: false })),
            catchError(() => of({ page: null, failed: true })),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe(({ page, failed }) => {
        this.loading.set(false);
        this.error.set(failed);
        this.page.set(page);
        if (failed) {
          this.setStatus(503);
        }
      });

    toObservable(computed(() => (this.filters() ? `${this.universe() ?? ''}|${this.category() ?? ''}` : null)))
      .pipe(
        distinctUntilChanged(),
        tap((scope) => this.facetsLoading.set(scope !== null)),
        switchMap((scope) =>
          scope === null ? of(null) : this.catalog.facets(this.universe(), this.category()).pipe(catchError(() => of(null))),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((facets) => {
        this.facets.set(facets);
        this.facetsLoading.set(false);
      });
  }

  isSize(size: string): boolean {
    return this.sizes().includes(size);
  }

  isColor(name: string): boolean {
    return this.colors().includes(name);
  }

  /** Paramètres d'URL après bascule d'une valeur de filtre ; retour en première page. */
  toggle(key: 'taille' | 'couleur', value: string): Params {
    const current = key === 'taille' ? this.sizes() : this.colors();
    const next = current.includes(value) ? current.filter((v) => v !== value) : [...current, value];
    return { [key]: next.length ? next.join(',') : null, page: null };
  }

  pageParams(index: number): Params {
    return { page: index > 0 ? index + 1 : null };
  }

  setSort(slug: string): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { tri: slug || null, page: null },
      queryParamsHandling: 'merge',
    });
  }

  retry(): void {
    this.retry$.next();
  }
}

/** L'API est censée renvoyer une page complète ; on tolère une réponse partielle. */
function normalizePage(page: Page<ProductCard> | null | undefined): Page<ProductCard> {
  const items = Array.isArray(page?.items) ? page.items : [];
  return {
    items,
    page: page?.page ?? 0,
    pageSize: page?.pageSize ?? PAGE_SIZE,
    totalItems: page?.totalItems ?? items.length,
    totalPages: page?.totalPages ?? (items.length ? 1 : 0),
  };
}
