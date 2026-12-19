import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, catchError, of, shareReplay, tap } from 'rxjs';

import { PublicSite, SiteFooterPage } from '../models/esper.models';
import { PUBLIC_API } from './api';
import { ShopService } from './shop.service';
import { SITE_DEFAULTS, SiteTextKey } from './site-defaults';
import { SsrTransferService } from './ssr-transfer.service';

export interface SiteLink {
  label: string;
  url: string;
}

const SAFE_LINK = /^(\/(?!\/)\S*|https?:\/\/\S+|mailto:\S+|tel:\S+)$/i;

/** Lien utilisable tel quel dans un `href` : chemin du site, adresse web, e-mail ou téléphone. */
export function isSafeLink(url: string | null | undefined): url is string {
  return !!url && SAFE_LINK.test(url);
}

/**
 * Textes, visuels et options d'affichage configurables du site
 * (`GET /public/site`, écran « Apparence et textes » du back-office), chargés
 * une fois puis partagés, compatibles SSR (`SsrTransferService`).
 *
 * `text('cle')` rend la valeur en vigueur, variables remplacées
 * (`{boutique}`, `{slogan}`, `{slogan_suite}`, `{pourcentage}`, `{annee}`) ;
 * tant que l'API n'a pas répondu, ou si elle est injoignable, c'est la valeur
 * par défaut (`SITE_DEFAULTS`) : le site garde alors son aspect d'origine.
 * Une valeur vide est une vraie valeur : l'élément correspondant est masqué.
 */
@Injectable({ providedIn: 'root' })
export class SiteContentService {
  private readonly http = inject(HttpClient);
  private readonly transfer = inject(SsrTransferService);
  private readonly shop = inject(ShopService);

  readonly site = signal<PublicSite | null>(null);
  /** `true` dès que l'appel est terminé, en succès ou en échec. */
  readonly loaded = signal(false);

  private readonly year = new Date().getFullYear();
  private request$: Observable<PublicSite | null> | null = null;

  /** Pages libres à lister dans le pied de page (les pages système y ont leur place fixe). */
  readonly freeFooterPages = computed<SiteFooterPage[]>(() => (this.site()?.footerPages ?? []).filter((p) => !p.system));

  /** Réseaux sociaux renseignés : Instagram, TikTok et Facebook (réglages) puis les autres (textes du site). */
  readonly socials = computed<SiteLink[]>(() => {
    const shop = this.shop.view();
    return [
      { label: 'Instagram', url: shop.instagramUrl },
      { label: 'TikTok', url: shop.tiktokUrl },
      { label: 'Facebook', url: shop.facebookUrl },
      { label: 'YouTube', url: this.raw('social.youtube') },
      { label: 'X', url: this.raw('social.x') },
      { label: 'LinkedIn', url: this.raw('social.linkedin') },
      { label: 'Pinterest', url: this.raw('social.pinterest') },
      { label: 'Snapchat', url: this.raw('social.snapchat') },
      { label: 'WhatsApp', url: this.raw('social.whatsapp') },
    ].filter((s): s is SiteLink => !!s.url && /^https?:\/\//i.test(s.url));
  });

  load(force = false): Observable<PublicSite | null> {
    if (!this.request$ || force) {
      this.request$ = this.transfer
        .get('site', () => this.http.get<PublicSite>(`${PUBLIC_API}/site`))
        .pipe(
          tap((site) => {
            this.site.set(site && site.texts ? site : null);
            this.loaded.set(true);
          }),
          catchError(() => {
            this.loaded.set(true);
            this.request$ = null;
            return of(null);
          }),
          shareReplay(1),
        );
    }
    return this.request$;
  }

  /** Valeur brute (variables non remplacées) : valeur de l'API, sinon valeur par défaut. */
  raw(key: SiteTextKey): string {
    const value = this.site()?.texts?.[key];
    return typeof value === 'string' ? value : SITE_DEFAULTS[key];
  }

  /** Valeur affichable, variables remplacées. */
  text(key: SiteTextKey): string {
    return this.fill(this.raw(key));
  }

  /** Option d'affichage (`true` / `false`). */
  flag(key: SiteTextKey): boolean {
    return this.raw(key) === 'true';
  }

  /** Texte long découpé en paragraphes (séparés par une ligne vide). */
  paragraphs(key: SiteTextKey): string[] {
    return this.text(key)
      .split(/\n\s*\n/)
      .map((p) => p.trim())
      .filter(Boolean);
  }

  /** Lien configurable : chaîne vide s'il n'est pas utilisable (jamais de `javascript:`). */
  link(key: SiteTextKey): string {
    const url = this.raw(key).trim();
    return isSafeLink(url) ? url : '';
  }

  /** Liens « Libellé | adresse », un par ligne. */
  links(key: SiteTextKey): SiteLink[] {
    return this.raw(key)
      .split('\n')
      .map((line) => {
        const separator = line.lastIndexOf('|');
        return separator < 0 ? null : { label: this.fill(line.slice(0, separator).trim()), url: line.slice(separator + 1).trim() };
      })
      .filter((l): l is SiteLink => !!l && !!l.label && isSafeLink(l.url));
  }

  /**
   * Une page système est liée dans le pied de page tant que le back-office ne
   * l'en a pas retirée ; sans réponse de l'API, toutes le sont.
   */
  pageInFooter(slug: string): boolean {
    const site = this.site();
    return !site || !site.footerPages || site.footerPages.some((p) => p.slug === slug);
  }

  private fill(value: string): string {
    if (!value.includes('{')) {
      return value;
    }
    const shop = this.shop.view();
    const slogan = (shop.slogan ?? '').trim();
    const tail = slogan.replace(/\.$/, '');
    return value
      .replaceAll('{boutique}', shop.shopName)
      .replaceAll('{slogan_suite}', tail.charAt(0).toLowerCase() + tail.slice(1))
      .replaceAll('{slogan}', slogan)
      .replaceAll('{pourcentage}', String(shop.associationPercent))
      .replaceAll('{annee}', String(this.year));
  }
}
