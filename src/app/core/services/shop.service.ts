import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, catchError, of, shareReplay, tap } from 'rxjs';

import { PublicShop } from '../models/esper.models';
import { PUBLIC_API } from './api';
import { SsrTransferService } from './ssr-transfer.service';

export const DEFAULT_SLOGAN = 'La chance des uns fait le bonheur des autres.';

/**
 * Valeurs affichées tant que `GET /public/shop` n'a pas répondu (ou si l'API
 * est injoignable) : le site reste présentable, concours désactivé.
 */
export const DEFAULT_SHOP: PublicShop = {
  shopName: 'ESPER',
  slogan: DEFAULT_SLOGAN,
  associationPercent: 10,
  heroTitle: 'Collection de lancement',
  heroSubtitle: 'Une mode premium, moderne et intemporelle.',
  heroImageUrl: null,
  menImageUrl: null,
  womenImageUrl: null,
  kidsImageUrl: null,
  shippingFeeCents: 0,
  freeShippingThresholdCents: null,
  contactEmail: null,
  contactPhone: null,
  contactAddress: null,
  instagramUrl: null,
  tiktokUrl: null,
  facebookUrl: null,
  contestEnabled: false,
  contestTeaser: null,
};

/**
 * Réglages publics de la boutique (`GET /public/shop`), chargés une fois puis
 * partagés. `shop()` vaut `null` tant que rien n'est chargé ; `view()` fournit
 * toujours un objet complet (valeurs par défaut + champs non vides de l'API).
 */
@Injectable({ providedIn: 'root' })
export class ShopService {
  private readonly http = inject(HttpClient);
  private readonly transfer = inject(SsrTransferService);

  readonly shop = signal<PublicShop | null>(null);
  /** `true` dès que l'appel est terminé, en succès ou en échec. */
  readonly loaded = signal(false);
  /** `true` si le dernier appel a échoué (API injoignable). */
  readonly error = signal(false);

  readonly view = computed<PublicShop>(() => mergeShop(this.shop()));
  /** Le concours n'est visible que si l'API le dit explicitement. */
  readonly contestEnabled = computed(() => this.shop()?.contestEnabled === true);

  private request$: Observable<PublicShop | null> | null = null;

  load(force = false): Observable<PublicShop | null> {
    if (!this.request$ || force) {
      this.request$ = this.transfer
        .get('shop', () => this.http.get<PublicShop>(`${PUBLIC_API}/shop`))
        .pipe(
          tap((shop) => {
            this.shop.set(shop);
            this.error.set(false);
            this.loaded.set(true);
          }),
          catchError(() => {
            this.error.set(true);
            this.loaded.set(true);
            this.request$ = null;
            return of(null);
          }),
          shareReplay(1),
        );
    }
    return this.request$;
  }
}

/** Les champs texte vides de l'API ne masquent pas les valeurs par défaut. */
function mergeShop(shop: PublicShop | null): PublicShop {
  if (!shop) {
    return DEFAULT_SHOP;
  }
  const text = (value: string | null | undefined, fallback: string) => (value && value.trim() ? value : fallback);
  return {
    ...DEFAULT_SHOP,
    ...shop,
    shopName: text(shop.shopName, DEFAULT_SHOP.shopName),
    slogan: text(shop.slogan, DEFAULT_SHOP.slogan),
    heroTitle: text(shop.heroTitle, DEFAULT_SHOP.heroTitle),
    heroSubtitle: text(shop.heroSubtitle, DEFAULT_SHOP.heroSubtitle),
    associationPercent: typeof shop.associationPercent === 'number' ? shop.associationPercent : DEFAULT_SHOP.associationPercent,
  };
}
