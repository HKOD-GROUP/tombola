import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { ProductCard, UNIVERSES } from '../../core/models/esper.models';
import { CatalogService } from '../../core/services/catalog.service';
import { ShopService } from '../../core/services/shop.service';
import { SiteContentService } from '../../core/services/site-content.service';
import { SiteLinkDirective } from '../../shared/components/site-link.directive';
import { BrandMarkComponent } from '../../shared/components/brand-mark.component';
import { ProductCardComponent } from '../../shared/components/product-card.component';
import { ProductGridSkeletonComponent } from '../../shared/components/product-grid-skeleton.component';
import { VisualComponent } from '../../shared/components/visual.component';

/**
 * Accueil (maquette page 3 du cahier des charges) : visuel de campagne, trois
 * univers, sélection de produits (masquée si vide), bandeau slogan + 10 %,
 * puis bloc concours uniquement si `contestEnabled`. La collection domine.
 */
@Component({
  selector: 'app-home',
  standalone: true,
  imports: [RouterLink, VisualComponent, ProductCardComponent, ProductGridSkeletonComponent, BrandMarkComponent, SiteLinkDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './home.component.html',
})
export class HomeComponent {
  readonly shopService = inject(ShopService);
  private readonly catalog = inject(CatalogService);
  /** Textes et options d'affichage réglés dans le back-office (« Apparence et textes »). */
  readonly site = inject(SiteContentService);

  readonly shop = this.shopService.view;
  readonly featured = signal<ProductCard[]>([]);
  /** `true` dès que la sélection a répondu (même vide) : avant, la section montre une grille fantôme. */
  readonly featuredLoaded = signal(false);

  /** Avec un vrai visuel, le texte passe en blanc sur un voile ; sinon il reste sombre sur le bloc neutre. */
  readonly hasHeroImage = computed(() => !!this.shop().heroImageUrl);

  readonly universes = computed(() => {
    const shop = this.shop();
    const images = { MEN: shop.menImageUrl, WOMEN: shop.womenImageUrl, KIDS: shop.kidsImageUrl };
    const labels = {
      MEN: this.site.text('home.universes.men.label'),
      WOMEN: this.site.text('home.universes.women.label'),
      KIDS: this.site.text('home.universes.kids.label'),
    };
    return UNIVERSES.map((u) => ({ ...u, label: labels[u.universe] || u.label, imageUrl: images[u.universe] ?? null }));
  });

  constructor() {
    this.shopService.load().subscribe();
    this.catalog.featured(8).subscribe((products) => {
      this.featured.set(products);
      this.featuredLoaded.set(true);
    });
  }
}
