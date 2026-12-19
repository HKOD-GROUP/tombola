import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';

import { ContentPage } from '../../core/models/esper.models';
import { ContentService } from '../../core/services/content.service';
import { SeoConfig, SeoService } from '../../core/services/seo.service';
import { formatDateLong } from '../../core/utils/format';
import { MarkdownComponent } from '../../shared/components/markdown.component';

/** Données de route attendues : `{ contentSlug, contentTitle }` (voir `app.routes.ts`). */
export interface ContentRouteData {
  contentSlug: string;
  contentTitle: string;
}

/**
 * Page de contenu générique (livraison et retours, FAQ, mentions légales, CGV,
 * confidentialité) rendue depuis `GET /public/pages/{slug}` (Markdown).
 * Si l'API ne fournit pas la page : titre de la route et état vide.
 */
@Component({
  selector: 'app-content-page',
  standalone: true,
  imports: [RouterLink, MarkdownComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <article class="container-page pb-20 pt-14 sm:pb-28 sm:pt-24">
      <header class="max-w-prose border-b border-ink pb-8">
        <p class="eyebrow !text-esper">Informations</p>
        <h1 class="mt-4 text-3xl font-normal sm:text-5xl">{{ page()?.title || fallbackTitle }}</h1>
        @if (updatedAt(); as date) {
          <p class="mt-4 text-sm font-light text-ink-500">Mise à jour le {{ date }}</p>
        }
      </header>

      @if (page()?.body; as body) {
        <app-markdown class="mt-10 sm:mt-12" [source]="body" />
      } @else if (loaded()) {
        <div class="mt-10 max-w-prose sm:mt-12">
          <p class="lead">Cette page est en cours de rédaction.</p>
          <p class="mt-4 font-light text-ink-600">
            Pour toute question d’ici là, notre équipe vous répond volontiers.
          </p>
          <a routerLink="/contact" class="btn-secondary mt-8">Nous contacter</a>
        </div>
      } @else {
        <div class="mt-10 max-w-prose space-y-4 sm:mt-12" aria-hidden="true">
          <div class="h-4 w-11/12 bg-ink-100"></div>
          <div class="h-4 w-full bg-ink-100"></div>
          <div class="h-4 w-9/12 bg-ink-100"></div>
        </div>
      }
    </article>
  `,
})
export class ContentPageComponent {
  private readonly data = inject(ActivatedRoute).snapshot.data as Partial<ContentRouteData>;

  readonly fallbackTitle = this.data.contentTitle ?? '';
  readonly page = signal<ContentPage | null>(null);
  readonly loaded = signal(false);

  constructor() {
    const seo = inject(SeoService);
    const routeSeo = (this.data as { seo?: SeoConfig }).seo;
    const slug = this.data.contentSlug;
    if (!slug) {
      this.loaded.set(true);
      return;
    }
    inject(ContentService)
      .page(slug)
      .subscribe((page) => {
        this.page.set(page);
        this.loaded.set(true);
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
