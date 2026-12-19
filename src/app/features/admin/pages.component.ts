import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ExternalLink, LucideAngularModule } from 'lucide-angular';
import { debounceTime, startWith } from 'rxjs';

import { ContentPage } from '../../core/models/esper.models';
import { AdminApiService } from '../../core/services/admin-api.service';
import { formatDateTimeShort } from '../../core/utils/format';
import { MarkdownComponent } from '../../shared/components/markdown.component';
import { adminError } from './admin-ui';
import { ConfirmDialogComponent } from './confirm-dialog.component';
import { FieldErrorComponent } from './field-error.component';
import { HasUnsavedChanges } from './unsaved-changes.guard';

/** Pages de contenu (Notre histoire, CGV, FAQ…) : titre + texte Markdown, avec aperçu. */
@Component({
  selector: 'app-admin-pages',
  standalone: true,
  imports: [ReactiveFormsModule, LucideAngularModule, MarkdownComponent, FieldErrorComponent, ConfirmDialogComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1 class="mb-5">Contenus</h1>

    @if (loadError()) {
      <div class="alert-error mb-4 flex flex-wrap items-center justify-between gap-3" role="alert">
        <span>{{ loadError() }}</span>
        <button type="button" class="btn-secondary btn-sm" (click)="load()">Réessayer</button>
      </div>
    } @else if (loading()) {
      <div class="card h-64 animate-pulse !bg-ink-200" aria-hidden="true"></div>
      <p class="sr-only" role="status">Chargement des pages…</p>
    } @else if (!pages().length) {
      <p class="card px-4 py-10 text-center text-sm text-ink-500">Aucune page de contenu n’est disponible.</p>
    } @else {
      <div class="grid gap-5 lg:grid-cols-[220px_1fr]">
        <nav aria-label="Pages de contenu" class="card flex gap-1 overflow-x-auto p-2 lg:flex-col lg:self-start lg:overflow-visible">
          @for (p of pages(); track p.slug) {
            <button type="button" class="shrink-0 px-3 py-2 text-left text-sm hover:bg-ink-100"
              [class]="current()?.slug === p.slug ? '!bg-esper !text-white' : 'text-ink-700'"
              [attr.aria-current]="current()?.slug === p.slug ? 'page' : null" (click)="select(p)">
              {{ p.title || p.slug }}
            </button>
          }
        </nav>

        @if (current(); as page) {
          <form class="min-w-0 space-y-4" [formGroup]="form" (ngSubmit)="save()" novalidate>
            @if (notice()) {
              <p class="alert-success" role="status">{{ notice() }}</p>
            }
            @if (error()) {
              <p class="alert-error" role="alert">{{ error() }}</p>
            }
            <section class="card p-5">
              <div class="mb-4 flex flex-wrap items-center justify-between gap-2 text-xs text-ink-500">
                <span>
                  <span class="font-mono">/{{ page.slug }}</span> · modifiée le {{ date(page.updatedAt) }}
                </span>
                <a [href]="'/' + page.slug" target="_blank" rel="noopener" class="inline-flex items-center gap-1">
                  <lucide-icon [img]="icExternal" [size]="13" aria-hidden="true" /> Voir la page
                </a>
              </div>
              <label class="label" for="page-title">Titre</label>
              <input id="page-title" class="input" formControlName="title" autocomplete="off" />
              <app-field-error [control]="form.controls.title" [messages]="{ required: 'Le titre est obligatoire.' }" />
            </section>

            <div class="flex gap-1 xl:hidden" role="tablist" aria-label="Affichage">
              <button type="button" role="tab" class="btn-sm" [class]="tab() === 'edit' ? 'btn-dark' : 'btn-secondary'" [attr.aria-selected]="tab() === 'edit'" (click)="tab.set('edit')">Texte</button>
              <button type="button" role="tab" class="btn-sm" [class]="tab() === 'preview' ? 'btn-dark' : 'btn-secondary'" [attr.aria-selected]="tab() === 'preview'" (click)="tab.set('preview')">Aperçu</button>
            </div>

            <div class="grid gap-4 xl:grid-cols-2">
              <section class="card p-5" [class.max-xl:hidden]="tab() !== 'edit'">
                <label class="label" for="page-body">Texte (Markdown)</label>
                <textarea id="page-body" class="input !min-h-[480px] font-mono !text-sm !leading-relaxed" formControlName="body" spellcheck="true"></textarea>
                <app-field-error [control]="form.controls.body" />
                <p class="hint">
                  <code>## Titre</code> · <code>### Sous-titre</code> · <code>**gras**</code> · <code>*italique*</code> · <code>- liste</code> ·
                  <code>[lien](https://…)</code> · ligne vide entre deux paragraphes.
                </p>
              </section>
              <section class="card min-w-0 p-5" [class.max-xl:hidden]="tab() !== 'preview'" aria-label="Aperçu">
                <p class="label">Aperçu</p>
                @if (previewBody().trim()) {
                  <app-markdown [source]="previewBody()" />
                } @else {
                  <p class="py-10 text-center text-sm text-ink-500">La page est vide.</p>
                }
              </section>
            </div>

            <div class="sticky bottom-0 z-10 -mx-4 flex flex-wrap items-center gap-3 border-t border-line bg-white px-4 py-3 sm:-mx-6 sm:px-6 lg:mx-0 lg:border">
              <button type="submit" class="btn-primary btn-sm" [disabled]="saving() || form.pristine">{{ saving() ? 'Enregistrement…' : 'Enregistrer la page' }}</button>
              @if (form.dirty) {
                <button type="button" class="btn-ghost btn-sm" [disabled]="saving()" (click)="fill(page)">Annuler les modifications</button>
                <span class="text-xs text-ink-500">Modifications non enregistrées</span>
              }
            </div>
          </form>
        }
      </div>
    }

    <app-confirm-dialog
      [open]="!!pendingPage()"
      title="Abandonner les modifications ?"
      confirmLabel="Abandonner"
      (confirm)="confirmSwitch()"
      (cancel)="pendingPage.set(null)"
    >
      La page « {{ current()?.title }} » contient des modifications non enregistrées. Elles seront perdues si vous changez de page.
    </app-confirm-dialog>
  `,
})
export class AdminPagesComponent implements HasUnsavedChanges {
  private readonly api = inject(AdminApiService);

  readonly icExternal = ExternalLink;
  readonly date = formatDateTimeShort;

  readonly form = inject(FormBuilder).nonNullable.group({
    title: ['', [Validators.required, Validators.maxLength(200)]],
    body: ['', Validators.maxLength(100000)],
  });

  /** Texte de l'aperçu, légèrement différé pour ne pas recalculer le rendu à chaque frappe. */
  readonly previewBody = toSignal(this.form.controls.body.valueChanges.pipe(startWith(''), debounceTime(200)), { initialValue: '' });

  readonly pages = signal<ContentPage[]>([]);
  readonly current = signal<ContentPage | null>(null);
  readonly pendingPage = signal<ContentPage | null>(null);
  readonly tab = signal<'edit' | 'preview'>('edit');
  readonly loading = signal(true);
  readonly loadError = signal<string | null>(null);
  readonly saving = signal(false);
  readonly error = signal<string | null>(null);
  readonly notice = signal<string | null>(null);

  constructor() {
    this.load();
  }

  hasUnsavedChanges(): boolean {
    return this.form.dirty;
  }

  load(): void {
    this.loading.set(true);
    this.loadError.set(null);
    this.api.pages().subscribe({
      next: (pages) => {
        this.pages.set(pages);
        this.loading.set(false);
        if (pages.length) {
          this.fill(pages[0]);
        }
      },
      error: (err: unknown) => {
        this.loading.set(false);
        this.loadError.set(adminError(err, 'Chargement des pages impossible.'));
      },
    });
  }

  select(page: ContentPage): void {
    if (page.slug === this.current()?.slug) {
      return;
    }
    if (this.form.dirty) {
      this.pendingPage.set(page);
      return;
    }
    this.fill(page);
  }

  confirmSwitch(): void {
    const page = this.pendingPage();
    this.pendingPage.set(null);
    if (page) {
      this.fill(page);
    }
  }

  fill(page: ContentPage): void {
    this.current.set(page);
    this.form.reset({ title: page.title ?? '', body: page.body ?? '' });
    this.error.set(null);
    this.notice.set(null);
  }

  save(): void {
    const page = this.current();
    if (!page) {
      return;
    }
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    this.saving.set(true);
    this.error.set(null);
    this.notice.set(null);
    this.api.updatePage(page.slug, { title: v.title.trim(), body: v.body }).subscribe({
      next: (res) => {
        this.saving.set(false);
        const saved: ContentPage = res?.slug ? res : { ...page, title: v.title.trim(), body: v.body, updatedAt: new Date().toISOString() };
        this.pages.update((list) => list.map((p) => (p.slug === saved.slug ? saved : p)));
        this.fill(saved);
        this.notice.set('Page enregistrée. Elle est en ligne.');
      },
      error: (err: unknown) => {
        this.saving.set(false);
        this.error.set(adminError(err, 'Enregistrement impossible.'));
      },
    });
  }
}
