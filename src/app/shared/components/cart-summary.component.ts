import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';

import { CartService } from '../../core/services/cart.service';
import { ShopService } from '../../core/services/shop.service';
import { SiteContentService } from '../../core/services/site-content.service';
import { formatEuros } from '../../core/utils/format';
import { ContestEntriesNoteComponent } from '../../features/contest/components/contest-entries.component';
import { VisualComponent } from './visual.component';

/**
 * Récapitulatif du panier d'après le dernier devis (`CartService.quote`) :
 * lignes en lecture seule (option `lines`), sous-total, remise, livraison,
 * total, seuil de franco et rappel de l'engagement. Les montants viennent
 * toujours du back ; rien n'est calculé ici hormis le reste à atteindre pour
 * la livraison offerte.
 */
@Component({
  selector: 'app-cart-summary',
  standalone: true,
  imports: [VisualComponent, ContestEntriesNoteComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (quote(); as q) {
      @if (lines()) {
        <ul class="mb-5 divide-y divide-line border-b border-line">
          @for (line of q.lines; track line.sku) {
            <li class="flex gap-4 py-4 first:pt-0">
              <app-visual class="w-16 shrink-0" [src]="line.imageUrl" alt="" ratio="3 / 4" label="" />
              <div class="min-w-0 flex-1 text-sm">
                <p class="text-ink">{{ line.productName ?? 'Article indisponible' }}</p>
                <p class="mt-0.5 font-light text-ink-500">
                  {{ variantLabel(line.colorName, line.size) }}
                </p>
                <p class="mt-0.5 font-light text-ink-500">Quantité : {{ line.quantity }}</p>
              </div>
              <p class="shrink-0 text-sm tabular-nums">{{ formatEuros(line.lineTotalCents) }}</p>
            </li>
          }
        </ul>
      }

      <dl class="space-y-2.5 text-sm" [class.opacity-50]="cart.quoteLoading()">
        <div class="flex justify-between gap-4">
          <dt class="text-ink-600">Sous-total</dt>
          <dd class="tabular-nums">{{ formatEuros(q.subtotalCents) }}</dd>
        </div>
        @if (q.discountCents > 0) {
          <div class="flex justify-between gap-4 text-esper">
            <dt>Remise @if (q.promo; as promo) {<span class="font-light">({{ promo.label || promo.code }})</span>}</dt>
            <dd class="tabular-nums">−&nbsp;{{ formatEuros(q.discountCents) }}</dd>
          </div>
        }
        <div class="flex justify-between gap-4">
          <dt class="text-ink-600">
            Livraison
            @if (site.text('cart.shipping.zone'); as zone) {
              <span class="font-light text-ink-500">({{ zone }})</span>
            }
          </dt>
          <dd class="tabular-nums">{{ q.shippingCents > 0 ? formatEuros(q.shippingCents) : 'Offerte' }}</dd>
        </div>
        <div class="flex justify-between gap-4 border-t border-ink pt-4 text-base font-medium">
          <dt>Total <span class="text-xs font-light text-ink-500">TTC</span></dt>
          <dd class="tabular-nums">{{ formatEuros(q.totalCents) }}</dd>
        </div>
      </dl>

      @if (freeShippingRemaining(); as remaining) {
        <div class="mt-5">
          <p class="text-xs text-ink-600">
            Plus que <strong class="font-medium text-ink">{{ formatEuros(remaining, true) }}</strong> pour profiter de la livraison offerte.
          </p>
          <div class="mt-2 h-0.5 bg-ink-200" aria-hidden="true">
            <div class="h-full bg-esper transition-[width] duration-500 ease-esper" [style.width.%]="freeShippingProgress()"></div>
          </div>
        </div>
      }

      @if (site.text('cart.engagement.text'); as engagement) {
        <p class="mt-5 bg-esper-50 px-4 py-3 text-xs leading-5 text-esper-800">{{ engagement }}</p>
      }

      <!-- Rappel du jeu concours : masqué si désactivé ou sans participation -->
      <app-contest-entries-note class="mt-4" [count]="q.contestEntries" />
    } @else if (cart.quoteLoading()) {
      <div aria-busy="true">
        <div aria-hidden="true">
          @if (lines()) {
            <div class="mb-5 divide-y divide-line border-b border-line">
              @for (line of cart.lines(); track line.sku) {
                <div class="flex gap-4 py-4 first:pt-0">
                  <div class="skeleton aspect-[3/4] w-16 shrink-0"></div>
                  <div class="min-w-0 flex-1">
                    <div class="flex h-5 items-center"><span class="skeleton h-3.5 w-3/4"></span></div>
                    <div class="mt-0.5 flex h-5 items-center"><span class="skeleton h-3 w-1/2"></span></div>
                    <div class="mt-0.5 flex h-5 items-center"><span class="skeleton h-3 w-20"></span></div>
                  </div>
                  <div class="flex h-5 shrink-0 items-center"><span class="skeleton h-3.5 w-14"></span></div>
                </div>
              }
            </div>
          }
          <div class="space-y-2.5">
            <div class="flex h-5 items-center justify-between gap-4"><span class="skeleton h-3.5 w-20"></span><span class="skeleton h-3.5 w-16"></span></div>
            <div class="flex h-5 items-center justify-between gap-4"><span class="skeleton h-3.5 w-24"></span><span class="skeleton h-3.5 w-14"></span></div>
            <div class="flex h-[41px] items-end justify-between gap-4 border-t border-line pt-4"><span class="skeleton h-5 w-16"></span><span class="skeleton h-5 w-20"></span></div>
          </div>
          @if (site.text('cart.engagement.text')) {
            <div class="skeleton mt-5 h-16 w-full"></div>
          }
        </div>
        <p class="sr-only" role="status">Calcul du total…</p>
      </div>
    } @else if (cart.quoteError()) {
      <p class="text-sm text-ink-600">{{ cart.quoteError() }}</p>
    }
  `,
  host: { class: 'block' },
})
export class CartSummaryComponent {
  readonly cart = inject(CartService);
  private readonly shopService = inject(ShopService);

  /** Affiche aussi les lignes du panier, en lecture seule (page de commande). */
  readonly lines = input(false);

  readonly formatEuros = formatEuros;
  readonly quote = this.cart.quote;
  readonly shop = this.shopService.view;
  readonly site = inject(SiteContentService);

  /** Montant restant avant la livraison offerte ; `null` si sans objet. */
  readonly freeShippingRemaining = computed<number | null>(() => {
    const q = this.quote();
    const threshold = this.shopService.shop()?.freeShippingThresholdCents;
    if (!q || typeof threshold !== 'number' || threshold <= 0 || q.shippingCents <= 0) {
      return null;
    }
    const remaining = threshold - (q.subtotalCents - q.discountCents);
    return remaining > 0 ? remaining : null;
  });

  readonly freeShippingProgress = computed(() => {
    const q = this.quote();
    const threshold = this.shopService.shop()?.freeShippingThresholdCents;
    if (!q || typeof threshold !== 'number' || threshold <= 0) {
      return 0;
    }
    return Math.max(0, Math.min(100, ((q.subtotalCents - q.discountCents) / threshold) * 100));
  });

  constructor() {
    this.shopService.load().subscribe();
  }

  variantLabel(color: string | null, size: string | null): string {
    return [color, size ? `Taille ${size}` : null].filter(Boolean).join(' · ');
  }
}
