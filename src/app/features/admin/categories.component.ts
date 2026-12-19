import { ChangeDetectionStrategy, Component, ElementRef, inject, signal, viewChild } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ArrowDown, ArrowUp, LucideAngularModule, Pencil, Plus, Trash2 } from 'lucide-angular';
import { forkJoin } from 'rxjs';

import { AdminCategory, AdminCategoryInput } from '../../core/models/esper.models';
import { AdminApiService } from '../../core/services/admin-api.service';
import { SLUG_PATTERN, adminError } from './admin-ui';
import { ConfirmDialogComponent } from './confirm-dialog.component';
import { TableSkeletonComponent } from './table-skeleton.component';
import { FieldErrorComponent } from './field-error.component';

@Component({
  selector: 'app-admin-categories',
  standalone: true,
  imports: [ReactiveFormsModule, LucideAngularModule, FieldErrorComponent, ConfirmDialogComponent, TableSkeletonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mb-5 flex flex-wrap items-center justify-between gap-3">
      <h1>Catégories</h1>
      @if (!editing()) {
        <button data-tour="categories-new" type="button" class="btn-primary btn-sm" (click)="startCreate()">
          <lucide-icon [img]="icPlus" [size]="16" aria-hidden="true" /> Nouvelle catégorie
        </button>
      }
    </div>
    <p data-tour="categories-intro" class="mb-4 text-sm text-ink-500">
      Les catégories sont communes aux trois univers et apparaissent dans le menu dans l’ordre ci-dessous, dès qu’elles contiennent un produit actif.
    </p>

    @if (notice()) {
      <p class="alert-success mb-4" role="status">{{ notice() }}</p>
    }
    @if (error()) {
      <p class="alert-error mb-4" role="alert">{{ error() }}</p>
    }

    @if (editing(); as mode) {
      <form data-tour="categories-form" #formEl class="card mb-5 grid gap-4 p-5 sm:grid-cols-2" [formGroup]="form" (ngSubmit)="save()" novalidate>
        <h2 class="sm:col-span-2">{{ mode === 'new' ? 'Nouvelle catégorie' : 'Modifier « ' + mode.name + ' »' }}</h2>
        <div data-tour="categories-name">
          <label class="label" for="cat-name">Nom</label>
          <input id="cat-name" class="input" formControlName="name" autocomplete="off" />
          <app-field-error [control]="form.controls.name" [messages]="{ required: 'Le nom est obligatoire.' }" />
        </div>
        <div data-tour="categories-slug">
          <label class="label" for="cat-slug">Slug <span class="normal-case tracking-normal text-ink-400">(facultatif)</span></label>
          <input id="cat-slug" class="input font-mono" formControlName="slug" placeholder="généré à partir du nom" autocomplete="off" />
          <app-field-error [control]="form.controls.slug" [messages]="{ pattern: 'Minuscules, chiffres et tirets uniquement (ex. vestes-manteaux).' }" />
          @if (mode !== 'new') {
            <p class="hint">Le modifier change l’adresse des pages de cette catégorie.</p>
          }
        </div>
        <label data-tour="categories-active" class="flex items-start gap-2.5 text-sm sm:col-span-2">
          <input type="checkbox" class="checkbox" formControlName="active" />
          <span>Active <span class="block text-xs text-ink-500">une catégorie inactive disparaît du menu et de la boutique</span></span>
        </label>
        <div data-tour="categories-save" class="flex flex-wrap gap-2 sm:col-span-2">
          <button type="submit" class="btn-primary btn-sm" [disabled]="saving()">{{ saving() ? 'Enregistrement…' : 'Enregistrer' }}</button>
          <button data-tour="categories-cancel" type="button" class="btn-ghost btn-sm" [disabled]="saving()" (click)="editing.set(null)">Annuler</button>
        </div>
      </form>
    }

    <div data-tour="categories-table" class="card overflow-x-auto" [class.opacity-60]="loading() && categories().length" [attr.aria-busy]="loading()">
      @if (loading()) {
        <p class="sr-only" role="status">Chargement…</p>
      }
      <table class="table-admin">
        <thead>
          <tr>
            <th class="w-24">Ordre</th>
            <th>Catégorie</th>
            <th class="hidden text-right sm:table-cell">Produits</th>
            <th class="hidden sm:table-cell">État</th>
            <th><span class="sr-only">Actions</span></th>
          </tr>
        </thead>
        @if (loading() && !categories().length) {
          <tbody adminTableSkeleton [cols]="['w-24', '', 'hidden text-right sm:table-cell', 'hidden sm:table-cell', 'text-right']" [rows]="6"></tbody>
        } @else {
        <tbody>
          @for (c of categories(); track c.id; let i = $index; let first = $first; let last = $last) {
            <tr>
              <td data-tour="categories-order" class="whitespace-nowrap">
                <button type="button" class="icon-btn !h-9 !w-9 disabled:opacity-30" [disabled]="first || reordering()" (click)="move(i, -1)" [attr.aria-label]="'Monter ' + c.name" title="Monter">
                  <lucide-icon [img]="icUp" [size]="16" aria-hidden="true" />
                </button>
                <button type="button" class="icon-btn !h-9 !w-9 disabled:opacity-30" [disabled]="last || reordering()" (click)="move(i, 1)" [attr.aria-label]="'Descendre ' + c.name" title="Descendre">
                  <lucide-icon [img]="icDown" [size]="16" aria-hidden="true" />
                </button>
              </td>
              <td>
                <span class="block font-medium">{{ c.name }}</span>
                <span class="block font-mono text-xs text-ink-500">{{ c.slug }}</span>
                <span class="block text-xs text-ink-500 sm:hidden">{{ c.productCount }} produit{{ c.productCount > 1 ? 's' : '' }}{{ c.active ? '' : ' · inactive' }}</span>
              </td>
              <td class="hidden text-right tabular-nums sm:table-cell">{{ c.productCount }}</td>
              <td class="hidden sm:table-cell"><span [class]="c.active ? 'badge-go' : 'badge-ink'">{{ c.active ? 'Active' : 'Inactive' }}</span></td>
              <td data-tour="categories-row-actions" class="whitespace-nowrap text-right">
                <button type="button" class="icon-btn !h-9 !w-9" (click)="startEdit(c)" [attr.aria-label]="'Modifier ' + c.name" title="Modifier">
                  <lucide-icon [img]="icEdit" [size]="16" aria-hidden="true" />
                </button>
                <button type="button" class="icon-btn !h-9 !w-9 hover:!text-danger-600 disabled:opacity-30 disabled:hover:!text-ink"
                  [disabled]="c.productCount > 0" (click)="toDelete.set(c)" [attr.aria-label]="'Supprimer ' + c.name"
                  [title]="c.productCount > 0 ? 'Contient des produits : suppression impossible' : 'Supprimer'">
                  <lucide-icon [img]="icTrash" [size]="16" aria-hidden="true" />
                </button>
              </td>
            </tr>
          } @empty {
            <tr>
              <td colspan="5" class="!py-10 text-center text-ink-500">
                @if (loadFailed()) {
                  Liste indisponible. <button type="button" class="ml-1 underline" (click)="load()">Réessayer</button>
                } @else {
                  Aucune catégorie. Créez-en une pour pouvoir ajouter des produits.
                }
              </td>
            </tr>
          }
        </tbody>
        }
      </table>
    </div>
    @if (categories().length) {
      <p class="hint">Une catégorie qui contient des produits ne peut pas être supprimée : désactivez-la ou déplacez d’abord ses produits.</p>
    }

    <app-confirm-dialog
      [open]="!!toDelete()"
      title="Supprimer cette catégorie ?"
      confirmLabel="Supprimer"
      [busy]="deleting()"
      (confirm)="remove()"
      (cancel)="toDelete.set(null)"
    >
      La catégorie « {{ toDelete()?.name }} » sera supprimée définitivement.
    </app-confirm-dialog>
  `,
})
export class AdminCategoriesComponent {
  private readonly api = inject(AdminApiService);
  private readonly formEl = viewChild<ElementRef<HTMLFormElement>>('formEl');

  readonly icPlus = Plus;
  readonly icEdit = Pencil;
  readonly icTrash = Trash2;
  readonly icUp = ArrowUp;
  readonly icDown = ArrowDown;

  readonly form = inject(FormBuilder).nonNullable.group({
    name: ['', [Validators.required, Validators.maxLength(120)]],
    slug: ['', [Validators.pattern(SLUG_PATTERN), Validators.maxLength(120)]],
    active: [true],
  });

  readonly categories = signal<AdminCategory[]>([]);
  readonly loading = signal(true);
  readonly loadFailed = signal(false);
  readonly error = signal<string | null>(null);
  readonly notice = signal<string | null>(null);
  /** `'new'`, la catégorie en cours de modification, ou `null` (formulaire fermé). */
  readonly editing = signal<AdminCategory | 'new' | null>(null);
  readonly saving = signal(false);
  readonly reordering = signal(false);
  readonly toDelete = signal<AdminCategory | null>(null);
  readonly deleting = signal(false);

  constructor() {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.loadFailed.set(false);
    this.error.set(null);
    this.api.categories().subscribe({
      next: (list) => {
        this.categories.set([...list].sort((a, b) => a.position - b.position));
        this.loading.set(false);
      },
      error: (err: unknown) => {
        this.loading.set(false);
        this.loadFailed.set(true);
        this.error.set(adminError(err, 'Chargement des catégories impossible.'));
      },
    });
  }

  startCreate(): void {
    this.form.reset({ name: '', slug: '', active: true });
    this.open('new');
  }

  startEdit(category: AdminCategory): void {
    this.form.reset({ name: category.name, slug: category.slug, active: category.active });
    this.open(category);
  }

  private open(mode: AdminCategory | 'new'): void {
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
    const body: AdminCategoryInput = {
      name: v.name.trim(),
      slug: v.slug.trim() || null,
      // Nouvelle catégorie : en fin de liste.
      position: mode === 'new' ? this.categories().reduce((max, c) => Math.max(max, c.position + 1), 0) : mode.position,
      active: v.active,
    };
    this.saving.set(true);
    this.error.set(null);
    (mode === 'new' ? this.api.createCategory(body) : this.api.updateCategory(mode.id, body)).subscribe({
      next: () => {
        this.saving.set(false);
        this.editing.set(null);
        this.notice.set(mode === 'new' ? `Catégorie « ${body.name} » créée.` : `Catégorie « ${body.name} » enregistrée.`);
        this.load();
      },
      error: (err: unknown) => {
        this.saving.set(false);
        this.error.set(adminError(err, 'Enregistrement impossible.'));
      },
    });
  }

  /** Échange deux catégories voisines, puis enregistre la position de celles qui ont changé de rang. */
  move(index: number, delta: -1 | 1): void {
    const before = this.categories();
    const target = index + delta;
    if (target < 0 || target >= before.length) {
      return;
    }
    const next = [...before];
    [next[index], next[target]] = [next[target], next[index]];
    const renumbered = next.map((c, position) => ({ ...c, position }));
    const changed = renumbered.filter((c) => before.find((b) => b.id === c.id)?.position !== c.position);
    this.categories.set(renumbered);
    this.reordering.set(true);
    this.error.set(null);
    this.notice.set(null);
    forkJoin(
      changed.map((c) => this.api.updateCategory(c.id, { name: c.name, slug: c.slug, position: c.position, active: c.active })),
    ).subscribe({
      next: () => this.reordering.set(false),
      error: (err: unknown) => {
        this.reordering.set(false);
        this.error.set(adminError(err, 'L’ordre n’a pas pu être enregistré.'));
        // Une partie des positions a pu être enregistrée : on relit l'état réel.
        this.load();
      },
    });
  }

  remove(): void {
    const category = this.toDelete();
    if (!category) {
      return;
    }
    this.deleting.set(true);
    this.error.set(null);
    this.api.deleteCategory(category.id).subscribe({
      next: () => {
        this.deleting.set(false);
        this.toDelete.set(null);
        if (this.editing() !== 'new' && (this.editing() as AdminCategory | null)?.id === category.id) {
          this.editing.set(null);
        }
        this.notice.set(`Catégorie « ${category.name} » supprimée.`);
        this.categories.update((list) => list.filter((c) => c.id !== category.id));
      },
      error: (err: unknown) => {
        this.deleting.set(false);
        this.toDelete.set(null);
        this.error.set(adminError(err, 'Suppression impossible.'));
      },
    });
  }
}
