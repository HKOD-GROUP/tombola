import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';

import { UniverseInfo } from '../../core/models/esper.models';
import { CatalogService } from '../../core/services/catalog.service';

/**
 * Catégories disponibles d'un univers (celles qui ont des produits actifs,
 * d'après `GET /public/catalog/navigation`), en ligne défilante façon
 * navigation textile. Rien n'est affiché tant qu'aucune catégorie n'existe.
 */
@Component({
  selector: 'app-category-nav',
  standalone: true,
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (loading()) {
      <div aria-busy="true">
        <div class="flex gap-7 sm:gap-x-9" aria-hidden="true">
          @for (w of ['w-16', 'w-20', 'w-14', 'w-24']; track w) {
            <span class="flex h-[29px] shrink-0 items-center"><span class="skeleton h-3" [class]="w"></span></span>
          }
        </div>
        <p class="sr-only" role="status">Chargement…</p>
      </div>
    } @else if (categories().length) {
      <nav [attr.aria-label]="'Catégories ' + universe().label">
        <ul class="-mx-5 flex gap-7 overflow-x-auto px-5 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:gap-x-9 sm:gap-y-3 sm:px-0 [&::-webkit-scrollbar]:hidden">
          <li class="shrink-0">
            <a [routerLink]="['/', universe().slug]" class="cat-link" [class.cat-link-active]="!active()" [attr.aria-current]="!active() ? 'page' : null">
              Tout voir
            </a>
          </li>
          @for (category of categories(); track category.slug) {
            <li class="shrink-0">
              <a
                [routerLink]="['/', universe().slug, category.slug]"
                class="cat-link"
                [class.cat-link-active]="active() === category.slug"
                [attr.aria-current]="active() === category.slug ? 'page' : null"
              >
                {{ category.name }}
              </a>
            </li>
          }
        </ul>
      </nav>
    }
  `,
  styles: `
    .cat-link {
      display: inline-block;
      padding: 6px 0;
      border-bottom: 1px solid transparent;
      color: #737370;
      font-size: 12px;
      font-weight: 500;
      letter-spacing: 0.16em;
      line-height: 16px;
      text-decoration: none;
      text-transform: uppercase;
      white-space: nowrap;
      transition: color 0.2s, border-color 0.2s;
    }
    .cat-link:hover {
      color: #171717;
    }
    .cat-link-active {
      border-bottom-color: #171717;
      color: #171717;
    }
  `,
  host: { class: 'block' },
})
export class CategoryNavComponent {
  readonly universe = input.required<UniverseInfo>();
  /** Slug de la catégorie affichée ; `null` sur la page d'univers. */
  readonly active = input<string | null>(null);

  private readonly catalog = inject(CatalogService);

  /** Navigation pas encore reçue (navigation interne avant la réponse de l'API). */
  readonly loading = computed(() => this.catalog.navigation() === null && !this.catalog.navigationError());

  readonly categories = computed(() => {
    this.catalog.navigation();
    return this.catalog.categoriesOf(this.universe().universe);
  });
}
