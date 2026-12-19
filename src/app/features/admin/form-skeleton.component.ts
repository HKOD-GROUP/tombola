import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/**
 * Squelette d'un formulaire du back-office : une carte par rubrique, chacune
 * avec un titre et des paires libellé + champ. `sections` donne le nombre de
 * champs de chaque carte ; `columns` le nombre de colonnes à partir de `sm`.
 * Décoratif (`aria-hidden`) : l'appelant fournit `aria-busy` et le libellé `sr-only`.
 */
@Component({
  selector: 'app-admin-form-skeleton',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { 'aria-hidden': 'true', class: 'block space-y-5' },
  template: `
    @for (fields of groups(); track $index; let s = $index) {
      <div class="card grid gap-4 p-5" [class.sm:grid-cols-2]="columns() === 2" [class.sm:grid-cols-3]="columns() === 3">
        <div class="skeleton h-6 w-40 max-w-full" [class.sm:col-span-2]="columns() === 2" [class.sm:col-span-3]="columns() === 3"></div>
        @for (f of fields; track f) {
          <div>
            <div class="skeleton mb-1.5 h-4 max-w-full" [style.width.px]="90 + ((s * 3 + f * 5) % 5) * 22"></div>
            <div class="skeleton h-[42px] w-full sm:h-10"></div>
          </div>
        }
      </div>
    }
    @if (actions()) {
      <div class="skeleton-btn !h-10"></div>
    }
  `,
})
export class FormSkeletonComponent {
  readonly sections = input<number[]>([4]);
  readonly columns = input<1 | 2 | 3>(2);
  /** Affiche l'emplacement du bouton d'enregistrement. */
  readonly actions = input(false);
  readonly groups = computed(() => this.sections().map((n) => Array.from({ length: n }, (_, i) => i)));
}
