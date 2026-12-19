import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { ContentPage } from '../../core/models/esper.models';
import { ContentService } from '../../core/services/content.service';
import { ShopService } from '../../core/services/shop.service';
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
  imports: [RouterLink, VisualComponent, BrandMarkComponent, MarkdownComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './story.component.html',
})
export class StoryComponent {
  private readonly shopService = inject(ShopService);
  readonly shop = this.shopService.view;

  readonly page = signal<ContentPage | null>(null);
  readonly fallbackTitle = STORY_FALLBACK_TITLE;
  readonly fallbackBody = STORY_FALLBACK_BODY;

  readonly leaves = [
    { name: 'Chance', meaning: 'Reconnaître les opportunités que la vie nous offre.' },
    { name: 'Solidarité', meaning: 'Soutenir ceux qui en ont besoin.' },
    { name: 'Espoir', meaning: 'Croire en un avenir meilleur.' },
    { name: 'Partage', meaning: 'Faire bénéficier les autres de notre réussite.' },
  ];

  constructor() {
    this.shopService.load().subscribe();
    inject(ContentService)
      .page('notre-histoire')
      .subscribe((page) => this.page.set(page));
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

  /** Slogan sans point final, pour la phrase « Parce que … ». */
  sloganTail(): string {
    const slogan = this.shop().slogan.trim().replace(/\.$/, '');
    return slogan.charAt(0).toLowerCase() + slogan.slice(1);
  }
}
