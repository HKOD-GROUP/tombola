import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';

import { ContentPage } from '../../core/models/esper.models';
import { ContentService } from '../../core/services/content.service';
import { ShopService } from '../../core/services/shop.service';
import { SiteContentService } from '../../core/services/site-content.service';
import { SiteLinkDirective } from '../../shared/components/site-link.directive';
import { BrandMarkComponent } from '../../shared/components/brand-mark.component';
import { MarkdownComponent } from '../../shared/components/markdown.component';
import { VisualComponent } from '../../shared/components/visual.component';

/** Titre et texte du cahier des charges (page 5), affichés tant que l'API ne fournit pas la page. */
export const STORY_FALLBACK_TITLE = 'Le luxe a plus de sens lorsqu’il se partage.';
export const STORY_FALLBACK_BODY = `ESPER est née d’une conviction : la réussite prend une autre dimension lorsqu’elle profite aussi aux autres. Inspiré des origines espagnoles de notre créateur, notre nom trouve sa source dans La Esperanza, une localité de Tenerife dont le nom signifie « l’espoir ».

Notre emblème, un trèfle à quatre feuilles aux lignes entrelacées, incarne quatre valeurs : la chance, la solidarité, l’espoir et le partage. Inspiré du nœud celtique, il évoque les liens qui nous unissent et la force du collectif.

Nous imaginons une mode premium, moderne et intemporelle, où chaque détail a son importance. Une marque de créateur qui associe l’exigence esthétique à un engagement concret : reverser 10 % de son chiffre d’affaires à des associations.`;

/**
 * Notre histoire : page éditoriale (grand visuel, texte aéré, emblème isolé,
 * les quatre feuilles, mise en avant du 10 % et du slogan).
 * Titre et texte viennent de `GET /public/pages/notre-histoire` (Markdown),
 * avec repli sur le texte du cahier des charges.
 */
@Component({
  selector: 'app-story',
  standalone: true,
  imports: [VisualComponent, BrandMarkComponent, MarkdownComponent, SiteLinkDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './story.component.html',
})
export class StoryComponent {
  private readonly shopService = inject(ShopService);
  readonly shop = this.shopService.view;
  /** Textes et visuels réglés dans le back-office (« Apparence et textes »). */
  readonly site = inject(SiteContentService);

  readonly page = signal<ContentPage | null>(null);
  /** `true` dès que la page a répondu (même absente) : avant, titre et texte sont des squelettes. */
  readonly loaded = signal(false);
  readonly fallbackTitle = STORY_FALLBACK_TITLE;
  readonly fallbackBody = STORY_FALLBACK_BODY;

  /** Les quatre valeurs, réglées dans le back-office ; une valeur sans nom n'est pas affichée. */
  readonly leaves = computed(() =>
    ([1, 2, 3, 4] as const)
      .map((i) => ({ name: this.site.text(`story.values.${i}.name`), meaning: this.site.text(`story.values.${i}.text`) }))
      .filter((leaf) => !!leaf.name),
  );

  /** Grand visuel : celui de la page, sinon le visuel de campagne de l'accueil. */
  readonly image = computed(() => this.site.raw('story.image') || this.shop().heroImageUrl);

  constructor() {
    this.shopService.load().subscribe();
    inject(ContentService)
      .page('notre-histoire')
      .subscribe((page) => {
        this.page.set(page);
        this.loaded.set(true);
      });
  }

  /** Le titre saisi dans le back-office, sauf s'il se limite au nom de la page. */
  title(): string {
    const title = this.page()?.title?.trim();
    return title && !/^notre histoire$/i.test(title) ? title : this.fallbackTitle;
  }

  body(): string {
    const body = this.page()?.body;
    return body && body.trim() ? body : this.fallbackBody;
  }

}
