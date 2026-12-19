import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ExternalLink, LucideAngularModule, Plus, Trash2 } from 'lucide-angular';
import { debounceTime, startWith } from 'rxjs';

import { ContentPage, ContentPageInput } from '../../core/models/esper.models';
import { AdminApiService } from '../../core/services/admin-api.service';
import { formatDateTimeShort } from '../../core/utils/format';
import { MarkdownComponent } from '../../shared/components/markdown.component';
import { SLUG_PATTERN, adminError, slugify } from './admin-ui';
import { ConfirmDialogComponent } from './confirm-dialog.component';
import { FieldErrorComponent } from './field-error.component';
import { HasUnsavedChanges } from './unsaved-changes.guard';
import { FormSkeletonComponent } from './form-skeleton.component';

/**
 * Pages de contenu : pages du site (Notre histoire, CGV, CGU, FAQ… à adresse fixe) et pages libres
 * (créées, renommées et supprimées ici, servies à `/pages/{slug}`). Titre + texte Markdown avec aperçu,
 * et affichage ou non dans le pied de page.
 */
@Component({
  selector: 'app-admin-pages',
  standalone: true,
  imports: [ReactiveFormsModule, LucideAngularModule, MarkdownComponent, FieldErrorComponent, ConfirmDialogComponent, FormSkeletonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mb-5 flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1>Contenus</h1>
        <p class="mt-1 text-sm text-ink-500">Pages légales et d’information du site, et vos pages libres.</p>
      </div>
      <button data-tour="pages-new" type="button" class="btn-primary btn-sm" [disabled]="loading() || !!loadError()" (click)="startCreate()">
        <lucide-icon [img]="icPlus" [size]="16" aria-hidden="true" /> Nouvelle page
      </button>
    </div>

    @if (loadError()) {
      <div class="alert-error mb-4 flex flex-wrap items-center justify-between gap-3" role="alert">
        <span>{{ loadError() }}</span>
        <button type="button" class="btn-secondary btn-sm" (click)="load()">Réessayer</button>
      </div>
    } @else if (loading()) {
      <div class="grid gap-5 lg:grid-cols-[220px_1fr]" aria-busy="true">
        <p class="sr-only" role="status">Chargement…</p>
        <div class="card flex gap-1 overflow-hidden p-2 lg:flex-col lg:self-start" aria-hidden="true">
          @for (i of [0, 1, 2, 3, 4, 5]; track i) {
            <div class="flex h-9 shrink-0 items-center px-3"><div class="skeleton h-4" [style.width.px]="70 + ((i * 3) % 4) * 22"></div></div>
          }
        </div>
        <div class="min-w-0 space-y-4" aria-hidden="true">
          <app-admin-form-skeleton [sections]="[2]" [columns]="1" />
          <div class="card p-5">
            <div class="skeleton mb-1.5 h-4 w-32"></div>
            <div class="skeleton h-72 w-full"></div>
          </div>
        </div>
      </div>
    } @else if (!pages().length && !creating()) {
      <p class="card px-4 py-10 text-center text-sm text-ink-500">Aucune page de contenu n’est disponible.</p>
    } @else {
      <div class="grid gap-5 lg:grid-cols-[220px_1fr]">
        <nav data-tour="pages-nav" aria-label="Pages de contenu" class="card flex gap-1 overflow-x-auto p-2 lg:flex-col lg:self-start lg:overflow-visible">
          @for (p of pages(); track p.slug) {
            <button type="button" class="shrink-0 px-3 py-2 text-left text-sm hover:bg-ink-100"
              [class]="current()?.slug === p.slug ? '!bg-esper !text-white' : 'text-ink-700'"
              [attr.aria-current]="current()?.slug === p.slug ? 'page' : null" (click)="select(p)">
              {{ p.title || p.slug }}
              @if (!p.system) {
                <span class="block text-[11px] opacity-70">page libre</span>
              }
            </button>
          }
          @if (creating()) {
            <span class="shrink-0 !bg-esper px-3 py-2 text-sm !text-white" aria-current="page">Nouvelle page</span>
          }
        </nav>

        @if (creating() || current()) {
          <form class="min-w-0 space-y-4" [formGroup]="form" (ngSubmit)="save()" novalidate>
            @if (notice()) {
              <p class="alert-success" role="status">{{ notice() }}</p>
            }
            @if (error()) {
              <p class="alert-error" role="alert">{{ error() }}</p>
            }
            <section class="card space-y-4 p-5">
              @if (current(); as page) {
                <div data-tour="pages-meta" class="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-500">
                  <span>
                    <span class="font-mono">{{ path(page) }}</span> · modifiée le {{ date(page.updatedAt) }}
                    @if (page.system) {
                      · page du site (adresse fixe, non supprimable)
                    }
                  </span>
                  <a [href]="path(page)" target="_blank" rel="noopener" class="inline-flex items-center gap-1">
                    <lucide-icon [img]="icExternal" [size]="13" aria-hidden="true" /> Voir la page
                  </a>
                </div>
              } @else {
                <h2>Nouvelle page</h2>
              }
              <div data-tour="pages-title">
                <label class="label" for="page-title">Titre</label>
                <input id="page-title" class="input" formControlName="title" autocomplete="off" (input)="onTitleInput()" />
                <app-field-error [control]="form.controls.title" [messages]="{ required: 'Le titre est obligatoire.' }" />
              </div>
              @if (!current()?.system) {
                <div data-tour="pages-slug">
                  <label class="label" for="page-slug">Adresse de la page</label>
                  <div class="flex items-center gap-2">
                    <span class="font-mono text-sm text-ink-500">/pages/</span>
                    <input id="page-slug" class="input font-mono" formControlName="slug" autocomplete="off" spellcheck="false" (input)="slugTouched = true" />
                  </div>
                  <app-field-error [control]="form.controls.slug" [messages]="{ required: 'L’adresse est obligatoire.', pattern: 'Lettres minuscules, chiffres et tirets uniquement (ex. guide-des-tailles).' }" />
                  @if (current() && form.controls.slug.dirty) {
                    <p class="hint">Changer l’adresse casse les liens déjà partagés vers cette page.</p>
                  }
                </div>
              }
              <label data-tour="pages-footer" class="flex items-start gap-2.5 text-sm">
                <input type="checkbox" class="checkbox" formControlName="showInFooter" />
                <span>Afficher dans le pied de page <span class="block text-xs text-ink-500">décochée, la page reste accessible par son adresse</span></span>
              </label>
            </section>

            <div data-tour="pages-tabs" class="flex gap-1 xl:hidden" role="tablist" aria-label="Affichage">
              <button type="button" role="tab" class="btn-sm" [class]="tab() === 'edit' ? 'btn-dark' : 'btn-secondary'" [attr.aria-selected]="tab() === 'edit'" (click)="tab.set('edit')">Texte</button>
              <button type="button" role="tab" class="btn-sm" [class]="tab() === 'preview' ? 'btn-dark' : 'btn-secondary'" [attr.aria-selected]="tab() === 'preview'" (click)="tab.set('preview')">Aperçu</button>
            </div>

            <div class="grid gap-4 xl:grid-cols-2">
              <section data-tour="pages-body" class="card p-5" [class.max-xl:hidden]="tab() !== 'edit'">
                <label class="label" for="page-body">Texte (Markdown)</label>
                <textarea id="page-body" class="input !min-h-[480px] font-mono !text-sm !leading-relaxed" formControlName="body" spellcheck="true"></textarea>
                <app-field-error [control]="form.controls.body" />
                <p class="hint">
                  <code>## Titre</code> · <code>### Sous-titre</code> · <code>**gras**</code> · <code>*italique*</code> · <code>- liste</code> ·
                  <code>[lien](https://…)</code> · ligne vide entre deux paragraphes.
                </p>
              </section>
              <section data-tour="pages-preview" class="card min-w-0 p-5" [class.max-xl:hidden]="tab() !== 'preview'" aria-label="Aperçu">
                <p class="label">Aperçu</p>
                @if (previewBody().trim()) {
                  <app-markdown [source]="previewBody()" />
                } @else {
                  <p class="py-10 text-center text-sm text-ink-500">La page est vide.</p>
                }
              </section>
            </div>

            <div data-tour="pages-save-bar" class="sticky bottom-0 z-10 -mx-4 flex flex-wrap items-center gap-3 border-t border-line bg-white px-4 py-3 sm:-mx-6 sm:px-6 lg:mx-0 lg:border">
              <button data-tour="pages-save" type="submit" class="btn-primary btn-sm" [disabled]="saving() || form.pristine">{{ saving() ? 'Enregistrement…' : creating() ? 'Créer la page' : 'Enregistrer la page' }}</button>
              @if (creating()) {
                <button data-tour="pages-cancel-create" type="button" class="btn-ghost btn-sm" [disabled]="saving()" (click)="cancelCreate()">Annuler</button>
              } @else if (form.dirty) {
                <button type="button" class="btn-ghost btn-sm" [disabled]="saving()" (click)="fill(current()!)">Annuler les modifications</button>
                <span class="text-xs text-ink-500">Modifications non enregistrées</span>
              }
              @if (current(); as page) {
                @if (!page.system) {
                  <button data-tour="pages-delete" type="button" class="btn-ghost btn-sm ml-auto !text-danger-600" [disabled]="saving()" (click)="pendingDelete.set(page)">
                    <lucide-icon [img]="icTrash" [size]="15" aria-hidden="true" /> Supprimer la page
                  </button>
                }
              }
            </div>
          </form>
        }
      </div>
    }

    <app-confirm-dialog
      [open]="!!pendingPage() || pendingCreate()"
      title="Abandonner les modifications ?"
      confirmLabel="Abandonner"
      (confirm)="confirmSwitch()"
      (cancel)="pendingPage.set(null); pendingCreate.set(false)"
    >
      {{ creating() ? 'La nouvelle page' : 'La page « ' + (current()?.title ?? '') + ' »' }} contient des modifications non enregistrées. Elles seront perdues si vous changez de page.
    </app-confirm-dialog>

    <app-confirm-dialog
      [open]="!!pendingDelete()"
      title="Supprimer cette page ?"
      confirmLabel="Supprimer"
      [busy]="deleting()"
      (confirm)="confirmDelete()"
      (cancel)="pendingDelete.set(null)"
    >
      La page « {{ pendingDelete()?.title }} » sera retirée du site et son adresse ne répondra plus. Cette action est définitive.
    </app-confirm-dialog>
  `,
})
export class AdminPagesComponent implements HasUnsavedChanges {
  private readonly api = inject(AdminApiService);

  readonly icExternal = ExternalLink;
  readonly icPlus = Plus;
  readonly icTrash = Trash2;
  readonly date = formatDateTimeShort;

  readonly form = inject(FormBuilder).nonNullable.group({
    title: ['', [Validators.required, Validators.maxLength(200)]],
    slug: ['', [Validators.maxLength(80), Validators.pattern(SLUG_PATTERN)]],
    showInFooter: [true],
    body: ['', Validators.maxLength(100000)],
  });

  /** Texte de l'aperçu, légèrement différé pour ne pas recalculer le rendu à chaque frappe. */
  readonly previewBody = toSignal(this.form.controls.body.valueChanges.pipe(startWith(''), debounceTime(200)), { initialValue: '' });

  readonly pages = signal<ContentPage[]>([]);
  /** Page en cours d'édition ; `null` pendant la création d'une page libre. */
  readonly current = signal<ContentPage | null>(null);
  readonly creating = signal(false);
  readonly pendingPage = signal<ContentPage | null>(null);
  readonly pendingCreate = signal(false);
  readonly pendingDelete = signal<ContentPage | null>(null);
  readonly deleting = signal(false);
  readonly tab = signal<'edit' | 'preview'>('edit');
  readonly loading = signal(true);
  readonly loadError = signal<string | null>(null);
  readonly saving = signal(false);
  readonly error = signal<string | null>(null);
  readonly notice = signal<string | null>(null);

  /** À la création, l'adresse suit le titre tant qu'elle n'a pas été saisie à la main. */
  slugTouched = false;

  constructor() {
    this.load();
  }

  hasUnsavedChanges(): boolean {
    return this.form.dirty;
  }

  /** Adresse publique : URL fixe pour une page du site, `/pages/{slug}` pour une page libre. */
  path(page: ContentPage): string {
    return isSystem(page) ? `/${page.slug}` : `/pages/${page.slug}`;
  }

  load(): void {
    this.loading.set(true);
    this.loadError.set(null);
    this.api.pages().subscribe({
      next: (pages) => {
        this.pages.set(sortPages(pages.map(normalize)));
        this.loading.set(false);
        if (this.pages().length) {
          this.fill(this.pages()[0]);
        }
      },
      error: (err: unknown) => {
        this.loading.set(false);
        this.loadError.set(adminError(err, 'Chargement des pages impossible.'));
      },
    });
  }

  select(page: ContentPage): void {
    if (!this.creating() && page.slug === this.current()?.slug) {
      return;
    }
    if (this.form.dirty) {
      this.pendingPage.set(page);
      return;
    }
    this.fill(page);
  }

  startCreate(): void {
    if (this.creating()) {
      return;
    }
    if (this.form.dirty) {
      this.pendingCreate.set(true);
      return;
    }
    this.openCreate();
  }

  confirmSwitch(): void {
    const page = this.pendingPage();
    const create = this.pendingCreate();
    this.pendingPage.set(null);
    this.pendingCreate.set(false);
    if (create) {
      this.openCreate();
    } else if (page) {
      this.fill(page);
    }
  }

  cancelCreate(): void {
    const first = this.pages()[0];
    if (first) {
      this.fill(first);
    } else {
      this.creating.set(false);
      this.form.reset();
    }
  }

  onTitleInput(): void {
    if (this.creating() && !this.slugTouched) {
      this.form.controls.slug.setValue(slugify(this.form.controls.title.value).slice(0, 80));
    }
  }

  private openCreate(): void {
    this.creating.set(true);
    this.current.set(null);
    this.slugTouched = false;
    this.form.controls.slug.setValidators([Validators.required, Validators.maxLength(80), Validators.pattern(SLUG_PATTERN)]);
    this.form.reset({ title: '', slug: '', showInFooter: true, body: '' });
    this.error.set(null);
    this.notice.set(null);
    this.tab.set('edit');
  }

  fill(page: ContentPage): void {
    this.creating.set(false);
    this.current.set(page);
    // L'adresse d'une page du site est fixe : pas de contrôle dessus.
    this.form.controls.slug.setValidators(
      isSystem(page) ? [] : [Validators.required, Validators.maxLength(80), Validators.pattern(SLUG_PATTERN)],
    );
    this.form.reset({ title: page.title ?? '', slug: page.slug, showInFooter: page.showInFooter !== false, body: page.body ?? '' });
    this.error.set(null);
    this.notice.set(null);
  }

  save(): void {
    const page = this.current();
    if (!page && !this.creating()) {
      return;
    }
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    const input: ContentPageInput = { title: v.title.trim(), body: v.body, showInFooter: v.showInFooter };
    if (!page || !isSystem(page)) {
      input.slug = v.slug.trim();
    }
    this.saving.set(true);
    this.error.set(null);
    this.notice.set(null);
    const request$ = page ? this.api.updatePage(page.slug, input) : this.api.createPage(input);
    request$.subscribe({
      next: (res) => {
        this.saving.set(false);
        const saved = normalize(
          res?.slug ? res : { ...(page ?? { system: false }), slug: input.slug ?? page!.slug, ...input, updatedAt: new Date().toISOString() },
        );
        this.pages.update((list) => sortPages([...list.filter((p) => p.slug !== page?.slug && p.slug !== saved.slug), saved]));
        this.fill(saved);
        this.notice.set(page ? 'Page enregistrée. Elle est en ligne.' : `Page créée. Elle est en ligne à l’adresse ${this.path(saved)}.`);
      },
      error: (err: unknown) => {
        this.saving.set(false);
        this.error.set(adminError(err, 'Enregistrement impossible.'));
      },
    });
  }

  confirmDelete(): void {
    const page = this.pendingDelete();
    if (!page || this.deleting()) {
      return;
    }
    this.deleting.set(true);
    this.api.deletePage(page.slug).subscribe({
      next: () => {
        this.deleting.set(false);
        this.pendingDelete.set(null);
        this.pages.update((list) => list.filter((p) => p.slug !== page.slug));
        const first = this.pages()[0];
        if (first) {
          this.fill(first);
        } else {
          this.current.set(null);
          this.form.reset();
        }
        this.notice.set(`Page « ${page.title} » supprimée.`);
      },
      error: (err: unknown) => {
        this.deleting.set(false);
        this.pendingDelete.set(null);
        this.error.set(adminError(err, 'Suppression impossible.'));
      },
    });
  }
}

/** Slugs des pages du site, pour un back qui ne renverrait pas encore `system`. */
const SYSTEM_SLUGS = ['notre-histoire', 'livraison-retours', 'faq', 'mentions-legales', 'cgv', 'cgu', 'confidentialite'];

function isSystem(page: ContentPage): boolean {
  return page.system ?? SYSTEM_SLUGS.includes(page.slug);
}

function normalize(page: ContentPage): ContentPage {
  return { ...page, system: isSystem(page), showInFooter: page.showInFooter !== false };
}

/** Pages du site d'abord (ordre du pied de page), puis pages libres par titre. */
function sortPages(pages: ContentPage[]): ContentPage[] {
  const rank = (p: ContentPage) => (p.system ? SYSTEM_SLUGS.indexOf(p.slug) : SYSTEM_SLUGS.length);
  return [...pages].sort((a, b) => rank(a) - rank(b) || (a.title ?? '').localeCompare(b.title ?? '', 'fr'));
}
