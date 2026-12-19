import { ChangeDetectionStrategy, Component, computed, effect, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';

import { UNIVERSES, universeBySlug } from '../../core/models/esper.models';
import { CatalogService } from '../../core/services/catalog.service';
import { SeoService } from '../../core/services/seo.service';
import { injectSsrStatusSetter } from '../../core/tokens/platform.tokens';
import { NotFoundComponent } from '../not-found/not-found.component';
import { CategoryNavComponent } from './category-nav.component';
import { ProductListingComponent } from './product-listing.component';

/** « vestes-et-manteaux » → « Vestes et manteaux » : titre d'attente tant que la navigation n'est pas chargée. */
function humanize(slug: string): string {
  const text = slug.replace(/-/g, ' ').trim();
  return text ? text.charAt(0).toUpperCase() + text.slice(1) : '';
}

/**
 * Liste d'une catégorie (`/:universe/:categorySlug`).
 *
 * Le nom de la catégorie vient de la navigation du catalogue. Si celle-ci est
 * chargée et ne contient pas la catégorie pour cet univers, la page est une
 * 404 (statut HTTP compris, en rendu serveur). Si l'API est injoignable, on
 * ne conclut rien : la liste affiche son propre état d'erreur.
 */
@Component({
  selector: 'app-category',
  standalone: true,
  imports: [RouterLink, CategoryNavComponent, ProductListingComponent, NotFoundComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (notFound()) {
      <app-not-found />
    } @else {
      <div class="container-page pb-20 pt-8 sm:pb-28 sm:pt-12">
        <nav aria-label="Fil d’Ariane" class="text-xs uppercase tracking-[0.1em] text-ink-500">
          <ol class="flex flex-wrap items-center gap-x-2 gap-y-1">
            <li><a routerLink="/" class="text-ink-500 no-underline hover:text-ink">Accueil</a></li>
            <li aria-hidden="true">/</li>
            <li><a [routerLink]="['/', info().slug]" class="text-ink-500 no-underline hover:text-ink">{{ info().label }}</a></li>
            <li aria-hidden="true">/</li>
            <li class="text-ink" aria-current="page">{{ name() }}</li>
          </ol>
        </nav>

        <header class="mb-7 mt-6 sm:mb-9 sm:mt-8">
          <p class="eyebrow !text-esper">{{ info().label }}</p>
          <h1 class="mt-3 text-3xl font-normal sm:text-5xl">{{ name() }}</h1>
        </header>

        <app-category-nav class="mb-7 sm:mb-9" [universe]="info()" [active]="categorySlug()" />
        <app-product-listing
          [universe]="info().universe"
          [category]="categorySlug()"
          [label]="name() + ' ' + info().label"
          emptyTitle="Cette catégorie est vide pour le moment"
          emptyText="De nouvelles pièces arrivent bientôt."
        />
      </div>
    }
  `,
})
export class CategoryComponent {
  /** Paramètres de route (`withComponentInputBinding`) ; `universe` est validé par le `canMatch` de la route. */
  readonly universe = input.required<string>();
  readonly categorySlug = input.required<string>();

  private readonly catalog = inject(CatalogService);
  private readonly seo = inject(SeoService);
  private readonly setStatus = injectSsrStatusSetter();

  readonly info = computed(() => universeBySlug(this.universe()) ?? UNIVERSES[0]);

  private readonly category = computed(() => {
    this.catalog.navigation();
    return this.catalog.categoriesOf(this.info().universe).find((c) => c.slug === this.categorySlug()) ?? null;
  });

  readonly name = computed(() => this.category()?.name ?? humanize(this.categorySlug()));

  /** Navigation chargée sans erreur, et la catégorie n'y figure pas. */
  readonly notFound = computed(() => this.catalog.navigation() !== null && !this.catalog.navigationError() && this.category() === null);

  constructor() {
    this.catalog.loadNavigation().subscribe();
    effect(() => {
      if (this.notFound()) {
        this.setStatus(404);
        this.seo.apply({ title: 'Page introuvable | ESPER', description: 'Cette page n’existe pas.', noindex: true });
        return;
      }
      const name = this.name();
      const universe = this.info().label;
      this.seo.apply({
        title: `${name} ${universe.toLowerCase()} | ESPER`,
        description: `${name} ${universe.toLowerCase()} ESPER : des pièces premium, modernes et intemporelles. 10 % du chiffre d’affaires reversés à des associations.`,
      });
    });
  }
}
