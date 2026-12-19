import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';

/**
 * Visuel à ratio fixé, avec bloc provisoire.
 *
 * Tant que `src` est nul (visuels non fournis) ou si l'image ne se charge pas,
 * affiche un bloc neutre légèrement teinté, l'emblème en filigrane et un
 * libellé discret, aux mêmes proportions que l'image finale : la mise en page
 * ne bouge pas quand les vrais visuels arrivent.
 *
 *   <app-visual [src]="product.imageUrl" [alt]="product.name" ratio="3 / 4" label="Visuel produit" />
 *
 * Avec `[ratio]="null"`, le bloc remplit son hôte : donner alors une hauteur ou
 * un `aspect-*` responsive à l'élément (`class="aspect-[4/5] md:aspect-[16/9]"`).
 * Le survol (`group-hover`) zoome très légèrement l'image si un parent porte `group`.
 */
@Component({
  selector: 'app-visual',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (showImage()) {
      <img
        [src]="src()"
        [alt]="alt()"
        class="absolute inset-0 h-full w-full object-cover transition-transform duration-[900ms] ease-esper group-hover:scale-[1.03]"
        [style.object-position]="position()"
        [attr.loading]="eager() ? 'eager' : 'lazy'"
        [attr.fetchpriority]="eager() ? 'high' : null"
        decoding="async"
        (error)="failedSrc.set(src() ?? null)"
      />
    } @else {
      <div
        class="absolute inset-0 flex flex-col items-center justify-center gap-4 px-4 text-center"
        [attr.role]="alt() ? 'img' : null"
        [attr.aria-label]="alt() || null"
        [attr.aria-hidden]="alt() ? null : 'true'"
      >
        @if (emblem()) {
          <span class="esper-emblem esper-emblem-lg aspect-square w-[18%] min-w-[36px] max-w-[96px] text-esper/15"></span>
        }
        @if (label()) {
          <span class="text-[10px] font-medium uppercase tracking-label text-ink-400">{{ label() }}</span>
        }
      </div>
    }
  `,
  host: {
    class: 'relative block overflow-hidden bg-mist',
    '[style.aspect-ratio]': 'ratio()',
  },
})
export class VisualComponent {
  readonly src = input<string | null | undefined>(null);
  readonly alt = input('');
  /** Ratio CSS (`'3 / 4'`, `'4 / 5'`, `'16 / 9'`…) ; `null` : l'hôte fixe ses dimensions. */
  readonly ratio = input<string | null>('4 / 5');
  /** Libellé discret du bloc provisoire ; chaîne vide pour le masquer. */
  readonly label = input('Visuel à venir');
  /** Emblème en filigrane dans le bloc provisoire. */
  readonly emblem = input(true);
  /** Image au-dessus de la ligne de flottaison : chargement immédiat et prioritaire. */
  readonly eager = input(false);
  /** `object-position` de l'image. */
  readonly position = input('center');

  readonly failedSrc = signal<string | null>(null);
  readonly showImage = computed(() => {
    const src = this.src();
    return !!src && this.failedSrc() !== src;
  });
}
