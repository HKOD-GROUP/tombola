import { ChangeDetectionStrategy, Component, ElementRef, inject, signal, viewChild } from '@angular/core';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors, ValidatorFn, Validators } from '@angular/forms';
import { LucideAngularModule, Pencil, Plus, Trash2 } from 'lucide-angular';

import { Promotion, PromotionInput, PromotionType } from '../../core/models/esper.models';
import { AdminApiService } from '../../core/services/admin-api.service';
import { formatDateTimeShort, formatEuros, isoToParisLocalInput, parisLocalInputToIso } from '../../core/utils/format';
import { adminError, centsToEurosInput, eurosToCents, eurosValidator, integerValidator } from './admin-ui';
import { ConfirmDialogComponent } from './confirm-dialog.component';
import { TableSkeletonComponent } from './table-skeleton.component';
import { FieldErrorComponent } from './field-error.component';

/** Valeur selon le type : pourcentage entier de 1 à 100, ou montant en euros strictement positif. */
const valueValidator: ValidatorFn = (group: AbstractControl): ValidationErrors | null => {
  const type = group.get('type')?.value as PromotionType;
  const raw = String(group.get('value')?.value ?? '').trim();
  if (!raw) {
    return null;
  }
  if (type === 'PERCENT') {
    const n = Number(raw.replace(',', '.'));
    return Number.isInteger(n) && n >= 1 && n <= 100 ? null : { percentValue: true };
  }
  const cents = eurosToCents(raw);
  return cents !== null && cents > 0 ? null : { fixedValue: true };
};

/** La fin de validité doit suivre le début. */
const datesValidator: ValidatorFn = (group: AbstractControl): ValidationErrors | null => {
  const start = group.get('startsAt')?.value as string;
  const end = group.get('endsAt')?.value as string;
  return start && end && end <= start ? { dates: true } : null;
};

interface PromoState {
  label: string;
  badge: string;
}

@Component({
  selector: 'app-admin-promotions',
  standalone: true,
  imports: [ReactiveFormsModule, LucideAngularModule, FieldErrorComponent, ConfirmDialogComponent, TableSkeletonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mb-5 flex flex-wrap items-center justify-between gap-3">
      <h1>Promotions</h1>
      @if (!editing()) {
        <button data-tour="promos-new" type="button" class="btn-primary btn-sm" (click)="startCreate()">
          <lucide-icon [img]="icPlus" [size]="16" aria-hidden="true" /> Nouveau code promo
        </button>
      }
    </div>

    @if (notice()) {
      <p class="alert-success mb-4" role="status">{{ notice() }}</p>
    }
    @if (error()) {
      <p class="alert-error mb-4" role="alert">{{ error() }}</p>
    }

    @if (editing(); as mode) {
      <form data-tour="promos-form" #formEl class="card mb-5 grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-4" [formGroup]="form" (ngSubmit)="save()" novalidate>
        <h2 class="sm:col-span-2 lg:col-span-4">{{ mode === 'new' ? 'Nouveau code promo' : 'Modifier « ' + mode.code + ' »' }}</h2>
        <div data-tour="promo-code">
          <label class="label" for="promo-code">Code</label>
          <input id="promo-code" class="input font-mono uppercase" formControlName="code" autocomplete="off" placeholder="BIENVENUE10" />
          <app-field-error [control]="form.controls.code" [messages]="{ required: 'Le code est obligatoire.', pattern: 'Lettres, chiffres, tirets et tirets bas uniquement.' }" />
        </div>
        <div data-tour="promo-label" class="lg:col-span-3">
          <label class="label" for="promo-label">Libellé (affiché au client)</label>
          <input id="promo-label" class="input" formControlName="label" autocomplete="off" placeholder="10 % de bienvenue" />
          <app-field-error [control]="form.controls.label" [messages]="{ required: 'Le libellé est obligatoire.' }" />
        </div>
        <div data-tour="promo-type">
          <label class="label" for="promo-type">Type</label>
          <select id="promo-type" class="input" formControlName="type">
            <option value="PERCENT">Pourcentage</option>
            <option value="FIXED">Montant fixe</option>
          </select>
        </div>
        <div data-tour="promo-value">
          <label class="label" for="promo-value">{{ form.controls.type.value === 'PERCENT' ? 'Réduction (%)' : 'Réduction (€)' }}</label>
          <input id="promo-value" class="input" inputmode="decimal" formControlName="value" autocomplete="off"
            [placeholder]="form.controls.type.value === 'PERCENT' ? '10' : '5,00'"
            [class.!border-danger-600]="valueError() && form.controls.value.touched" />
          <app-field-error [control]="form.controls.value" [messages]="{ required: 'La valeur est obligatoire.' }" />
          @if (valueError() && form.controls.value.touched) {
            <p class="field-error" role="alert">{{ valueError() }}</p>
          }
        </div>
        <div data-tour="promo-min">
          <label class="label" for="promo-min">Minimum de commande (€)</label>
          <input id="promo-min" class="input" inputmode="decimal" formControlName="minOrder" autocomplete="off" placeholder="aucun" />
          <app-field-error [control]="form.controls.minOrder" />
        </div>
        <div data-tour="promo-max">
          <label class="label" for="promo-max">Quota d’utilisations</label>
          <input id="promo-max" type="number" min="1" step="1" inputmode="numeric" class="input" formControlName="maxUses" placeholder="illimité" />
          <app-field-error [control]="form.controls.maxUses" [messages]="{ min: 'Au moins 1, ou laissez vide pour illimité.' }" />
          @if (mode !== 'new') {
            <p class="hint">Déjà utilisé {{ mode.usedCount }} fois.</p>
          }
        </div>
        <div data-tour="promo-start" class="sm:col-span-1 lg:col-span-2">
          <label class="label" for="promo-start">Début de validité (heure de Paris)</label>
          <input id="promo-start" type="datetime-local" class="input" formControlName="startsAt" />
          <p class="hint">Vide : valable dès maintenant.</p>
        </div>
        <div data-tour="promo-end" class="sm:col-span-1 lg:col-span-2">
          <label class="label" for="promo-end">Fin de validité (heure de Paris)</label>
          <input id="promo-end" type="datetime-local" class="input" formControlName="endsAt" [class.!border-danger-600]="form.hasError('dates')" />
          @if (form.hasError('dates')) {
            <p class="field-error" role="alert">La fin doit être postérieure au début.</p>
          } @else {
            <p class="hint">Vide : sans date de fin.</p>
          }
        </div>
        <label data-tour="promo-active" class="flex items-start gap-2.5 text-sm sm:col-span-2 lg:col-span-4">
          <input type="checkbox" class="checkbox" formControlName="active" />
          <span>Actif <span class="block text-xs text-ink-500">un code inactif est refusé au panier, quelles que soient ses dates</span></span>
        </label>
        <div data-tour="promo-save" class="flex flex-wrap gap-2 sm:col-span-2 lg:col-span-4">
          <button type="submit" class="btn-primary btn-sm" [disabled]="saving()">{{ saving() ? 'Enregistrement…' : 'Enregistrer' }}</button>
          <button data-tour="promos-cancel" type="button" class="btn-ghost btn-sm" [disabled]="saving()" (click)="editing.set(null)">Annuler</button>
        </div>
      </form>
    }

    <div data-tour="promos-table" class="card overflow-x-auto" [class.opacity-60]="loading() && promotions().length" [attr.aria-busy]="loading()">
      @if (loading()) {
        <p class="sr-only" role="status">Chargement…</p>
      }
      <table class="table-admin">
        <thead>
          <tr>
            <th>Code</th>
            <th class="text-right">Réduction</th>
            <th class="hidden md:table-cell">Conditions</th>
            <th class="hidden text-right sm:table-cell">Utilisations</th>
            <th>État</th>
            <th><span class="sr-only">Actions</span></th>
          </tr>
        </thead>
        @if (loading() && !promotions().length) {
          <tbody adminTableSkeleton [cols]="['', 'text-right', 'hidden md:table-cell', 'hidden text-right sm:table-cell', '', 'text-right']" [rows]="6"></tbody>
        } @else {
        <tbody>
          @for (p of promotions(); track p.id) {
            @let st = state(p);
            <tr>
              <td>
                <span class="block font-mono font-medium">{{ p.code }}</span>
                <span class="block text-xs text-ink-500">{{ p.label }}</span>
                <span class="block text-xs text-ink-500 sm:hidden">{{ uses(p) }}</span>
              </td>
              <td class="whitespace-nowrap text-right tabular-nums">{{ discount(p) }}</td>
              <td class="hidden text-xs text-ink-600 md:table-cell">
                @for (line of conditions(p); track line) {
                  <span class="block">{{ line }}</span>
                } @empty {
                  <span class="text-ink-400">Sans condition</span>
                }
              </td>
              <td class="hidden whitespace-nowrap text-right tabular-nums sm:table-cell">{{ uses(p) }}</td>
              <td data-tour="promos-state"><span [class]="st.badge">{{ st.label }}</span></td>
              <td data-tour="promos-row-actions" class="whitespace-nowrap text-right">
                <button type="button" class="icon-btn !h-9 !w-9" (click)="startEdit(p)" [attr.aria-label]="'Modifier ' + p.code" title="Modifier">
                  <lucide-icon [img]="icEdit" [size]="16" aria-hidden="true" />
                </button>
                <button type="button" class="icon-btn !h-9 !w-9 hover:!text-danger-600" (click)="toDelete.set(p)" [attr.aria-label]="'Supprimer ' + p.code" title="Supprimer">
                  <lucide-icon [img]="icTrash" [size]="16" aria-hidden="true" />
                </button>
              </td>
            </tr>
          } @empty {
            <tr>
              <td colspan="6" class="!py-10 text-center text-ink-500">
                @if (loadFailed()) {
                  Liste indisponible. <button type="button" class="ml-1 underline" (click)="load()">Réessayer</button>
                } @else {
                  Aucun code promo pour le moment.
                }
              </td>
            </tr>
          }
        </tbody>
        }
      </table>
    </div>

    <app-confirm-dialog
      [open]="!!toDelete()"
      title="Supprimer ce code promo ?"
      confirmLabel="Supprimer"
      [busy]="deleting()"
      (confirm)="remove()"
      (cancel)="toDelete.set(null)"
    >
      Le code « {{ toDelete()?.code }} » ne pourra plus être utilisé.
      @if ((toDelete()?.usedCount ?? 0) > 0) {
        Il a déjà servi {{ toDelete()?.usedCount }} fois : pour le suspendre sans perdre son historique, désactivez-le plutôt.
      }
    </app-confirm-dialog>
  `,
})
export class AdminPromotionsComponent {
  private readonly api = inject(AdminApiService);
  private readonly formEl = viewChild<ElementRef<HTMLFormElement>>('formEl');

  readonly icPlus = Plus;
  readonly icEdit = Pencil;
  readonly icTrash = Trash2;

  readonly form = inject(FormBuilder).nonNullable.group(
    {
      code: ['', [Validators.required, Validators.maxLength(40), Validators.pattern(/^[A-Za-z0-9_-]+$/)]],
      label: ['', [Validators.required, Validators.maxLength(160)]],
      type: ['PERCENT' as PromotionType],
      value: ['', Validators.required],
      minOrder: ['', eurosValidator],
      maxUses: [null as number | null, [Validators.min(1), integerValidator]],
      startsAt: [''],
      endsAt: [''],
      active: [true],
    },
    { validators: [valueValidator, datesValidator] },
  );

  readonly promotions = signal<Promotion[]>([]);
  readonly loading = signal(true);
  readonly loadFailed = signal(false);
  readonly error = signal<string | null>(null);
  readonly notice = signal<string | null>(null);
  readonly editing = signal<Promotion | 'new' | null>(null);
  readonly saving = signal(false);
  readonly toDelete = signal<Promotion | null>(null);
  readonly deleting = signal(false);

  constructor() {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.loadFailed.set(false);
    this.error.set(null);
    this.api.promotions().subscribe({
      next: (list) => {
        this.promotions.set(list);
        this.loading.set(false);
      },
      error: (err: unknown) => {
        this.loading.set(false);
        this.loadFailed.set(true);
        this.error.set(adminError(err, 'Chargement des promotions impossible.'));
      },
    });
  }

  /* ---------- Affichage ---------- */

  discount(p: Promotion): string {
    return p.type === 'PERCENT' ? `− ${p.value} %` : `− ${formatEuros(p.value, true)}`;
  }

  uses(p: Promotion): string {
    return p.maxUses ? `${p.usedCount} / ${p.maxUses}` : `${p.usedCount}`;
  }

  conditions(p: Promotion): string[] {
    const lines: string[] = [];
    if (p.minOrderCents) {
      lines.push(`Dès ${formatEuros(p.minOrderCents, true)} d’achat`);
    }
    if (p.startsAt) {
      lines.push(`À partir du ${formatDateTimeShort(p.startsAt)}`);
    }
    if (p.endsAt) {
      lines.push(`Jusqu’au ${formatDateTimeShort(p.endsAt)}`);
    }
    return lines;
  }

  state(p: Promotion): PromoState {
    const now = Date.now();
    if (!p.active) {
      return { label: 'Inactif', badge: 'badge-ink' };
    }
    if (p.endsAt && new Date(p.endsAt).getTime() <= now) {
      return { label: 'Expiré', badge: 'badge-ink' };
    }
    if (p.maxUses && p.usedCount >= p.maxUses) {
      return { label: 'Épuisé', badge: 'badge-danger' };
    }
    if (p.startsAt && new Date(p.startsAt).getTime() > now) {
      return { label: 'À venir', badge: 'badge-todo' };
    }
    return { label: 'En cours', badge: 'badge-go' };
  }

  valueError(): string | null {
    if (this.form.hasError('percentValue')) {
      return 'Pourcentage entier entre 1 et 100.';
    }
    if (this.form.hasError('fixedValue')) {
      return 'Montant positif attendu (exemple : 5,00).';
    }
    return null;
  }

  /* ---------- Édition ---------- */

  startCreate(): void {
    this.form.reset({ code: '', label: '', type: 'PERCENT', value: '', minOrder: '', maxUses: null, startsAt: '', endsAt: '', active: true });
    this.open('new');
  }

  startEdit(p: Promotion): void {
    this.form.reset({
      code: p.code,
      label: p.label,
      type: p.type,
      value: p.type === 'PERCENT' ? String(p.value) : centsToEurosInput(p.value),
      minOrder: centsToEurosInput(p.minOrderCents),
      maxUses: p.maxUses ?? null,
      startsAt: isoToParisLocalInput(p.startsAt),
      endsAt: isoToParisLocalInput(p.endsAt),
      active: p.active,
    });
    this.open(p);
  }

  private open(mode: Promotion | 'new'): void {
    this.error.set(null);
    this.notice.set(null);
    this.editing.set(mode);
    setTimeout(() => {
      const el = this.formEl()?.nativeElement;
      el?.scrollIntoView({ block: 'nearest' });
      el?.querySelector<HTMLInputElement>('input')?.focus();
    });
  }

  save(): void {
    const mode = this.editing();
    if (!mode) {
      return;
    }
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    const body: PromotionInput = {
      code: v.code.trim().toUpperCase(),
      label: v.label.trim(),
      type: v.type,
      value: v.type === 'PERCENT' ? Number(v.value.trim().replace(',', '.')) : (eurosToCents(v.value) ?? 0),
      minOrderCents: eurosToCents(v.minOrder) || null,
      startsAt: parisLocalInputToIso(v.startsAt),
      endsAt: parisLocalInputToIso(v.endsAt),
      maxUses: v.maxUses === null || (v.maxUses as unknown) === '' ? null : Number(v.maxUses),
      active: v.active,
    };
    this.saving.set(true);
    this.error.set(null);
    (mode === 'new' ? this.api.createPromotion(body) : this.api.updatePromotion(mode.id, body)).subscribe({
      next: () => {
        this.saving.set(false);
        this.editing.set(null);
        this.notice.set(mode === 'new' ? `Code « ${body.code} » créé.` : `Code « ${body.code} » enregistré.`);
        this.load();
      },
      error: (err: unknown) => {
        this.saving.set(false);
        this.error.set(adminError(err, 'Enregistrement impossible.'));
      },
    });
  }

  remove(): void {
    const promo = this.toDelete();
    if (!promo) {
      return;
    }
    this.deleting.set(true);
    this.error.set(null);
    this.api.deletePromotion(promo.id).subscribe({
      next: () => {
        this.deleting.set(false);
        this.toDelete.set(null);
        const current = this.editing();
        if (current && current !== 'new' && current.id === promo.id) {
          this.editing.set(null);
        }
        this.notice.set(`Code « ${promo.code} » supprimé.`);
        this.promotions.update((list) => list.filter((p) => p.id !== promo.id));
      },
      error: (err: unknown) => {
        this.deleting.set(false);
        this.toDelete.set(null);
        this.error.set(adminError(err, 'Suppression impossible.'));
      },
    });
  }
}
