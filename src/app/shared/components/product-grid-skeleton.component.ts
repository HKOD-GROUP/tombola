import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/**
 * Squelette d'une grille de produits : mêmes colonnes, mêmes espacements et
 * mêmes hauteurs que `app-product-card` (visuel 3/4, catégorie, nom, prix),
 * pour que l'arrivée des articles ne déplace rien.
 *
 * Purement décoratif (`aria-hidden`) : le conteneur appelant porte
 * `aria-busy="true"` et un libellé `sr-only` « Chargement… ». Les espacements
 * propres à la page (marge haute, `gap-y`) se passent par `class`.
 *
 *   <app-product-grid-skeleton class="pt-8 sm:pt-10 lg:gap-y-14" [count]="8" />
 */
@Component({
  selector: 'app-product-grid-skeleton',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @for (i of items(); track i) {
      <div>
        <div class="skeleton aspect-[3/4] w-full"></div>
        <div class="pt-3.5">
          <div class="flex h-[17px] items-center"><span class="skeleton h-2.5 w-1/3"></span></div>
          <div class="mt-1 flex h-[22px] items-center"><span class="skeleton h-3.5 w-3/4"></span></div>
          <div class="mt-1 flex h-5 items-center"><span class="skeleton h-3 w-1/4"></span></div>
        </div>
      </div>
    }
  `,
  host: {
    class: 'grid grid-cols-2 gap-x-4 gap-y-10 sm:gap-x-6 lg:grid-cols-4 lg:gap-x-8',
    'aria-hidden': 'true',
  },
})
export class ProductGridSkeletonComponent {
  /** Nombre de cartes fantômes. */
  readonly count = input(8);

  readonly items = computed(() => Array.from({ length: Math.max(0, this.count()) }, (_, i) => i));
}
