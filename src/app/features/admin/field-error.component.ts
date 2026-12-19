import { ChangeDetectionStrategy, Component, computed, effect, input, signal } from '@angular/core';
import { AbstractControl } from '@angular/forms';

const DEFAULTS: Record<string, (e: Record<string, unknown>) => string> = {
  required: () => 'Champ obligatoire.',
  maxlength: (e) => `${String(e['requiredLength'])} caractères maximum.`,
  minlength: (e) => `${String(e['requiredLength'])} caractères minimum.`,
  min: (e) => `Valeur minimale : ${String(e['min'])}.`,
  max: (e) => `Valeur maximale : ${String(e['max'])}.`,
  email: () => 'Adresse e-mail invalide.',
  pattern: () => 'Format invalide.',
  euros: () => 'Montant invalide (exemple : 49,90).',
  integer: () => 'Nombre entier attendu.',
  url: () => 'Adresse attendue au format https://…',
};

/**
 * Message d'erreur d'un champ de formulaire réactif, affiché une fois le champ
 * visité (ou après une tentative d'enregistrement, via `markAllAsTouched`).
 *
 *   <app-field-error [control]="form.controls.name" [messages]="{ required: 'Le nom est obligatoire.' }" />
 */
@Component({
  selector: 'app-field-error',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (message(); as m) {
      <p class="field-error" role="alert">{{ m }}</p>
    }
  `,
})
export class FieldErrorComponent {
  readonly control = input.required<AbstractControl>();
  /** Messages propres au champ, par clé d'erreur ; sinon message générique. */
  readonly messages = input<Record<string, string>>({});

  /** Incrémenté à chaque événement du contrôle (valeur, statut, « visité »). */
  private readonly tick = signal(0);

  readonly message = computed(() => {
    this.tick();
    const control = this.control();
    if (!control.errors || !control.touched) {
      return null;
    }
    const [key, detail] = Object.entries(control.errors)[0];
    return this.messages()[key] ?? DEFAULTS[key]?.((detail ?? {}) as Record<string, unknown>) ?? 'Valeur invalide.';
  });

  constructor() {
    effect((onCleanup) => {
      const sub = this.control().events.subscribe(() => this.tick.update((n) => n + 1));
      onCleanup(() => sub.unsubscribe());
    });
  }
}
