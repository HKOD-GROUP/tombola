import { ChangeDetectionStrategy, Component, afterNextRender, computed, effect, inject, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideAngularModule, Minus, Plus, X } from 'lucide-angular';

import { CartQuoteLine } from '../../core/models/esper.models';
import { CartLineIssue, CartService, MAX_QUANTITY_PER_LINE, PendingOrder, lineIssue } from '../../core/services/cart.service';
import { messageForCode } from '../../core/utils/api-error';
import { formatEuros, plural } from '../../core/utils/format';
import { CartSummaryComponent } from '../../shared/components/cart-summary.component';
import { PaymentLogosComponent } from '../../shared/components/payment-logos.component';
import { VisualComponent } from '../../shared/components/visual.component';

interface CartRow {
  sku: string;
  quantity: number;
  /** Ligne du devis ; absente tant que le devis n'a pas répondu. */
  quoted: CartQuoteLine | null;
  issue: CartLineIssue;
}

/**
 * Panier (`/panier`, rendu navigateur uniquement) : lignes du `localStorage`
 * enrichies par le devis du back (prix, visuel, disponibilité), quantités,
 * suppression, code promo, totaux et accès à la commande. Chaque modification
 * redemande un devis.
 */
@Component({
  selector: 'app-cart',
  standalone: true,
  imports: [RouterLink, LucideAngularModule, VisualComponent, CartSummaryComponent, PaymentLogosComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './cart.component.html',
})
export class CartComponent {
  readonly cart = inject(CartService);

  readonly icMinus = Minus;
  readonly icPlus = Plus;
  readonly icRemove = X;
  readonly formatEuros = formatEuros;
  readonly plural = plural;
  readonly maxPerLine = MAX_QUANTITY_PER_LINE;

  readonly pending = signal<PendingOrder | null>(null);
  readonly promoDraft = signal('');

  /** Lignes du panier dans l'ordre d'ajout, rapprochées du devis par SKU. */
  readonly rows = computed<CartRow[]>(() => {
    const quoted = new Map((this.cart.quote()?.lines ?? []).map((l) => [l.sku.toUpperCase(), l]));
    return this.cart.lines().map((line) => {
      const q = quoted.get(line.sku) ?? null;
      return { sku: line.sku, quantity: line.quantity, quoted: q, issue: q ? lineIssue(q) : null };
    });
  });

  readonly promoError = computed(() => {
    const code = this.cart.quote()?.promoError;
    return code ? messageForCode(code, 'Ce code promo ne peut pas être appliqué.') : null;
  });

  /** Commande possible : devis à jour, sans erreur ni ligne indisponible. */
  readonly canCheckout = computed(
    () => !!this.cart.quote() && !this.cart.quoteLoading() && !this.cart.quoteError() && !this.cart.hasIssues(),
  );

  constructor() {
    afterNextRender(() => {
      this.cart.restore();
      this.pending.set(this.cart.getPendingOrder());
      this.promoDraft.set(this.cart.promoCode() ?? '');
    });
    // Tout changement de lignes ou de code promo redemande un devis.
    effect(() => {
      if (!this.cart.restored()) {
        return;
      }
      this.cart.lines();
      this.cart.promoCode();
      untracked(() => this.cart.refreshQuote());
    });
  }

  increase(row: CartRow): void {
    this.cart.setQuantity(row.sku, row.quantity + 1);
  }

  decrease(row: CartRow): void {
    this.cart.setQuantity(row.sku, row.quantity - 1);
  }

  /** Plafond de quantité : limite par ligne et stock annoncé par le devis. */
  maxFor(row: CartRow): number {
    const stock = row.quoted ? row.quoted.availableQuantity : MAX_QUANTITY_PER_LINE;
    return Math.min(MAX_QUANTITY_PER_LINE, Math.max(stock, 0));
  }

  /** Ramène la quantité au stock disponible. */
  adjust(row: CartRow): void {
    if (row.quoted) {
      this.cart.setQuantity(row.sku, row.quoted.availableQuantity);
    }
  }

  applyPromo(event: Event): void {
    event.preventDefault();
    const code = this.promoDraft().trim();
    if (!code) {
      return;
    }
    if (code.toUpperCase() === this.cart.promoCode()) {
      this.cart.refreshQuote();
      return;
    }
    this.cart.setPromoCode(code);
  }

  removePromo(): void {
    this.promoDraft.set('');
    this.cart.setPromoCode(null);
  }

  variantLabel(line: CartQuoteLine): string {
    return [line.colorName, line.size ? `Taille ${line.size}` : null].filter(Boolean).join(' · ');
  }
}
