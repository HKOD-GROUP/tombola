import { ChangeDetectionStrategy, Component, ElementRef, afterNextRender, inject, signal, viewChild } from '@angular/core';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import { LucideAngularModule, Menu, Search, ShoppingBag } from 'lucide-angular';
import { filter } from 'rxjs';

import { CartService } from '../../core/services/cart.service';
import { CatalogService } from '../../core/services/catalog.service';
import { ShopService } from '../../core/services/shop.service';
import { BrandMarkComponent } from '../components/brand-mark.component';
import { NavDrawerComponent } from './nav-drawer.component';

/**
 * En-tête permanent : menu burger à gauche (ouvre `NavDrawerComponent`), logo
 * ESPER centré, recherche et panier (avec compteur) à droite.
 * Charge une fois les réglages de la boutique et la navigation du catalogue.
 */
@Component({
  selector: 'app-site-header',
  standalone: true,
  imports: [RouterLink, LucideAngularModule, BrandMarkComponent, NavDrawerComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="sticky top-0 z-40 border-b border-line bg-white">
      <div class="container-page grid h-14 grid-cols-[1fr_auto_1fr] items-center md:h-[68px]">
        <div class="flex items-center">
          <button
            #burger
            type="button"
            class="-ml-2.5 inline-flex h-11 items-center gap-3 px-2.5 text-ink transition-colors duration-200 hover:text-esper"
            aria-haspopup="dialog"
            aria-controls="menu-principal"
            [attr.aria-expanded]="menuOpen()"
            (click)="menuOpen.set(true)"
          >
            <lucide-icon [img]="icMenu" [size]="22" [strokeWidth]="1.25" aria-hidden="true" />
            <span class="sr-only text-xs font-medium uppercase tracking-label md:not-sr-only">Menu</span>
          </button>
        </div>

        <a routerLink="/" class="text-esper no-underline hover:text-esper" aria-label="ESPER — accueil">
          <app-brand-mark class="md:hidden" [size]="22" />
          <app-brand-mark class="!hidden md:!inline-flex" [size]="28" />
        </a>

        <div class="-mr-2.5 flex items-center justify-end">
          <a routerLink="/recherche" class="icon-btn" aria-label="Rechercher">
            <lucide-icon [img]="icSearch" [size]="20" [strokeWidth]="1.25" aria-hidden="true" />
          </a>
          <a routerLink="/panier" class="icon-btn relative" [attr.aria-label]="cartLabel()">
            <lucide-icon [img]="icBag" [size]="20" [strokeWidth]="1.25" aria-hidden="true" />
            @if (cart.count() > 0) {
              <span
                class="absolute right-0.5 top-1 flex h-[17px] min-w-[17px] items-center justify-center rounded-full bg-esper px-1 text-[10px] font-medium leading-none text-white"
                aria-hidden="true"
              >
                {{ cart.count() }}
              </span>
            }
          </a>
        </div>
      </div>
    </header>

    <app-nav-drawer [open]="menuOpen()" (closed)="closeMenu()" />
  `,
})
export class SiteHeaderComponent {
  readonly cart = inject(CartService);
  readonly menuOpen = signal(false);

  private readonly burger = viewChild.required<ElementRef<HTMLButtonElement>>('burger');

  readonly icMenu = Menu;
  readonly icSearch = Search;
  readonly icBag = ShoppingBag;

  constructor() {
    inject(ShopService).load().subscribe();
    inject(CatalogService).loadNavigation().subscribe();
    inject(Router)
      .events.pipe(filter((e): e is NavigationEnd => e instanceof NavigationEnd))
      .subscribe(() => this.menuOpen.set(false));
    afterNextRender(() => this.cart.restore());
  }

  cartLabel(): string {
    const count = this.cart.count();
    return count === 0 ? 'Panier vide' : `Panier : ${count} article${count > 1 ? 's' : ''}`;
  }

  /** Fermeture demandée par le tiroir : le focus revient sur le bouton du menu. */
  closeMenu(): void {
    if (!this.menuOpen()) {
      return;
    }
    this.menuOpen.set(false);
    this.burger().nativeElement.focus();
  }
}
