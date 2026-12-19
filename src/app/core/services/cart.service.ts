import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Subscription } from 'rxjs';

import { CartLineRequest, CartQuote, CartQuoteLine, CartQuoteRequest } from '../models/esper.models';
import { parseApiError } from '../utils/api-error';
import { PUBLIC_API } from './api';

/** Une ligne du panier : une variante (SKU) et une quantité. */
export type CartLine = CartLineRequest;

/** Limites du back (`EsperRules`) : 50 lignes par commande, 20 pièces par ligne. */
export const MAX_CART_LINES = 50;
export const MAX_QUANTITY_PER_LINE = 20;

const STORAGE_KEY = 'esper_cart_v1';
const PROMO_KEY = 'esper_promo_v1';
const PENDING_KEY = 'esper_pending_order_v1';

/** Commande créée mais pas encore payée (reprise du paiement). */
export interface PendingOrder {
  reference: string;
  expiresAt: string;
}

/** Pourquoi une ligne du devis bloque la commande. */
export type CartLineIssue = 'unavailable' | 'insufficient' | null;

function safeStorage(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

/** Le back normalise les SKU en majuscules : on fait de même pour rapprocher devis et panier. */
function normalizeSku(sku: string): string {
  return sku.trim().toUpperCase();
}

function clampQuantity(quantity: number): number {
  return Math.max(0, Math.min(Math.floor(quantity), MAX_QUANTITY_PER_LINE));
}

export function lineIssue(line: CartQuoteLine): CartLineIssue {
  if (!line.available && line.availableQuantity <= 0) {
    return 'unavailable';
  }
  if (!line.available || line.availableQuantity < line.quantity) {
    return 'insufficient';
  }
  return null;
}

/**
 * Panier de la boutique.
 *
 * - Lignes `{ sku, quantity }` persistées dans `localStorage` sous
 *   `esper_cart_v1` (try/catch : navigation privée, stockage bloqué).
 * - Compatible SSR : rien n'est lu côté serveur ; l'en-tête appelle
 *   `restore()` après le premier rendu navigateur.
 * - Les prix ne sont jamais stockés : `refreshQuote()` demande le devis à
 *   `POST /public/cart/quote` (prix, disponibilité, remise, livraison).
 */
@Injectable({ providedIn: 'root' })
export class CartService {
  private readonly http = inject(HttpClient);

  private readonly linesSignal = signal<CartLine[]>([]);
  private readonly promoSignal = signal<string | null>(null);
  private readonly restoredSignal = signal(false);

  readonly lines = this.linesSignal.asReadonly();
  /** Code promo saisi (pas forcément valide : voir `quote().promoError`). */
  readonly promoCode = this.promoSignal.asReadonly();
  /** `true` une fois le stockage lu (toujours `false` côté serveur). */
  readonly restored = this.restoredSignal.asReadonly();
  /** Nombre total de pièces (compteur de l'en-tête). */
  readonly count = computed(() => this.linesSignal().reduce((n, l) => n + l.quantity, 0));
  readonly isEmpty = computed(() => this.linesSignal().length === 0);

  /** Dernier devis reçu ; `null` tant qu'aucun devis n'a abouti ou si le panier est vide. */
  readonly quote = signal<CartQuote | null>(null);
  readonly quoteLoading = signal(false);
  /** Message d'erreur du dernier devis (API injoignable…), sinon `null`. */
  readonly quoteError = signal<string | null>(null);

  /** Au moins une ligne du devis empêche de commander. */
  readonly hasIssues = computed(() => (this.quote()?.lines ?? []).some((l) => lineIssue(l) !== null));

  private quoteSub: Subscription | null = null;

  restore(): void {
    if (this.restoredSignal()) {
      return;
    }
    const storage = safeStorage();
    if (storage) {
      try {
        const raw = storage.getItem(STORAGE_KEY);
        const parsed = raw ? (JSON.parse(raw) as unknown) : [];
        if (Array.isArray(parsed)) {
          const merged = new Map<string, number>();
          for (const item of parsed) {
            const l = item as Partial<CartLine> | null;
            if (!l || typeof l.sku !== 'string' || !l.sku.trim() || typeof l.quantity !== 'number') {
              continue;
            }
            const sku = normalizeSku(l.sku);
            const quantity = clampQuantity((merged.get(sku) ?? 0) + l.quantity);
            if (quantity > 0) {
              merged.set(sku, quantity);
            }
          }
          this.linesSignal.set([...merged].slice(0, MAX_CART_LINES).map(([sku, quantity]) => ({ sku, quantity })));
        }
        const promo = storage.getItem(PROMO_KEY);
        this.promoSignal.set(promo && promo.trim() ? promo.trim().toUpperCase() : null);
      } catch {
        // Contenu illisible : on repart d'un panier vide.
      }
    }
    this.restoredSignal.set(true);
  }

  quantityOf(sku: string): number {
    const key = normalizeSku(sku);
    return this.linesSignal().find((l) => l.sku === key)?.quantity ?? 0;
  }

  /** Ajoute `quantity` pièces d'une variante ; renvoie le nombre réellement ajouté (plafonds du back). */
  add(sku: string, quantity = 1): number {
    this.restore();
    const key = normalizeSku(sku);
    const lines = [...this.linesSignal()];
    const index = lines.findIndex((l) => l.sku === key);
    const current = index >= 0 ? lines[index].quantity : 0;
    if (index < 0 && lines.length >= MAX_CART_LINES) {
      return 0;
    }
    const next = clampQuantity(current + Math.max(0, quantity));
    if (next === current) {
      return 0;
    }
    if (index >= 0) {
      lines[index] = { sku: key, quantity: next };
    } else {
      lines.push({ sku: key, quantity: next });
    }
    this.commit(lines);
    return next - current;
  }

  /** Fixe la quantité d'une ligne ; 0 la supprime. */
  setQuantity(sku: string, quantity: number): void {
    const key = normalizeSku(sku);
    const q = clampQuantity(quantity);
    this.commit(
      this.linesSignal()
        .map((l) => (l.sku === key ? { ...l, quantity: q } : l))
        .filter((l) => l.quantity > 0),
    );
  }

  remove(sku: string): void {
    const key = normalizeSku(sku);
    this.commit(this.linesSignal().filter((l) => l.sku !== key));
  }

  /** Vide le panier et oublie le code promo (commande payée). */
  clear(): void {
    this.setPromoCode(null);
    this.commit([]);
  }

  setPromoCode(code: string | null): void {
    const value = code && code.trim() ? code.trim().toUpperCase() : null;
    this.promoSignal.set(value);
    const storage = safeStorage();
    try {
      if (value) {
        storage?.setItem(PROMO_KEY, value);
      } else {
        storage?.removeItem(PROMO_KEY);
      }
    } catch {
      // Stockage bloqué : le code reste en mémoire.
    }
  }

  /** Corps commun au devis et à la commande. */
  toRequest(): CartQuoteRequest {
    return { lines: this.linesSignal().map((l) => ({ ...l })), promoCode: this.promoSignal() };
  }

  /**
   * Recalcule le devis du panier courant. Une demande en cours est annulée :
   * seul le dernier état du panier compte. Ne lève jamais d'erreur (signal
   * `quoteError`).
   */
  refreshQuote(): void {
    this.quoteSub?.unsubscribe();
    this.quoteSub = null;
    if (this.isEmpty()) {
      this.quote.set(null);
      this.quoteError.set(null);
      this.quoteLoading.set(false);
      return;
    }
    this.quoteLoading.set(true);
    this.quoteSub = this.http.post<CartQuote>(`${PUBLIC_API}/cart/quote`, this.toRequest()).subscribe({
      next: (quote) => {
        this.quote.set({ ...quote, lines: Array.isArray(quote?.lines) ? quote.lines : [] });
        this.quoteError.set(null);
        this.quoteLoading.set(false);
      },
      error: (err: unknown) => {
        this.quoteError.set(parseApiError(err, 'Le détail de votre panier n’a pas pu être chargé.').message);
        this.quoteLoading.set(false);
      },
    });
  }

  /* ---------- Commande en attente de paiement (reprise) ---------- */

  getPendingOrder(): PendingOrder | null {
    const storage = safeStorage();
    try {
      const raw = storage?.getItem(PENDING_KEY);
      const p = raw ? (JSON.parse(raw) as PendingOrder) : null;
      if (p && typeof p.reference === 'string' && new Date(p.expiresAt).getTime() > Date.now()) {
        return p;
      }
    } catch {
      // ignore
    }
    return null;
  }

  setPendingOrder(order: PendingOrder | null): void {
    const storage = safeStorage();
    try {
      if (order) {
        storage?.setItem(PENDING_KEY, JSON.stringify(order));
      } else {
        storage?.removeItem(PENDING_KEY);
      }
    } catch {
      // ignore
    }
  }

  private commit(lines: CartLine[]): void {
    this.linesSignal.set(lines);
    const storage = safeStorage();
    try {
      storage?.setItem(STORAGE_KEY, JSON.stringify(lines));
    } catch {
      // Quota dépassé / stockage bloqué : le panier reste en mémoire.
    }
  }
}
