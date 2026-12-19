import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/**
 * Lignes squelettes d'un tableau du back-office, posées sur le `<tbody>` pour
 * garder l'en-tête réel :
 *
 *   <tbody adminTableSkeleton [cols]="['', 'hidden md:table-cell', 'text-right']"></tbody>
 *
 * `cols` reprend, colonne par colonne, les classes des `<th>` (masquage
 * responsive, alignement) afin que le squelette ait la forme du tableau chargé.
 * Purement décoratif (`aria-hidden`) : le conteneur porte `aria-busy` et un
 * libellé `sr-only` « Chargement… ».
 */
@Component({
  selector: 'tbody[adminTableSkeleton]',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { 'aria-hidden': 'true' },
  template: `
    @for (r of rowList(); track r) {
      <tr class="pointer-events-none">
        @for (c of cols(); track $index; let i = $index) {
          <td [class]="c">
            @if (i === 0) {
              <span class="flex items-center gap-3">
                @if (thumb()) {
                  <span class="skeleton h-12 w-10 shrink-0"></span>
                }
                <span class="block">
                  <span class="skeleton h-4" [style.width]="width(r, 0)"></span>
                  @if (twoLines()) {
                    <span class="skeleton mt-1.5 h-3" [style.width]="width(r + 3, 1)"></span>
                  }
                </span>
              </span>
            } @else {
              <span class="skeleton h-4" [class.ml-auto]="c.includes('text-right')" [style.width]="width(r, i)"></span>
            }
          </td>
        }
      </tr>
    }
  `,
})
export class TableSkeletonComponent {
  /** Classes de chaque colonne (une entrée par colonne, chaîne vide si aucune). */
  readonly cols = input.required<string[]>();
  readonly rows = input(7);
  /** Première colonne sur deux lignes (libellé + précision), comme les listes réelles. */
  readonly twoLines = input(true);
  /** Vignette devant la première colonne (liste des produits). */
  readonly thumb = input(false);
  readonly rowList = computed(() => Array.from({ length: this.rows() }, (_, i) => i));

  /** Largeurs variées mais stables d'un rendu à l'autre (pas d'aléatoire : SSR et hydratation identiques). */
  width(row: number, col: number): string {
    const step = (row * 7 + col * 5) % 6;
    // Bornées par la largeur d'écran : sur mobile, le squelette ne doit pas élargir le tableau au-delà de sa carte.
    return col === 0 ? `min(${120 + step * 14}px, 28vw)` : `min(${40 + step * 9}px, 11vw)`;
  }
}
