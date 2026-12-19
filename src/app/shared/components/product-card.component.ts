import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';

import { ProductCard } from '../../core/models/esper.models';
import { formatEuros } from '../../core/utils/format';
import { VisualComponent } from './visual.component';

/**
 * Carte produit (accueil, listes, recherche) : visuel 3/4, second visuel au
 * survol, pastilles « Nouveau » / « Épuisé », nom, prix (prix barré si
 * `compareAtPriceCents`), pastilles de couleur. Lien vers `/produit/:slug`.
 */
@Component({
  selector: 'app-product-card',
  standalone: true,
  imports: [RouterLink, VisualComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let p = product();
    <a [routerLink]="['/produit', p.slug]" class="group block no-underline">
      <div class="relative">
        <app-visual [src]="p.imageUrl" [alt]="p.name" ratio="3 / 4" label="Visuel produit" [eager]="eager()" />
        @if (p.imageUrl && p.hoverImageUrl) {
          <img
            [src]="p.hoverImageUrl"
            alt=""
            aria-hidden="true"
            loading="lazy"
            decoding="async"
            class="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-0 transition-opacity duration-500 ease-esper group-hover:opacity-100"
          />
        }
        <div class="absolute left-3 top-3 flex flex-col items-start gap-1.5">
          @if (p.soldOut) {
            <span class="badge-soldout">Épuisé</span>
          } @else if (p.isNew) {
            <span class="badge-new">Nouveau</span>
          }
        </div>
      </div>
      <div class="pt-3.5">
        <p class="text-[11px] uppercase tracking-[0.12em] text-ink-500">{{ p.categoryName }}</p>
        <h3 class="mt-1 text-base font-normal leading-snug text-ink">{{ p.name }}</h3>
        <p class="mt-1 text-sm" [class.text-ink-500]="p.soldOut">
          <span [class.text-esper]="onSale()">{{ price() }}</span>
          @if (onSale()) {
            <span class="sr-only">au lieu de</span>
            <s class="ml-2 text-ink-500">{{ compareAt() }}</s>
          }
        </p>
        @if (colors().length > 1) {
          <ul class="mt-2.5 flex flex-wrap gap-1.5" [attr.aria-label]="colors().length + ' couleurs'">
            @for (color of colors().slice(0, 6); track color.name) {
              <li class="h-3 w-3 rounded-full border border-ink-300" [class.swatch-none]="!color.hex" [style.background-color]="color.hex || null" [attr.title]="color.name">
                <span class="sr-only">{{ color.name }}</span>
              </li>
            }
          </ul>
        }
      </div>
    </a>
  `,
  host: { class: 'block' },
})
export class ProductCardComponent {
  readonly product = input.required<ProductCard>();
  /** Première rangée d'une liste : image chargée sans attendre. */
  readonly eager = input(false);

  readonly colors = computed(() => this.product().colors ?? []);
  readonly price = computed(() => formatEuros(this.product().priceCents, true));
  readonly onSale = computed(() => {
    const p = this.product();
    return typeof p.compareAtPriceCents === 'number' && p.compareAtPriceCents > p.priceCents;
  });
  readonly compareAt = computed(() => formatEuros(this.product().compareAtPriceCents, true));
}
