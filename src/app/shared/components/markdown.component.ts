import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { renderMarkdown } from '../utils/markdown';

/**
 * Affiche un texte Markdown (pages de contenu) avec la typographie `.prose-legal`.
 * Le HTML produit est échappé par `renderMarkdown` puis assaini par Angular.
 */
@Component({
  selector: 'app-markdown',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="prose-legal" [innerHTML]="html()"></div>`,
  host: { class: 'block' },
})
export class MarkdownComponent {
  readonly source = input<string | null | undefined>('');
  readonly html = computed(() => renderMarkdown(this.source()));
}
