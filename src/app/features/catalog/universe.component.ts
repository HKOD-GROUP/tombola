import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';

import { Universe, universeInfo } from '../../core/models/esper.models';
import { CatalogService } from '../../core/services/catalog.service';
import { ShopService } from '../../core/services/shop.service';
import { VisualComponent } from '../../shared/components/visual.component';
import { CategoryNavComponent } from './category-nav.component';
import { ProductListingComponent } from './product-listing.component';

/**
 * Page d'univers (`/homme`, `/femme`, `/enfant`) : visuel de l'univers,
 * catégories réellement disponibles, puis tous les articles de l'univers.
 * L'univers vient des données de la route (`data.universe`).
 */
@Component({
  selector: 'app-universe',
  standalone: true,
  imports: [VisualComponent, CategoryNavComponent, ProductListingComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="relative" aria-labelledby="univers-titre">
      <app-visual
        class="h-[42svh] min-h-[280px] md:h-[52svh] md:max-h-[560px]"
        [ratio]="null"
        [src]="imageUrl()"
        alt=""
        label="Visuel d’univers"
        [eager]="true"
      />
      @if (imageUrl()) {
        <div class="pointer-events-none absolute inset-0 bg-gradient-to-t from-ink/55 via-ink/10 to-transparent" aria-hidden="true"></div>
      }
      <div class="absolute inset-x-0 bottom-0">
        <div class="container-page pb-8 sm:pb-12" [class.on-dark]="!!imageUrl()">
          <p class="eyebrow animate-fade-up" [class]="imageUrl() ? '!text-white' : '!text-esper'">Collection</p>
          <h1 id="univers-titre" class="display mt-3 animate-fade-up [animation-delay:80ms]" [class]="imageUrl() ? '!text-white' : ''">
            {{ info().label }}
          </h1>
        </div>
      </div>
    </section>

    <div class="container-page pb-20 pt-7 sm:pb-28 sm:pt-9">
      <app-category-nav class="mb-7 sm:mb-9" [universe]="info()" />
      <app-product-listing
        [universe]="info().universe"
        [label]="'Articles ' + info().label"
        emptyTitle="La collection arrive bientôt"
        [emptyText]="'Les pièces de la collection ' + info().label + ' seront dévoilées très prochainement.'"
      />
    </div>
  `,
})
export class UniverseComponent {
  /** Donnée de route `universe`. */
  readonly universe = input.required<Universe>();

  private readonly shop = inject(ShopService);

  readonly info = computed(() => universeInfo(this.universe()));
  readonly imageUrl = computed(() => {
    const shop = this.shop.view();
    const images: Record<Universe, string | null | undefined> = {
      MEN: shop.menImageUrl,
      WOMEN: shop.womenImageUrl,
      KIDS: shop.kidsImageUrl,
    };
    return images[this.universe()] ?? null;
  });

  constructor() {
    this.shop.load().subscribe();
    inject(CatalogService).loadNavigation().subscribe();
  }
}
