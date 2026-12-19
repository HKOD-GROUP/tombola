import { ChangeDetectionStrategy, Component, ElementRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors, ValidatorFn, Validators } from '@angular/forms';
import { LucideAngularModule, TriangleAlert } from 'lucide-angular';

import { AdminContest, AdminContestInput } from '../../core/models/esper.models';
import { AdminApiService } from '../../core/services/admin-api.service';
import { formatDateTimeShort, isoToParisLocalInput, parisLocalInputToIso, plural } from '../../core/utils/format';
import { MarkdownComponent } from '../../shared/components/markdown.component';
import { adminError, centsToEurosInput, eurosToCents, eurosValidator } from './admin-ui';
import { ConfirmDialogComponent } from './confirm-dialog.component';
import { FieldErrorComponent } from './field-error.component';
import { HasUnsavedChanges } from './unsaved-changes.guard';
import { FormSkeletonComponent } from './form-skeleton.component';

const INVALID_FORM = 'Le concours n’a pas été enregistré : corrigez les champs signalés en rouge.';

/** Montant de commande utilisé pour l'exemple du barème. */
const EXAMPLE_ORDER_CENTS = 8500;

/** Barème : montant en euros strictement positif. */
const positiveEurosValidator: ValidatorFn = (control: AbstractControl): ValidationErrors | null => {
  const cents = eurosToCents(control.value as string);
  return cents !== null && cents <= 0 ? { positive: true } : null;
};

/** La fin suit le début ; le tirage ne précède pas la fin. */
const datesValidator: ValidatorFn = (group: AbstractControl): ValidationErrors | null => {
  const start = group.get('startsAt')?.value as string;
  const end = group.get('endsAt')?.value as string;
  const draw = group.get('drawAt')?.value as string;
  const errors: ValidationErrors = {};
  if (start && end && end <= start) {
    errors['dates'] = true;
  }
  if (end && draw && draw < end) {
    errors['drawDate'] = true;
  }
  return Object.keys(errors).length ? errors : null;
};

@Component({
  selector: 'app-admin-contest-settings',
  standalone: true,
  imports: [ReactiveFormsModule, LucideAngularModule, FieldErrorComponent, ConfirmDialogComponent, MarkdownComponent, FormSkeletonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (loadError()) {
      <div class="alert-error flex flex-wrap items-center justify-between gap-3" role="alert">
        <span>{{ loadError() }}</span>
        <button type="button" class="btn-secondary btn-sm" (click)="load()">Réessayer</button>
      </div>
    } @else if (loading()) {
      <div aria-busy="true">
        <p class="sr-only" role="status">Chargement…</p>
        <div class="mb-5 grid grid-cols-3 gap-3" aria-hidden="true">
          @for (i of [0, 1, 2]; track i) {
            <div class="card p-4">
              <div class="py-0.5"><div class="skeleton h-3 w-24 max-w-full"></div></div>
              <div class="mt-1 py-1"><div class="skeleton h-5 w-12"></div></div>
            </div>
          }
        </div>
        <app-admin-form-skeleton [sections]="[1, 4, 3, 2, 4]" />
      </div>
    } @else {
      @if (contest(); as c) {
        <dl data-tour="contest-stats" class="mb-5 grid grid-cols-3 gap-3">
          <div class="card p-4">
            <dt class="text-xs text-ink-500">Participations actives</dt>
            <dd class="mt-1 text-xl font-medium tabular-nums">{{ count(c.activeEntries) }}</dd>
          </div>
          <div class="card p-4">
            <dt class="text-xs text-ink-500">Annulées</dt>
            <dd class="mt-1 text-xl font-medium tabular-nums">{{ count(c.cancelledEntries) }}</dd>
          </div>
          <div class="card p-4">
            <dt class="text-xs text-ink-500">Participants</dt>
            <dd class="mt-1 text-xl font-medium tabular-nums">{{ count(c.participants) }}</dd>
          </div>
        </dl>
        @if (c.closedAt) {
          <p class="alert-info mb-5" role="status">
            Concours clos le {{ date(c.closedAt) }} : plus aucune participation n’est attribuée (réouverture depuis l’onglet Tirage).
          </p>
        }
      }

      <form [formGroup]="form" (ngSubmit)="save()" class="space-y-5" novalidate>
        <section data-tour="contest-activation" class="card p-5" [class.!border-flame-500]="form.controls.enabled.value">
          <h2 class="mb-3">Activation</h2>
          <div data-tour="contest-warning" class="mb-4 flex gap-3 border border-flame-100 bg-flame-50 px-4 py-3 text-sm text-flame-700" role="note">
            <span class="mt-0.5 shrink-0"><lucide-icon [img]="icWarn" [size]="18" aria-hidden="true" /></span>
            <p>
              <strong class="font-medium">Ne pas activer avant validation juridique du règlement et des lots.</strong>
              Tant que le concours est désactivé, rien n’est visible sur la boutique (ni lots, ni règlement, ni barème) et aucune commande ne donne de participation.
            </p>
          </div>
          <label data-tour="contest-enable" class="flex items-start gap-2.5 text-sm">
            <input type="checkbox" class="checkbox" [checked]="form.controls.enabled.value" (click)="toggleEnabled($event)" />
            <span>Activer le jeu-concours
              <span class="block text-xs text-ink-500">{{ form.controls.enabled.value ? 'Activé — effectif après enregistrement.' : 'Désactivé (réglage par défaut).' }}</span>
            </span>
          </label>
        </section>

        <section data-tour="contest-presentation" class="card grid gap-4 p-5 sm:grid-cols-2">
          <h2 class="sm:col-span-2">Présentation</h2>
          <div data-tour="contest-title" class="sm:col-span-2">
            <label class="label" for="contest-title">Titre</label>
            <input id="contest-title" class="input" formControlName="title" autocomplete="off" placeholder="Jeu concours de lancement ESPER" />
            <app-field-error [control]="form.controls.title" [messages]="{ required: 'Le titre est obligatoire.' }" />
          </div>
          <div data-tour="contest-teaser" class="sm:col-span-2">
            <label class="label" for="contest-teaser">Accroche</label>
            <textarea id="contest-teaser" class="input" formControlName="teaser" placeholder="Tentez de gagner l’un de nos lots."></textarea>
            <app-field-error [control]="form.controls.teaser" />
            <p class="hint">Reprise sur l’accueil et dans les rappels du panier.</p>
          </div>

          @for (field of markdownFields; track field.name) {
            <div [attr.data-tour]="'contest-' + field.name" class="min-w-0 sm:col-span-2">
              <div class="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                <label class="label !mb-0" [for]="'contest-' + field.name">{{ field.label }} (Markdown)</label>
                <div class="flex gap-1" role="tablist" [attr.aria-label]="'Affichage : ' + field.label">
                  <button type="button" role="tab" class="btn-sm" [class]="preview()[field.name] ? 'btn-secondary' : 'btn-dark'" [attr.aria-selected]="!preview()[field.name]" (click)="setPreview(field.name, false)">Texte</button>
                  <button type="button" role="tab" class="btn-sm" [class]="preview()[field.name] ? 'btn-dark' : 'btn-secondary'" [attr.aria-selected]="!!preview()[field.name]" (click)="setPreview(field.name, true)">Aperçu</button>
                </div>
              </div>
              <textarea [id]="'contest-' + field.name" class="input font-mono !text-sm !leading-relaxed" [class.hidden]="preview()[field.name]"
                [style.min-height.px]="field.height" [formControlName]="field.name" spellcheck="true"></textarea>
              @if (preview()[field.name]) {
                <div class="overflow-x-auto border border-line p-4" [style.min-height.px]="field.height">
                  @if (form.controls[field.name].value.trim()) {
                    <app-markdown [source]="form.controls[field.name].value" />
                  } @else {
                    <p class="text-sm text-ink-500">Rien à afficher pour le moment.</p>
                  }
                </div>
              }
              <app-field-error [control]="form.controls[field.name]" />
              <p class="hint">{{ field.hint }} <code>## Titre</code> · <code>**gras**</code> · <code>*italique*</code> · <code>- liste</code></p>
            </div>
          }
        </section>

        <section data-tour="contest-calendar" class="card grid gap-4 p-5 sm:grid-cols-3">
          <h2 class="sm:col-span-3">Calendrier</h2>
          <div>
            <label class="label" for="contest-start">Début (heure de Paris)</label>
            <input id="contest-start" type="datetime-local" class="input" formControlName="startsAt" />
          </div>
          <div>
            <label class="label" for="contest-end">Fin (heure de Paris)</label>
            <input id="contest-end" type="datetime-local" class="input" formControlName="endsAt" [class.!border-danger-600]="form.hasError('dates')" />
            @if (form.hasError('dates')) {
              <p class="field-error" role="alert">La fin doit être postérieure au début.</p>
            }
          </div>
          <div>
            <label class="label" for="contest-draw">Tirage (heure de Paris)</label>
            <input id="contest-draw" type="datetime-local" class="input" formControlName="drawAt" [class.!border-danger-600]="form.hasError('drawDate')" />
            @if (form.hasError('drawDate')) {
              <p class="field-error" role="alert">Le tirage ne peut pas précéder la fin du concours.</p>
            }
          </div>
          <p class="hint !mt-0 sm:col-span-3">Seules les commandes payées entre le début et la fin donnent des participations.</p>
        </section>

        <section data-tour="contest-scale" class="card grid gap-4 p-5 sm:grid-cols-2">
          <h2 class="sm:col-span-2">Barème</h2>
          <div>
            <label class="label" for="contest-entry">Une participation par tranche de (€)</label>
            <input id="contest-entry" class="input" inputmode="decimal" formControlName="entryEuros" placeholder="20,00" autocomplete="off" />
            <app-field-error [control]="form.controls.entryEuros" [messages]="{ required: 'Indiquez le montant d’une tranche.', positive: 'Le montant doit être supérieur à 0.' }" />
            <p class="hint">Calculé sur le sous-total après remises, livraison exclue.</p>
          </div>
          <div class="self-start border border-line bg-mist px-4 py-3 text-sm" aria-live="polite">
            <p class="text-xs text-ink-500">Exemple</p>
            <p class="mt-1">{{ example() }}</p>
          </div>
        </section>

        <section data-tour="contest-organizer" class="card grid gap-4 p-5 sm:grid-cols-2">
          <h2 class="sm:col-span-2">Organisation et résultats</h2>
          <div>
            <label class="label" for="contest-organizer">Organisateur</label>
            <input id="contest-organizer" class="input" formControlName="organizerName" autocomplete="off" />
            <app-field-error [control]="form.controls.organizerName" />
          </div>
          <div>
            <label class="label" for="contest-bailiff">Commissaire de justice</label>
            <input id="contest-bailiff" class="input" formControlName="bailiffName" autocomplete="off" />
            <app-field-error [control]="form.controls.bailiffName" />
            <p class="hint">Dépositaire du règlement, il procède au tirage.</p>
          </div>
          <label data-tour="contest-publish" class="flex items-start gap-2.5 text-sm sm:col-span-2">
            <input type="checkbox" class="checkbox" formControlName="publishWinners" />
            <span>Publier les numéros gagnants
              <span class="block text-xs text-ink-500">Affiche sur la page du concours le numéro gagnant saisi pour chaque lot (onglet Lots).</span>
            </span>
          </label>
        </section>

        <div class="sticky bottom-0 z-10 -mx-4 border-t border-line bg-white px-4 py-3 sm:-mx-6 sm:px-6 lg:mx-0 lg:border">
          @if (error()) {
            <p class="alert-error mb-3" role="alert">{{ error() }}</p>
          }
          @if (notice()) {
            <p class="alert-success mb-3" role="status">{{ notice() }}</p>
          }
          <div class="flex flex-wrap items-center gap-3">
            <button data-tour="contest-save" type="submit" class="btn-primary btn-sm" [disabled]="saving()">{{ saving() ? 'Enregistrement…' : 'Enregistrer le concours' }}</button>
            @if (form.dirty) {
              <span class="text-xs text-ink-500">Modifications non enregistrées</span>
            }
          </div>
        </div>
      </form>
    }

    <app-confirm-dialog
      [open]="confirmEnable()"
      title="Activer le jeu-concours ?"
      confirmLabel="Activer quand même"
      (confirm)="enable()"
      (cancel)="confirmEnable.set(false)"
    >
      Dès l’enregistrement, le concours, ses lots et son règlement deviendront visibles sur la boutique, et les commandes payées donneront des participations.
      <strong class="font-medium">Ne l’activez pas avant la validation juridique du règlement et des lots.</strong>
    </app-confirm-dialog>
  `,
})
export class AdminContestSettingsComponent implements HasUnsavedChanges {
  private readonly api = inject(AdminApiService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly icWarn = TriangleAlert;
  readonly date = formatDateTimeShort;
  readonly markdownFields = [
    { name: 'description', label: 'Description', height: 180, hint: 'Présentation du concours sur sa page.' },
    { name: 'rulesBody', label: 'Règlement', height: 360, hint: 'Texte intégral du règlement, validé juridiquement.' },
  ] as const;

  readonly form = inject(FormBuilder).nonNullable.group(
    {
      enabled: [false],
      title: ['', [Validators.required, Validators.maxLength(200)]],
      teaser: ['', Validators.maxLength(600)],
      description: ['', Validators.maxLength(20000)],
      rulesBody: ['', Validators.maxLength(100000)],
      startsAt: [''],
      endsAt: [''],
      drawAt: [''],
      entryEuros: ['', [Validators.required, eurosValidator, positiveEurosValidator]],
      organizerName: ['', Validators.maxLength(200)],
      bailiffName: ['', Validators.maxLength(200)],
      publishWinners: [false],
    },
    { validators: datesValidator },
  );

  readonly contest = signal<AdminContest | null>(null);
  readonly loading = signal(true);
  readonly loadError = signal<string | null>(null);
  readonly saving = signal(false);
  readonly error = signal<string | null>(null);
  readonly notice = signal<string | null>(null);
  readonly confirmEnable = signal(false);
  readonly preview = signal<{ description?: boolean; rulesBody?: boolean }>({});

  constructor() {
    this.load();
    this.form.statusChanges.pipe(takeUntilDestroyed()).subscribe((status) => {
      if (status === 'VALID' && this.error() === INVALID_FORM) {
        this.error.set(null);
      }
    });
  }

  hasUnsavedChanges(): boolean {
    return this.form.dirty;
  }

  load(): void {
    this.loading.set(true);
    this.loadError.set(null);
    this.api.contest().subscribe({
      next: (c) => {
        this.fill(c);
        this.loading.set(false);
      },
      error: (err: unknown) => {
        this.loading.set(false);
        this.loadError.set(adminError(err, 'Réglages du concours indisponibles.'));
      },
    });
  }

  private fill(c: AdminContest): void {
    this.contest.set(c);
    this.form.reset({
      enabled: !!c.enabled,
      title: c.title ?? '',
      teaser: c.teaser ?? '',
      description: c.description ?? '',
      rulesBody: c.rulesBody ?? '',
      startsAt: isoToParisLocalInput(c.startsAt),
      endsAt: isoToParisLocalInput(c.endsAt),
      drawAt: isoToParisLocalInput(c.drawAt),
      entryEuros: centsToEurosInput(c.centsPerEntry || null),
      organizerName: c.organizerName ?? '',
      bailiffName: c.bailiffName ?? '',
      publishWinners: !!c.publishWinners,
    });
  }

  count(n: number | null | undefined): string {
    return (n ?? 0).toLocaleString('fr-FR');
  }

  setPreview(name: 'description' | 'rulesBody', on: boolean): void {
    this.preview.update((p) => ({ ...p, [name]: on }));
  }

  /** « Une commande de 85 € donne N participations », d'après le barème saisi. */
  example(): string {
    const cents = eurosToCents(this.form.controls.entryEuros.value);
    if (!cents || cents <= 0) {
      return 'Saisissez un barème pour voir un exemple.';
    }
    const n = Math.floor(EXAMPLE_ORDER_CENTS / cents);
    const order = `Une commande de ${EXAMPLE_ORDER_CENTS / 100} € (hors livraison)`;
    return n > 0 ? `${order} donne ${n} ${plural(n, 'participation')}.` : `${order} ne donne aucune participation.`;
  }

  /** L'activation passe par une confirmation ; la désactivation est immédiate. */
  toggleEnabled(event: Event): void {
    const control = this.form.controls.enabled;
    if (control.value) {
      control.setValue(false);
      control.markAsDirty();
      return;
    }
    // La case ne se coche qu'après confirmation.
    event.preventDefault();
    this.confirmEnable.set(true);
  }

  enable(): void {
    this.confirmEnable.set(false);
    this.form.controls.enabled.setValue(true);
    this.form.controls.enabled.markAsDirty();
  }

  save(): void {
    this.error.set(null);
    this.notice.set(null);
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.error.set(INVALID_FORM);
      queueMicrotask(() => {
        const el = this.host.nativeElement.querySelector<HTMLElement>('input.ng-invalid, textarea.ng-invalid, input.\\!border-danger-600');
        el?.focus();
        el?.scrollIntoView({ block: 'center' });
      });
      return;
    }
    const v = this.form.getRawValue();
    const text = (value: string) => value.trim() || null;
    const body: AdminContestInput = {
      enabled: v.enabled,
      title: v.title.trim(),
      teaser: text(v.teaser),
      description: text(v.description),
      rulesBody: text(v.rulesBody),
      startsAt: parisLocalInputToIso(v.startsAt),
      endsAt: parisLocalInputToIso(v.endsAt),
      drawAt: parisLocalInputToIso(v.drawAt),
      centsPerEntry: eurosToCents(v.entryEuros) ?? 0,
      organizerName: text(v.organizerName),
      bailiffName: text(v.bailiffName),
      publishWinners: v.publishWinners,
    };
    this.saving.set(true);
    this.api.updateContest(body).subscribe({
      next: (saved) => {
        this.saving.set(false);
        const previous = this.contest();
        // Réponse sans corps exploitable : on garde les compteurs déjà connus.
        this.fill(saved?.centsPerEntry ? saved : { activeEntries: 0, cancelledEntries: 0, participants: 0, ...previous, ...body });
        this.notice.set(body.enabled ? 'Concours enregistré. Il est activé.' : 'Concours enregistré. Il reste désactivé.');
      },
      error: (err: unknown) => {
        this.saving.set(false);
        this.error.set(adminError(err, 'Enregistrement impossible.'));
      },
    });
  }
}
