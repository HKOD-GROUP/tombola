import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { ProductCard, UNIVERSES } from '../../core/models/esper.models';
import { CatalogService } from '../../core/services/catalog.service';
import { ShopService } from '../../core/services/shop.service';
import { BrandMarkComponent } from '../../shared/components/brand-mark.component';
import { ProductCardComponent } from '../../shared/components/product-card.component';
import { VisualComponent } from '../../shared/components/visual.component';

/**
 * Accueil (maquette page 3 du cahier des charges) : visuel de campagne, trois
 * univers, sélection de produits (masquée si vide), bandeau slogan + 10 %,
 * puis bloc concours uniquement si `contestEnabled`. La collection domine.
 */
@Component({
  selector: 'app-home',
  standalone: true,
  imports: [RouterLink, VisualComponent, ProductCardComponent, BrandMarkComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './home.component.html',
})
export class HomeComponent {
  readonly shopService = inject(ShopService);
  private readonly catalog = inject(CatalogService);

  readonly shop = this.shopService.view;
  readonly featured = signal<ProductCard[]>([]);

  /** Avec un vrai visuel, le texte passe en blanc sur un voile ; sinon il reste sombre sur le bloc neutre. */
  readonly hasHeroImage = computed(() => !!this.shop().heroImageUrl);

  readonly universes = computed(() => {
    const shop = this.shop();
    const images = { MEN: shop.menImageUrl, WOMEN: shop.womenImageUrl, KIDS: shop.kidsImageUrl };
    return UNIVERSES.map((u) => ({ ...u, imageUrl: images[u.universe] ?? null }));
  });

  constructor() {
    this.shopService.load().subscribe();
    this.catalog.featured(8).subscribe((products) => this.featured.set(products));
  }
}
