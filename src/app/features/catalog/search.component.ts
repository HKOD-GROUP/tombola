import { ChangeDetectionStrategy, Component, ElementRef, afterNextRender, computed, effect, inject, input, signal, viewChild } from '@angular/core';
import { Router } from '@angular/router';
import { LucideAngularModule, Search } from 'lucide-angular';

import { ProductListingComponent } from './product-listing.component';

const MIN_LENGTH = 2;

/** Recherche (`/recherche?q=`) : champ de saisie, puis résultats triables et paginés. */
@Component({
  selector: 'app-search',
  standalone: true,
  imports: [LucideAngularModule, ProductListingComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="container-page pb-20 pt-10 sm:pb-28 sm:pt-16">
      <header class="mx-auto max-w-2xl">
        <h1 class="text-center text-3xl font-normal sm:text-4xl">Rechercher</h1>
        <form class="mt-8" role="search" (submit)="submit($event)">
          <label for="recherche-q" class="sr-only">Rechercher un article</label>
          <div class="flex items-center border-b border-ink transition-shadow duration-200 focus-within:border-esper focus-within:shadow-[0_1px_0_0_#025532]">
            <input
              #field
              id="recherche-q"
              type="search"
              name="q"
              class="h-14 min-w-0 flex-1 border-0 bg-transparent px-0 text-xl font-light text-ink placeholder:text-ink-400 focus:outline-none focus:ring-0"
              placeholder="T-shirt, veste, pull…"
              autocomplete="off"
              enterkeyhint="search"
              maxlength="80"
              [value]="draft()"
              (input)="draft.set($any($event.target).value)"
            />
            <button type="submit" class="icon-btn -mr-2.5" aria-label="Lancer la recherche">
              <lucide-icon [img]="icSearch" [size]="20" [strokeWidth]="1.25" aria-hidden="true" />
            </button>
          </div>
        </form>
        @if (tooShort()) {
          <p class="field-error" role="alert">Saisissez au moins {{ minLength }} caractères.</p>
        }
      </header>

      @if (term(); as t) {
        <p class="mb-5 mt-12 text-sm text-ink-600 sm:mt-16">Résultats pour « <span class="text-ink">{{ t }}</span> »</p>
        <app-product-listing
          [q]="t"
          [filters]="false"
          label="Résultats de recherche"
          emptyTitle="Aucun article ne correspond à votre recherche"
          emptyText="Vérifiez l’orthographe ou essayez un terme plus général."
        />
      } @else {
        <p class="mx-auto mt-10 max-w-md text-center font-light text-ink-600">
          Recherchez un article par son nom ou un mot de sa description.
        </p>
      }
    </div>
  `,
})
export class SearchComponent {
  /** Paramètre d'URL `?q=`. */
  readonly q = input<string | undefined>(undefined);

  private readonly router = inject(Router);
  private readonly field = viewChild<ElementRef<HTMLInputElement>>('field');

  readonly icSearch = Search;
  readonly minLength = MIN_LENGTH;

  readonly draft = signal('');
  readonly tooShort = signal(false);
  /** Terme effectivement recherché (nul si absent ou trop court). */
  readonly term = computed(() => {
    const value = (this.q() ?? '').trim();
    return value.length >= MIN_LENGTH ? value : null;
  });

  constructor() {
    effect(() => this.draft.set((this.q() ?? '').trim()), { allowSignalWrites: true });
    afterNextRender(() => {
      if (!this.term()) {
        this.field()?.nativeElement.focus();
      }
    });
  }

  submit(event: Event): void {
    event.preventDefault();
    const value = this.draft().trim();
    if (value.length < MIN_LENGTH) {
      this.tooShort.set(true);
      this.field()?.nativeElement.focus();
      return;
    }
    this.tooShort.set(false);
    // Nouvelle recherche : on repart en première page, tri par défaut.
    void this.router.navigate(['/recherche'], { queryParams: { q: value } });
  }
}
