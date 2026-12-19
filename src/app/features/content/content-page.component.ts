import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';

import { ContentPage } from '../../core/models/esper.models';
import { ContentService } from '../../core/services/content.service';
import { SeoConfig, SeoService } from '../../core/services/seo.service';
import { ShopService } from '../../core/services/shop.service';
import { injectSsrStatusSetter } from '../../core/tokens/platform.tokens';
import { formatDateLong } from '../../core/utils/format';
import { MarkdownComponent } from '../../shared/components/markdown.component';

/** Données de route attendues : `{ contentSlug, contentTitle }` (voir `app.routes.ts`). */
export interface ContentRouteData {
  contentSlug: string;
  contentTitle: string;
}

/** Début du texte, sans la syntaxe Markdown, pour la balise de description. */
function excerpt(markdown: string, max = 155): string {
  const flat = markdown
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[#>*_`|]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return flat.length <= max ? flat : `${flat.slice(0, max - 1).replace(/\s+\S*$/, '')}…`;
}

/**
 * Page de contenu générique (livraison et retours, FAQ, mentions légales, CGV,
 * CGU, confidentialité) et page libre du back-office (`/pages/:slug`), rendue
 * depuis `GET /public/pages/{slug}` (Markdown). Page libre inconnue : 404.
 * Si l'API ne fournit pas la page : titre de la route et état vide.
 */
@Component({
  selector: 'app-content-page',
  standalone: true,
  imports: [RouterLink, MarkdownComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <article class="container-page pb-20 pt-14 sm:pb-28 sm:pt-24" [attr.aria-busy]="!loaded()">
      <header class="max-w-prose border-b border-ink pb-8">
        <p class="eyebrow !text-esper">Informations</p>
        @if (free && !loaded()) {
          <!-- Page libre : le titre vient de l'API -->
          <div class="mt-4 flex h-9 items-center sm:h-12" aria-hidden="true"><span class="skeleton h-7 w-2/3 sm:h-9"></span></div>
        } @else {
          <h1 class="mt-4 text-3xl font-normal sm:text-5xl">{{ page()?.title || fallbackTitle }}</h1>
        }
        @if (updatedAt(); as date) {
          <p class="mt-4 text-sm font-light text-ink-500">Mise à jour le {{ date }}</p>
        } @else if (!loaded()) {
          <div class="mt-4 flex h-5 items-center" aria-hidden="true"><span class="skeleton h-3 w-48"></span></div>
        }
      </header>

      @if (page()?.body; as body) {
        <app-markdown class="mt-10 sm:mt-12" [source]="body" />
      } @else if (loaded()) {
        <div class="mt-10 max-w-prose sm:mt-12">
          @if (free && !page()) {
            <p class="lead">Cette page n’existe pas ou n’est plus en ligne.</p>
          } @else {
            <p class="lead">Cette page est en cours de rédaction.</p>
            <p class="mt-4 font-light text-ink-600">
              Pour toute question d’ici là, notre équipe vous répond volontiers.
            </p>
          }
          <a routerLink="/contact" class="btn-secondary mt-8">Nous contacter</a>
        </div>
      } @else {
        <div class="mt-10 max-w-prose sm:mt-12" aria-hidden="true">
          <div class="skeleton-title mb-6 w-1/2"></div>
          <div class="space-y-3">
            <div class="skeleton-text w-11/12"></div>
            <div class="skeleton-text w-full"></div>
            <div class="skeleton-text w-10/12"></div>
            <div class="skeleton-text w-full"></div>
            <div class="skeleton-text w-7/12"></div>
          </div>
          <div class="mt-8 space-y-3">
            <div class="skeleton-text w-full"></div>
            <div class="skeleton-text w-11/12"></div>
            <div class="skeleton-text w-full"></div>
            <div class="skeleton-text w-1/2"></div>
          </div>
        </div>
        <p class="sr-only" role="status">Chargement…</p>
      }
    </article>
  `,
})
export class ContentPageComponent {
  private readonly route = inject(ActivatedRoute).snapshot;
  private readonly data = this.route.data as Partial<ContentRouteData>;
  /** Page libre (`/pages/:slug`) : ni slug ni titre dans la route, tout vient de l'API. */
  readonly free = !this.data.contentSlug;

  readonly fallbackTitle = this.data.contentTitle ?? (this.free ? 'Page introuvable' : '');
  readonly page = signal<ContentPage | null>(null);
  readonly loaded = signal(false);

  constructor() {
    const seo = inject(SeoService);
    const shop = inject(ShopService);
    const setStatus = injectSsrStatusSetter();
    const routeSeo = (this.data as { seo?: SeoConfig }).seo;
    const slug = this.data.contentSlug ?? (this.route.paramMap.get('slug') ?? '').toLowerCase();
    if (!slug) {
      this.loaded.set(true);
      return;
    }
    inject(ContentService)
      .page(slug)
      .subscribe((page) => {
        this.page.set(page);
        this.loaded.set(true);
        if (this.free) {
          if (!page) {
            setStatus(404);
          }
          const title = page?.title || this.fallbackTitle;
          seo.apply({
            title: `${title} | ${shop.view().shopName}`,
            description: excerpt(page?.body ?? '') || title,
            noindex: !page?.body,
          });
          return;
        }
        // Page pas encore rédigée : on ne propose pas un contenu vide à l'indexation.
        if (!page?.body && routeSeo) {
          seo.apply({ ...routeSeo, noindex: true });
        }
      });
  }

  updatedAt(): string | null {
    const iso = this.page()?.updatedAt;
    return iso ? formatDateLong(iso) : null;
  }
}
