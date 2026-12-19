import { ChangeDetectionStrategy, Component, ElementRef, effect, input, output, viewChild } from '@angular/core';

let nextId = 0;

/**
 * Fenêtre de confirmation des actions sensibles (suppression, remboursement…).
 * Le texte est projeté ; le focus arrive sur « Annuler » pour qu'Entrée ne
 * déclenche jamais l'action par mégarde. Échap ou clic hors de la fenêtre annule.
 *
 *   <app-confirm-dialog [open]="!!toDelete()" title="Supprimer ?" confirmLabel="Supprimer"
 *     [busy]="busy()" (confirm)="remove()" (cancel)="toDelete.set(null)">…</app-confirm-dialog>
 */
@Component({
  selector: 'app-confirm-dialog',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown.escape)': 'onEscape()' },
  template: `
    @if (open()) {
      <div class="fixed inset-0 z-50 flex items-end justify-center bg-ink/50 p-4 sm:items-center" (click)="dismiss()">
        <div
          role="alertdialog"
          aria-modal="true"
          [attr.aria-labelledby]="id + '-title'"
          [attr.aria-describedby]="id + '-body'"
          class="w-full max-w-md border border-line bg-white p-5 shadow-xl"
          (click)="$event.stopPropagation()"
        >
          <h2 [id]="id + '-title'" class="mb-2">{{ title() }}</h2>
          <div [id]="id + '-body'" class="text-sm leading-relaxed text-ink-700"><ng-content /></div>
          <div class="mt-5 flex flex-wrap justify-end gap-2">
            <button #cancelBtn type="button" class="btn-secondary btn-sm" [disabled]="busy()" (click)="cancel.emit()">
              {{ cancelLabel() }}
            </button>
            <button type="button" class="btn-sm" [class]="danger() ? 'btn-danger' : 'btn-primary'" [disabled]="busy()" (click)="confirm.emit()">
              {{ busy() ? 'Patientez…' : confirmLabel() }}
            </button>
          </div>
        </div>
      </div>
    }
  `,
})
export class ConfirmDialogComponent {
  readonly open = input(false);
  readonly title = input.required<string>();
  readonly confirmLabel = input('Confirmer');
  readonly cancelLabel = input('Annuler');
  /** Bouton de confirmation rouge (action irréversible). */
  readonly danger = input(true);
  readonly busy = input(false);
  readonly confirm = output<void>();
  readonly cancel = output<void>();

  readonly id = `confirm-${nextId++}`;
  private readonly cancelBtn = viewChild<ElementRef<HTMLButtonElement>>('cancelBtn');

  constructor() {
    effect(() => this.cancelBtn()?.nativeElement.focus());
  }

  onEscape(): void {
    if (this.open()) {
      this.dismiss();
    }
  }

  dismiss(): void {
    if (!this.busy()) {
      this.cancel.emit();
    }
  }
}
