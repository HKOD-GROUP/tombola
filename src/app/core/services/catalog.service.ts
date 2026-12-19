import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Observable, catchError, map, of, shareReplay, tap } from 'rxjs';

import {
  CatalogNavigation,
  NavigationCategory,
  Page,
  ProductCard,
  ProductDetail,
  ProductFacets,
  ProductQuery,
  Universe,
} from '../models/esper.models';
import { PUBLIC_API } from './api';
import { SsrTransferService } from './ssr-transfer.service';

/**
 * Catalogue public : navigation, liste de produits, facettes, fiche.
 *
 * - `loadNavigation()` est mise en cache et ne lève jamais d'erreur (signal
 *   `navigation`, tableau vide si l'API est injoignable).
 * - `products()`, `facets()` et `product()` propagent l'erreur HTTP : la page
 *   appelante choisit son état (vide, 404, message). `featured()` est la
 *   variante « sans échec » utilisée par l'accueil.
 */
@Injectable({ providedIn: 'root' })
export class CatalogService {
  private readonly http = inject(HttpClient);
  private readonly transfer = inject(SsrTransferService);

  /** `null` tant que la navigation n'est pas chargée. */
  readonly navigation = signal<CatalogNavigation | null>(null);
  readonly navigationError = signal(false);

  private navigation$: Observable<CatalogNavigation> | null = null;

  loadNavigation(force = false): Observable<CatalogNavigation> {
    if (!this.navigation$ || force) {
      this.navigation$ = this.transfer
        .get('catalog/navigation', () => this.http.get<CatalogNavigation>(`${PUBLIC_API}/catalog/navigation`))
        .pipe(
          map((nav) => (Array.isArray(nav) ? nav : [])),
          tap((nav) => {
            this.navigation.set(nav);
            this.navigationError.set(false);
          }),
          catchError(() => {
            this.navigationError.set(true);
            this.navigation$ = null;
            return of<CatalogNavigation>([]);
          }),
          shareReplay(1),
        );
    }
    return this.navigation$;
  }

  /** Catégories (ayant des produits actifs) d'un univers, d'après la navigation chargée. */
  categoriesOf(universe: Universe): NavigationCategory[] {
    return this.navigation()?.find((n) => n.universe === universe)?.categories ?? [];
  }

  /** `GET /public/products` */
  products(query: ProductQuery = {}): Observable<Page<ProductCard>> {
    const params = productParams(query);
    return this.transfer.get(`products?${params.toString()}`, () =>
      this.http.get<Page<ProductCard>>(`${PUBLIC_API}/products`, { params }),
    );
  }

  /** Sélection de l'accueil (`featured=true`) ; tableau vide si l'API ne répond pas. */
  featured(limit = 8): Observable<ProductCard[]> {
    return this.products({ featured: true, pageSize: limit }).pipe(
      map((page) => (Array.isArray(page?.items) ? page.items.slice(0, limit) : [])),
      catchError(() => of<ProductCard[]>([])),
    );
  }

  /** `GET /public/products/facets` */
  facets(universe?: Universe | null, category?: string | null): Observable<ProductFacets> {
    let params = new HttpParams();
    if (universe) {
      params = params.set('universe', universe);
    }
    if (category) {
      params = params.set('category', category);
    }
    return this.transfer.get(`products/facets?${params.toString()}`, () =>
      this.http.get<ProductFacets>(`${PUBLIC_API}/products/facets`, { params }),
    );
  }

  /** `GET /public/products/{slug}` — 404 si le produit n'existe pas ou n'est plus actif. */
  product(slug: string): Observable<ProductDetail> {
    return this.transfer.get(`products/${slug}`, () =>
      this.http.get<ProductDetail>(`${PUBLIC_API}/products/${encodeURIComponent(slug)}`),
    );
  }
}

/** Paramètres de requête du contrat ; les listes sont envoyées en CSV. */
export function productParams(query: ProductQuery): HttpParams {
  let params = new HttpParams();
  const set = (key: string, value: string | number | boolean | null | undefined) => {
    if (value !== null && value !== undefined && value !== '') {
      params = params.set(key, String(value));
    }
  };
  set('universe', query.universe);
  set('category', query.category);
  set('sizes', query.sizes?.length ? query.sizes.join(',') : null);
  set('colors', query.colors?.length ? query.colors.join(',') : null);
  set('q', query.q?.trim());
  set('featured', query.featured ? true : null);
  set('sort', query.sort);
  set('page', query.page);
  set('pageSize', query.pageSize);
  return params;
}
