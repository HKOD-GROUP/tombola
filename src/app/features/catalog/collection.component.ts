import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

import { UNIVERSES } from '../../core/models/esper.models';
import { ProductListingComponent } from './product-listing.component';

/**
 * Toute la collection (`/collection`) : tous les articles, tous univers
 * confondus, avec filtres, tri et pagination. Cible du bouton « Voir la
 * collection » de l'accueil.
 */
@Component({
  selector: 'app-collection',
  standalone: true,
  imports: [RouterLink, ProductListingComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="container-page pb-20 pt-8 sm:pb-28 sm:pt-12">
      <nav aria-label="Fil d’Ariane" class="text-xs uppercase tracking-[0.1em] text-ink-500">
        <ol class="flex flex-wrap items-center gap-x-2 gap-y-1">
          <li><a routerLink="/" class="text-ink-500 no-underline hover:text-ink">Accueil</a></li>
          <li aria-hidden="true">/</li>
          <li class="text-ink" aria-current="page">Collection</li>
        </ol>
      </nav>

      <header class="mb-7 mt-6 sm:mb-9 sm:mt-8">
        <p class="eyebrow !text-esper">ESPER</p>
        <h1 class="mt-3 text-3xl font-normal sm:text-5xl">Toute la collection</h1>
      </header>

      <nav aria-label="Univers" class="mb-7 sm:mb-9">
        <ul class="flex flex-wrap gap-x-7 gap-y-1 sm:gap-x-9">
          <li>
            <span class="inline-block border-b border-ink py-1.5 text-xs font-medium uppercase tracking-label text-ink" aria-current="page">Tout voir</span>
          </li>
          @for (u of universes; track u.universe) {
            <li>
              <a
                [routerLink]="['/', u.slug]"
                class="inline-block border-b border-transparent py-1.5 text-xs font-medium uppercase tracking-label text-ink-500 no-underline transition-colors duration-200 hover:text-ink"
              >
                {{ u.label }}
              </a>
            </li>
          }
        </ul>
      </nav>

      <app-product-listing
        label="Tous les articles"
        emptyTitle="La collection arrive bientôt"
        emptyText="Les pièces de la collection ESPER seront dévoilées très prochainement."
      />
    </div>
  `,
})
export class CollectionComponent {
  readonly universes = UNIVERSES;
}
