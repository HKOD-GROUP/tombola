import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';

import { OrderEntry } from '../../../core/models/esper.models';
import { ShopService } from '../../../core/services/shop.service';
import { plural } from '../../../core/utils/format';

/**
 * Rappel discret du jeu concours dans le parcours d'achat (panier, commande,
 * confirmation) : « Cette commande vous donne N participations ».
 *
 * Purement informatif : rien n'est rendu si le concours est désactivé, si le
 * nombre est nul ou absent, ou si la boutique n'a pas répondu. L'achat ne
 * dépend jamais de ce bloc.
 *
 *   <app-contest-entries-note [count]="quote.contestEntries" />
 */
@Component({
  selector: 'app-contest-entries-note',
  standalone: true,
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (visible()) {
      <p class="border-l-2 border-esper pl-3 text-left text-xs leading-5 text-ink-600">
        Cette commande vous donne
        <strong class="font-medium text-ink">{{ plural(count() ?? 0, 'participation') }}</strong>
        au <a routerLink="/jeu-concours" class="text-ink-600 underline underline-offset-2 hover:text-esper">jeu concours</a>.
        @if (hint()) {
          {{ hint() }}
        }
      </p>
    }
  `,
  host: { '[class.block]': 'visible()', '[class.hidden]': '!visible()' },
})
export class ContestEntriesNoteComponent {
  private readonly shop = inject(ShopService);

  readonly count = input<number | null | undefined>(0);
  /** Phrase complémentaire (ex. où retrouver les numéros). */
  readonly hint = input('');

  readonly plural = plural;
  readonly visible = computed(() => this.shop.contestEnabled() && (this.count() ?? 0) > 0);

  constructor() {
    this.shop.load().subscribe();
  }
}

/**
 * Numéros de participation d'une commande (« Mes commandes »). Les
 * participations annulées (commande remboursée) restent listées, barrées.
 * Rien n'est rendu sans participation ; le lien vers la page du concours
 * n'apparaît que si celui-ci est activé.
 *
 *   <app-contest-entries-list [entries]="order.entries" />
 */
@Component({
  selector: 'app-contest-entries-list',
  standalone: true,
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (visible()) {
      <div class="border-t border-line pt-4 text-sm">
        <p class="text-ink-600">
          @if (contestEnabled()) {
            <a routerLink="/jeu-concours" class="text-ink-600 underline underline-offset-2 hover:text-esper">Jeu concours</a>
          } @else {
            Jeu concours
          }
          · {{ plural(activeCount(), 'participation') }}
        </p>
        <ul class="mt-2 flex flex-wrap gap-x-4 gap-y-1">
          @for (entry of list(); track entry.ticketNumber) {
            <li class="tabular-nums" [class]="entry.status === 'CANCELLED' ? 'text-ink-400' : 'text-ink'">
              <span class="select-all" [class.line-through]="entry.status === 'CANCELLED'">{{ entry.ticketNumber }}</span>
              @if (entry.status === 'CANCELLED') {
                <span class="text-xs font-light"> (annulée)</span>
              }
            </li>
          }
        </ul>
      </div>
    }
  `,
  host: { '[class.block]': 'visible()', '[class.hidden]': '!visible()' },
})
export class ContestEntriesListComponent {
  private readonly shop = inject(ShopService);

  readonly entries = input<readonly OrderEntry[] | null | undefined>(null);

  readonly plural = plural;
  readonly list = computed(() => (Array.isArray(this.entries()) ? (this.entries() as readonly OrderEntry[]) : []));
  readonly activeCount = computed(() => this.list().filter((e) => e.status !== 'CANCELLED').length);
  readonly contestEnabled = this.shop.contestEnabled;
  // Les numéros déjà attribués restent visibles même si le concours est désactivé ensuite.
  readonly visible = computed(() => this.list().length > 0);

  constructor() {
    this.shop.load().subscribe();
  }
}
