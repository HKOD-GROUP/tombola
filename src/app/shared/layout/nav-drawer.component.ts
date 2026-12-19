import { DOCUMENT } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  HostListener,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideAngularModule, X } from 'lucide-angular';

import { UNIVERSES, Universe } from '../../core/models/esper.models';
import { CatalogService } from '../../core/services/catalog.service';
import { ShopService } from '../../core/services/shop.service';
import { injectIsBrowser } from '../../core/tokens/platform.tokens';
import { BrandMarkComponent } from '../components/brand-mark.component';

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Tiroir de navigation (menu burger), ouvert depuis l'en-tête.
 *
 * Nos produits → onglets Homme / Femme / Enfant, chacun avec ses catégories
 * (`GET /public/catalog/navigation`, seules celles qui ont des produits) ;
 * Notre histoire ; Nous contacter ; « Jeu concours » seulement si
 * `contestEnabled`.
 *
 * Accessibilité : `role="dialog"` modal, focus placé sur « Fermer » à
 * l'ouverture et piégé dans le tiroir, fermeture par Échap, clic sur le voile
 * ou clic sur un lien ; `inert` quand il est fermé (reste dans le DOM pour le
 * rendu serveur et l'animation).
 */
@Component({
  selector: 'app-nav-drawer',
  standalone: true,
  imports: [RouterLink, LucideAngularModule, BrandMarkComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="fixed inset-0 z-50" [class.pointer-events-none]="!open()" [attr.inert]="open() ? null : ''">
      <div
        class="absolute inset-0 bg-ink/40 transition-opacity duration-300 ease-esper"
        [class.opacity-0]="!open()"
        aria-hidden="true"
        (click)="closed.emit()"
      ></div>

      <div
        #panel
        id="menu-principal"
        role="dialog"
        aria-modal="true"
        aria-label="Menu principal"
        class="absolute inset-y-0 left-0 flex w-[88vw] max-w-[420px] flex-col bg-white transition-transform duration-[450ms] ease-esper"
        [class.-translate-x-full]="!open()"
        [class.shadow-lift]="open()"
        (keydown)="trapFocus($event)"
        (click)="onPanelClick($event)"
      >
        <div class="flex h-14 shrink-0 items-center justify-between border-b border-line pl-5 pr-2 md:h-[68px] sm:pl-8">
          <app-brand-mark class="text-esper" [size]="22" />
          <button #closeButton type="button" class="icon-btn" aria-label="Fermer le menu" (click)="closed.emit()">
            <lucide-icon [img]="icClose" [size]="22" [strokeWidth]="1.25" aria-hidden="true" />
          </button>
        </div>

        <nav class="flex-1 overflow-y-auto overscroll-contain px-5 pb-10 pt-8 sm:px-8" aria-label="Navigation principale">
          <p class="eyebrow mb-4" id="menu-produits">Nos produits</p>

          <div role="tablist" aria-labelledby="menu-produits" class="grid grid-cols-3 border-b border-line">
            @for (u of universes; track u.universe; let i = $index) {
              <button
                type="button"
                role="tab"
                [id]="'onglet-' + u.slug"
                [attr.aria-selected]="active() === u.universe"
                [attr.aria-controls]="'univers-' + u.slug"
                [attr.tabindex]="active() === u.universe ? 0 : -1"
                class="-mb-px border-b pb-3 pt-1 text-left text-sm uppercase tracking-label transition-colors duration-200"
                [class]="active() === u.universe ? 'border-esper font-medium text-esper' : 'border-transparent text-ink-500 hover:text-ink'"
                (click)="active.set(u.universe)"
                (keydown)="onTabKeydown($event, i)"
              >
                {{ u.label }}
              </button>
            }
          </div>

          @for (u of universes; track u.universe) {
            <div role="tabpanel" [id]="'univers-' + u.slug" [attr.aria-labelledby]="'onglet-' + u.slug" [hidden]="active() !== u.universe">
              <ul class="py-5" [attr.aria-busy]="navigationLoading()">
                @if (navigationLoading()) {
                  <!-- Catégories pas encore reçues : lignes fantômes à la hauteur des liens -->
                  @for (w of ['w-32', 'w-40', 'w-28', 'w-36']; track w) {
                    <li class="flex h-12 items-center" aria-hidden="true"><span class="skeleton h-5" [class]="w"></span></li>
                  }
                  <li class="sr-only" role="status">Chargement…</li>
                }
                @for (category of catalog.categoriesOf(u.universe); track category.slug) {
                  <li>
                    <a [routerLink]="['/', u.slug, category.slug]" class="block py-2.5 text-xl font-light text-ink no-underline hover:text-esper">
                      {{ category.name }}
                    </a>
                  </li>
                }
                <li>
                  <a [routerLink]="['/', u.slug]" class="mt-2 inline-block py-2.5 no-underline">
                    <span class="link-label">Tout voir — {{ u.label }}</span>
                  </a>
                </li>
              </ul>
            </div>
          }

          <ul class="border-t border-line pt-6">
            <li>
              <a routerLink="/collection" class="block py-2.5 text-sm uppercase tracking-label text-ink no-underline hover:text-esper">Toute la collection</a>
            </li>
            <li>
              <a routerLink="/notre-histoire" class="block py-2.5 text-sm uppercase tracking-label text-ink no-underline hover:text-esper">Notre histoire</a>
            </li>
            <li>
              <a routerLink="/contact" class="block py-2.5 text-sm uppercase tracking-label text-ink no-underline hover:text-esper">Nous contacter</a>
            </li>
            @if (shop.contestEnabled()) {
              <li>
                <a routerLink="/jeu-concours" class="block py-2.5 text-sm uppercase tracking-label text-ink no-underline hover:text-esper">Jeu concours</a>
              </li>
            }
          </ul>

          <ul class="mt-6 border-t border-line pt-6 text-sm text-ink-600">
            <li><a routerLink="/mes-commandes" class="block py-1.5 text-ink-600 no-underline hover:text-ink">Suivre ma commande</a></li>
            <li><a routerLink="/livraison-retours" class="block py-1.5 text-ink-600 no-underline hover:text-ink">Livraison et retours</a></li>
            <li><a routerLink="/faq" class="block py-1.5 text-ink-600 no-underline hover:text-ink">FAQ</a></li>
          </ul>
        </nav>
      </div>
    </div>
  `,
})
export class NavDrawerComponent {
  readonly open = input(false);
  readonly closed = output<void>();

  readonly catalog = inject(CatalogService);
  /** Navigation du catalogue pas encore reçue. */
  readonly navigationLoading = computed(() => this.catalog.navigation() === null && !this.catalog.navigationError());
  readonly shop = inject(ShopService);
  private readonly document = inject(DOCUMENT);
  private readonly isBrowser = injectIsBrowser();

  private readonly panel = viewChild.required<ElementRef<HTMLElement>>('panel');
  private readonly closeButton = viewChild.required<ElementRef<HTMLButtonElement>>('closeButton');

  readonly universes = UNIVERSES;
  readonly active = signal<Universe>('MEN');
  readonly icClose = X;

  constructor() {
    effect(() => {
      const open = this.open();
      if (!this.isBrowser) {
        return;
      }
      // Pas de défilement de la page derrière le tiroir.
      this.document.body.style.overflow = open ? 'hidden' : '';
      if (open) {
        // Après la levée de `inert` par le rendu.
        setTimeout(() => this.closeButton().nativeElement.focus(), 50);
      }
    });
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.open()) {
      this.closed.emit();
    }
  }

  /** Un clic sur un lien ferme le tiroir, même si la navigation ne change pas d'URL. */
  onPanelClick(event: MouseEvent): void {
    if ((event.target as HTMLElement | null)?.closest('a[href]')) {
      this.closed.emit();
    }
  }

  /** Flèches gauche / droite, Début / Fin entre les onglets d'univers. */
  onTabKeydown(event: KeyboardEvent, index: number): void {
    const count = this.universes.length;
    let next: number;
    switch (event.key) {
      case 'ArrowRight':
        next = (index + 1) % count;
        break;
      case 'ArrowLeft':
        next = (index - 1 + count) % count;
        break;
      case 'Home':
        next = 0;
        break;
      case 'End':
        next = count - 1;
        break;
      default:
        return;
    }
    event.preventDefault();
    const target = this.universes[next];
    this.active.set(target.universe);
    this.panel().nativeElement.querySelector<HTMLElement>(`#onglet-${target.slug}`)?.focus();
  }

  trapFocus(event: KeyboardEvent): void {
    if (event.key !== 'Tab') {
      return;
    }
    const focusable = Array.from(this.panel().nativeElement.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
      (el) => el.offsetParent !== null,
    );
    if (!focusable.length) {
      return;
    }
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    const current = this.document.activeElement;
    if (event.shiftKey && current === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && current === last) {
      event.preventDefault();
      first.focus();
    }
  }
}
