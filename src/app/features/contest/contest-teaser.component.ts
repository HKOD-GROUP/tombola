import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';

import { ShopService } from '../../core/services/shop.service';
import { BrandMarkComponent } from '../../shared/components/brand-mark.component';

/**
 * `/jeu-concours` — page d'attente sobre (phase 2), accessible seulement si
 * `contestEnabled` (voir `contestEnabledGuard`). Aucun lot, aucune date, aucun
 * mécanisme de participation tant que les modalités ne sont pas validées.
 */
@Component({
  selector: 'app-contest-teaser',
  standalone: true,
  imports: [RouterLink, BrandMarkComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="container-page flex min-h-[64vh] flex-col items-center justify-center py-20 text-center">
      <app-brand-mark class="text-esper" variant="emblem" [size]="64" />
      <p class="eyebrow mt-10 !text-esper">Jeu concours</p>
      <h1 class="display mt-5 max-w-3xl">Jeu concours de lancement ESPER</h1>
      <p class="lead mt-6 max-w-xl">
        {{ shop.view().contestTeaser || 'Les modalités seront dévoilées prochainement.' }}
      </p>
      <a routerLink="/" fragment="univers" class="btn-primary mt-10">Voir la collection</a>
    </div>
  `,
})
export class ContestTeaserComponent {
  readonly shop = inject(ShopService);
}
