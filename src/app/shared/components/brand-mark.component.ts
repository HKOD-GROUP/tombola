import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

export type BrandMarkVariant = 'horizontal' | 'stacked' | 'emblem' | 'wordmark';

/**
 * Logo ESPER : emblème (trèfle à quatre feuilles en nœud celtique, extrait du
 * cahier des charges) + mot « ESPER » très espacé.
 *
 * L'emblème est un masque teinté par `currentColor` (classe `.esper-emblem`) :
 * le logo prend la couleur du texte du parent — `text-esper` sur fond blanc,
 * `text-white` sur fond émeraude.
 *
 * - `horizontal` (défaut) : emblème à gauche du mot (en-tête, back-office).
 * - `stacked` : emblème au-dessus du mot (pied de page, pages éditoriales).
 * - `emblem` / `wordmark` : l'un ou l'autre seul.
 */
@Component({
  selector: 'app-brand-mark',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (variant() !== 'wordmark') {
      <span
        class="esper-emblem"
        [class.esper-emblem-lg]="size() > 72"
        [style.width.px]="size()"
        [style.height.px]="size()"
        aria-hidden="true"
      ></span>
    }
    @if (variant() !== 'emblem') {
      <span
        class="block whitespace-nowrap font-display font-medium uppercase leading-none tracking-brand"
        [style.font-size.px]="textSize()"
        style="margin-right: -0.42em"
        >ESPER</span
      >
    }
  `,
  host: {
    class: 'inline-flex items-center',
    '[class.flex-col]': "variant() === 'stacked'",
    '[style.gap.px]': 'gap()',
  },
})
export class BrandMarkComponent {
  /** Hauteur de l'emblème en px (ou taille du mot pour `wordmark`). */
  readonly size = input(28);
  readonly variant = input<BrandMarkVariant>('horizontal');
  /** Taille du mot « ESPER » en px ; calculée d'après `size` par défaut. */
  readonly wordSize = input<number | null>(null);

  readonly textSize = computed(() => {
    const explicit = this.wordSize();
    if (explicit) {
      return explicit;
    }
    const size = this.size();
    switch (this.variant()) {
      case 'wordmark':
        return size;
      case 'stacked':
        return Math.max(12, Math.round(size * 0.22));
      default:
        return Math.max(13, Math.round(size * 0.62));
    }
  });

  readonly gap = computed(() => (this.variant() === 'stacked' ? Math.round(this.size() * 0.3) : Math.round(this.size() * 0.42)));
}
