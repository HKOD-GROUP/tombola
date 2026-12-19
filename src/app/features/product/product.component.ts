import { DOCUMENT } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  computed,
  effect,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { Check, LucideAngularModule, Ruler, X } from 'lucide-angular';
import { Subject, catchError, combineLatest, map, of, startWith, switchMap, tap } from 'rxjs';

import { ProductDetail, ProductVariantView, universeInfo } from '../../core/models/esper.models';
import { CartService, MAX_QUANTITY_PER_LINE } from '../../core/services/cart.service';
import { CatalogService } from '../../core/services/catalog.service';
import { SeoService } from '../../core/services/seo.service';
import { ShopService } from '../../core/services/shop.service';
import { SiteContentService } from '../../core/services/site-content.service';
import { SiteLinkDirective } from '../../shared/components/site-link.directive';
import { injectSsrStatusSetter } from '../../core/tokens/platform.tokens';
import { formatEuros } from '../../core/utils/format';
import { MarkdownComponent } from '../../shared/components/markdown.component';
import { VisualComponent } from '../../shared/components/visual.component';
import { NotFoundComponent } from '../not-found/not-found.component';

type State = 'loading' | 'ready' | 'notfound' | 'error';

interface ColorOption {
  name: string;
  hex: string | null;
  available: boolean;
}

const JSON_LD_ID = 'product';

function excerpt(text: string, max = 155): string {
  const flat = text.replace(/\s+/g, ' ').trim();
  return flat.length <= max ? flat : `${flat.slice(0, max - 1).replace(/\s+\S*$/, '')}…`;
}

/**
 * Fiche produit (`/produit/:slug`) : galerie, prix, choix de la couleur puis de
 * la taille (tailles indisponibles barrées), guide des tailles en panneau,
 * disponibilité, ajout au panier, rappel livraison / retours et engagement.
 * Rendue par le serveur avec titre, description et données structurées
 * `Product` ; 404 si le produit n'existe pas ou n'est plus actif.
 */
@Component({
  selector: 'app-product',
  standalone: true,
  imports: [RouterLink, LucideAngularModule, VisualComponent, MarkdownComponent, NotFoundComponent, SiteLinkDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './product.component.html',
  host: { '(document:keydown.escape)': 'closeGuide()' },
})
export class ProductComponent {
  /** Paramètre de route `:slug`. */
  readonly slug = input.required<string>();

  private readonly catalog = inject(CatalogService);
  private readonly cart = inject(CartService);
  private readonly seo = inject(SeoService);
  private readonly shopService = inject(ShopService);
  private readonly document = inject(DOCUMENT);
  private readonly setStatus = injectSsrStatusSetter();

  private readonly guideClose = viewChild<ElementRef<HTMLButtonElement>>('guideClose');
  private readonly guidePanel = viewChild<ElementRef<HTMLElement>>('guidePanel');
  private readonly guideTrigger = viewChild<ElementRef<HTMLButtonElement>>('guideTrigger');

  readonly icCheck = Check;
  readonly icRuler = Ruler;
  readonly icClose = X;
  readonly formatEuros = formatEuros;

  readonly shop = this.shopService.view;
  /** Textes de réassurance réglés dans le back-office (« Apparence et textes »). */
  readonly site = inject(SiteContentService);
  readonly shopLoaded = computed(() => this.shopService.shop() !== null);

  readonly state = signal<State>('loading');
  readonly product = signal<ProductDetail | null>(null);
  readonly selectedColor = signal<string | null>(null);
  readonly selectedSize = signal<string | null>(null);
  /** Image visible dans le carrousel mobile. */
  readonly slide = signal(0);
  readonly guideOpen = signal(false);
  /** Retour après un clic sur « Ajouter au panier ». */
  readonly added = signal<'added' | 'max' | null>(null);

  private readonly retry$ = new Subject<void>();
  private addedTimer: ReturnType<typeof setTimeout> | null = null;

  readonly universe = computed(() => {
    const p = this.product();
    return p ? universeInfo(p.universe) : null;
  });

  readonly images = computed(() => {
    const p = this.product();
    if (!p) {
      return [];
    }
    const images = (p.images ?? []).filter(Boolean);
    return images.length ? images : p.imageUrl ? [p.imageUrl] : [];
  });

  private readonly variants = computed<ProductVariantView[]>(() => this.product()?.variants ?? []);

  readonly colors = computed<ColorOption[]>(() => {
    const byName = new Map<string, ColorOption>();
    for (const v of this.variants()) {
      const existing = byName.get(v.colorName);
      if (existing) {
        existing.available = existing.available || v.available;
      } else {
        byName.set(v.colorName, { name: v.colorName, hex: v.colorHex, available: v.available });
      }
    }
    return [...byName.values()];
  });

  /** Tailles de la couleur choisie, dans l'ordre fourni par l'API. */
  readonly sizes = computed<ProductVariantView[]>(() => {
    const color = this.selectedColor();
    return color === null ? [] : this.variants().filter((v) => v.colorName === color);
  });

  readonly variant = computed<ProductVariantView | null>(() => {
    const size = this.selectedSize();
    return size === null ? null : (this.sizes().find((v) => v.size === size) ?? null);
  });

  readonly soldOut = computed(() => {
    const p = this.product();
    return !!p && (p.soldOut || !this.variants().some((v) => v.available));
  });

  readonly onSale = computed(() => {
    const p = this.product();
    return !!p && typeof p.compareAtPriceCents === 'number' && p.compareAtPriceCents > p.priceCents;
  });

  readonly canAdd = computed(() => !this.soldOut() && this.variant()?.available === true);

  readonly buttonLabel = computed(() => {
    if (this.soldOut()) {
      return 'Épuisé';
    }
    if (!this.selectedColor()) {
      return 'Choisissez une couleur';
    }
    if (!this.variant()) {
      return 'Choisissez une taille';
    }
    return this.added() === 'added' ? 'Ajouté au panier' : 'Ajouter au panier';
  });

  readonly shippingText = computed(() => {
    // Texte saisi dans le back-office ; vide : phrase calculée d'après les frais de port.
    const custom = this.site.text('product.shipping.text');
    if (custom) {
      return custom;
    }
    if (!this.shopLoaded()) {
      return 'Livraison en France métropolitaine.';
    }
    const shop = this.shop();
    const fee = shop.shippingFeeCents > 0 ? `${formatEuros(shop.shippingFeeCents, true)}` : 'offerte';
    const threshold =
      shop.shippingFeeCents > 0 && typeof shop.freeShippingThresholdCents === 'number'
        ? `, offerte dès ${formatEuros(shop.freeShippingThresholdCents, true)} d’achat`
        : '';
    return `Livraison en France métropolitaine : ${fee}${threshold}.`;
  });

  constructor() {
    this.shopService.load().subscribe();

    combineLatest([toObservable(this.slug), this.retry$.pipe(startWith(undefined))])
      .pipe(
        tap(() => {
          this.state.set('loading');
          this.resetSelection();
        }),
        switchMap(([slug]) =>
          this.catalog.product(slug).pipe(
            map((product) => ({ product, status: 200 })),
            catchError((err: unknown) => of({ product: null, status: err instanceof HttpErrorResponse ? err.status : 0 })),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe(({ product, status }) => {
        if (product && Array.isArray(product.variants)) {
          this.show(product);
        } else if (status === 404) {
          this.fail('notfound', 404);
        } else {
          this.fail('error', 503);
        }
      });

    // Panneau du guide des tailles : défilement de la page bloqué, focus rendu à la fermeture.
    effect(() => {
      const open = this.guideOpen();
      this.document.body.style.overflow = open ? 'hidden' : '';
      if (open) {
        setTimeout(() => this.guideClose()?.nativeElement.focus());
      }
    });

    inject(DestroyRef).onDestroy(() => {
      this.seo.removeJsonLd(JSON_LD_ID);
      this.document.body.style.overflow = '';
      if (this.addedTimer) {
        clearTimeout(this.addedTimer);
      }
    });
  }

  retry(): void {
    this.retry$.next();
  }

  selectColor(name: string): void {
    if (this.selectedColor() === name) {
      return;
    }
    this.selectedColor.set(name);
    this.added.set(null);
    // On garde la taille si elle existe et reste disponible dans la nouvelle couleur.
    const size = this.selectedSize();
    const same = this.sizes().find((v) => v.size === size);
    this.selectedSize.set(same?.available ? same.size : this.onlyAvailableSize());
  }

  selectSize(variant: ProductVariantView): void {
    if (!variant.available) {
      return;
    }
    this.selectedSize.set(variant.size);
    this.added.set(null);
  }

  addToCart(): void {
    const variant = this.variant();
    if (!variant || !this.canAdd()) {
      return;
    }
    const added = this.cart.add(variant.sku, 1);
    this.added.set(added > 0 ? 'added' : 'max');
    if (this.addedTimer) {
      clearTimeout(this.addedTimer);
    }
    this.addedTimer = setTimeout(() => this.added.set(null), 6000);
  }

  onGalleryScroll(event: Event): void {
    const el = event.target as HTMLElement;
    if (el.clientWidth > 0) {
      this.slide.set(Math.round(el.scrollLeft / el.clientWidth));
    }
  }

  openGuide(): void {
    this.guideOpen.set(true);
  }

  closeGuide(): void {
    if (!this.guideOpen()) {
      return;
    }
    this.guideOpen.set(false);
    this.guideTrigger()?.nativeElement.focus();
  }

  /** Tab et Maj+Tab restent dans le panneau du guide des tailles (dialogue modal). */
  trapGuideFocus(event: KeyboardEvent): void {
    const panel = this.guidePanel()?.nativeElement;
    if (event.key !== 'Tab' || !panel) {
      return;
    }
    const focusable = Array.from(panel.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])'));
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

  private show(product: ProductDetail): void {
    this.product.set(product);
    this.state.set('ready');

    // Présélection : première couleur disponible, et la taille s'il n'y en a qu'une.
    const colors = this.colors();
    const color = colors.find((c) => c.available) ?? colors[0] ?? null;
    this.selectedColor.set(color?.name ?? null);
    this.selectedSize.set(this.onlyAvailableSize());

    const universe = universeInfo(product.universe).label.toLowerCase();
    const description = product.description?.trim()
      ? excerpt(product.description)
      : `${product.name}, collection ${universe} ESPER. 10 % du chiffre d’affaires reversés à des associations.`;
    const path = `/produit/${product.slug}`;
    const images = this.images();
    this.seo.apply({
      title: `${product.name} | ESPER`,
      description,
      image: images[0] ?? null,
      imageAlt: product.name,
      canonicalPath: path,
    });
    this.seo.setJsonLd(JSON_LD_ID, {
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: product.name,
      description,
      ...(images.length ? { image: images } : {}),
      ...(product.categoryName ? { category: product.categoryName } : {}),
      brand: { '@type': 'Brand', name: 'ESPER' },
      url: this.seo.absolute(path),
      offers: {
        '@type': 'Offer',
        url: this.seo.absolute(path),
        priceCurrency: 'EUR',
        price: (product.priceCents / 100).toFixed(2),
        availability: this.soldOut() ? 'https://schema.org/OutOfStock' : 'https://schema.org/InStock',
        itemCondition: 'https://schema.org/NewCondition',
      },
    });
  }

  private fail(state: 'notfound' | 'error', status: number): void {
    this.product.set(null);
    this.state.set(state);
    this.setStatus(status);
    this.seo.removeJsonLd(JSON_LD_ID);
    this.seo.apply(
      state === 'notfound'
        ? { title: 'Article introuvable | ESPER', description: 'Cet article n’existe pas ou n’est plus proposé.', noindex: true }
        : { title: 'Article momentanément indisponible | ESPER', description: 'Cette page n’a pas pu être chargée.', noindex: true },
    );
  }

  private resetSelection(): void {
    this.selectedColor.set(null);
    this.selectedSize.set(null);
    this.slide.set(0);
    this.added.set(null);
    this.guideOpen.set(false);
  }

  /** Taille unique et disponible de la couleur choisie (« TU »), sinon `null`. */
  private onlyAvailableSize(): string | null {
    const sizes = this.sizes();
    return sizes.length === 1 && sizes[0].available ? sizes[0].size : null;
  }

  readonly maxPerLine = MAX_QUANTITY_PER_LINE;
}
