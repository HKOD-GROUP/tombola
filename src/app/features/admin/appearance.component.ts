import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideAngularModule, RotateCcw } from 'lucide-angular';

import { AdminSiteText } from '../../core/models/esper.models';
import { AdminApiService } from '../../core/services/admin-api.service';
import { isSafeLink } from '../../core/services/site-content.service';
import { MarkdownComponent } from '../../shared/components/markdown.component';
import { adminError } from './admin-ui';
import { ImageFieldComponent } from './image-field.component';
import { HasUnsavedChanges } from './unsaved-changes.guard';
import { FormSkeletonComponent } from './form-skeleton.component';

/** Rappels affichés en tête d'un groupe : ce qui se règle sur un autre écran. */
const GROUP_NOTES: Record<string, { text: string; link: string; linkLabel: string }> = {
  Accueil: {
    text: 'Le titre, le sous-titre et le visuel du bloc de campagne, ainsi que les visuels des trois univers, se modifient dans',
    link: '/admin/reglages',
    linkLabel: 'Réglages',
  },
  'Notre histoire': {
    text: 'Le titre et le texte de la page se modifient dans',
    link: '/admin/contenus',
    linkLabel: 'Contenus',
  },
  'Pied de page': {
    text: 'Les pages affichées dans le pied de page (CGV, CGU, pages libres…) se choisissent dans',
    link: '/admin/contenus',
    linkLabel: 'Contenus',
  },
  Contact: {
    text: 'L’e-mail, le téléphone et l’adresse postale se modifient dans',
    link: '/admin/reglages',
    linkLabel: 'Réglages',
  },
  'Fiche produit et achat': {
    text: 'Les frais de port, le seuil de livraison offerte et le seuil de stock bas se modifient dans',
    link: '/admin/reglages',
    linkLabel: 'Réglages',
  },
};

/**
 * « Apparence et textes » : tous les textes, visuels et options d'affichage du
 * site public, générés à partir du registre du back (`GET /site-texts`) et
 * rangés par groupes. Un champ par type (texte, texte long, Markdown avec
 * aperçu, image, lien, case à cocher), retour à la valeur par défaut champ par
 * champ, enregistrement des seuls champs modifiés.
 */
@Component({
  selector: 'app-admin-appearance',
  standalone: true,
  imports: [RouterLink, LucideAngularModule, MarkdownComponent, ImageFieldComponent, FormSkeletonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1 class="mb-1">Apparence et textes</h1>
    <p data-tour="appearance-intro" class="mb-5 text-sm text-ink-500">
      Tout ce que vos clients lisent sur le site. Rien ne change en ligne tant que vous n’avez pas enregistré.
    </p>

    @if (loadError()) {
      <div class="alert-error flex flex-wrap items-center justify-between gap-3" role="alert">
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
        <app-admin-form-skeleton class="min-w-0" [sections]="[5]" [columns]="1" />
      </div>
    } @else {
      <div class="grid gap-5 lg:grid-cols-[220px_1fr]">
        <nav data-tour="appearance-nav" aria-label="Rubriques" class="card flex gap-1 overflow-x-auto p-2 lg:flex-col lg:self-start lg:overflow-visible">
          @for (g of groups(); track g) {
            <button [attr.data-tour]="'appearance-group:' + g" type="button" class="flex shrink-0 items-center justify-between gap-2 px-3 py-2 text-left text-sm hover:bg-ink-100"
              [class]="group() === g ? '!bg-esper !text-white' : 'text-ink-700'"
              [attr.aria-current]="group() === g ? 'true' : null" (click)="group.set(g)">
              <span>{{ g }}</span>
              @if (dirtyCount(g); as count) {
                <span class="badge" [class]="group() === g ? '!bg-white !text-esper' : 'badge-todo'" [attr.aria-label]="count + ' modification(s) non enregistrée(s)'">{{ count }}</span>
              }
            </button>
          }
        </nav>

        <form class="min-w-0 space-y-4" (submit)="$event.preventDefault(); save()" novalidate>
          @if (notice()) {
            <p class="alert-success" role="status">{{ notice() }}</p>
          }
          @if (error()) {
            <p class="alert-error" role="alert">{{ error() }}</p>
          }

          <section data-tour="appearance-section" class="card space-y-6 p-5" [attr.aria-label]="group()">
            <div data-tour="appearance-note">
              <h2>{{ group() }}</h2>
              @if (note(); as n) {
                <p class="mt-1 text-xs text-ink-500">{{ n.text }} <a [routerLink]="n.link">{{ n.linkLabel }}</a>.</p>
              }
            </div>

            @for (f of fields(); track f.key) {
              <div [attr.data-tour]="'text:' + f.key" class="border-t border-line pt-5">
                @switch (f.type) {
                  @case ('BOOLEAN') {
                    <label class="flex items-start gap-2.5 text-sm">
                      <input type="checkbox" class="checkbox" [checked]="value(f) === 'true'" (change)="set(f, $any($event.target).checked ? 'true' : 'false')" />
                      <span>{{ f.label }}</span>
                    </label>
                  }
                  @case ('IMAGE') {
                    <app-image-field [label]="f.label" [url]="value(f) || null" (urlChange)="set(f, $event ?? '')" />
                  }
                  @case ('MARKDOWN') {
                    <label class="label" [for]="id(f)">{{ f.label }} (Markdown)</label>
                    <div class="grid gap-4 xl:grid-cols-2">
                      <textarea [id]="id(f)" class="input !min-h-[260px] font-mono !text-sm !leading-relaxed" [value]="value(f)" [attr.maxlength]="f.maxLength"
                        [attr.aria-describedby]="id(f) + '-aide'" (input)="set(f, $any($event.target).value)"></textarea>
                      <div class="min-w-0 border border-line p-4" aria-label="Aperçu">
                        <p class="label">Aperçu</p>
                        @if (value(f).trim()) {
                          <app-markdown [source]="value(f)" />
                        } @else {
                          <p class="py-6 text-center text-sm text-ink-500">Aucun texte.</p>
                        }
                      </div>
                    </div>
                  }
                  @case ('LONG_TEXT') {
                    <label class="label" [for]="id(f)">{{ f.label }}</label>
                    <textarea [id]="id(f)" class="input !min-h-[120px]" [value]="value(f)" [attr.maxlength]="f.maxLength"
                      [attr.aria-describedby]="id(f) + '-aide'" (input)="set(f, $any($event.target).value)"></textarea>
                  }
                  @default {
                    <label class="label" [for]="id(f)">{{ f.label }}</label>
                    <input [id]="id(f)" class="input" autocomplete="off" [value]="value(f)" [attr.maxlength]="f.maxLength"
                      [attr.inputmode]="f.type === 'LINK' ? 'url' : null" [attr.placeholder]="f.type === 'LINK' ? 'https://… ou /collection' : null"
                      [attr.aria-invalid]="invalid(f)" [attr.aria-describedby]="id(f) + '-aide'" (input)="set(f, $any($event.target).value)" />
                  }
                }
                @if (invalid(f)) {
                  <p class="field-error" role="alert">Lien attendu : une adresse complète (https://…) ou un chemin du site commençant par « / ».</p>
                }
                <div class="mt-1.5 flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
                  <p [id]="id(f) + '-aide'" class="hint !mt-0 min-w-0 flex-1">
                    {{ f.hint }}
                    @if (isEmptyText(f)) {
                      <span class="text-ink-500">Champ vide : rien n’est affiché à cet endroit.</span>
                    }
                  </p>
                  @if (value(f) !== f.defaultValue) {
                    <button data-tour="appearance-reset" type="button" class="btn-ghost btn-sm shrink-0" (click)="set(f, f.defaultValue)">
                      <lucide-icon [img]="icReset" [size]="14" aria-hidden="true" /> Rétablir la valeur par défaut
                      <span class="sr-only"> — {{ f.label }}</span>
                    </button>
                  }
                </div>
              </div>
            }
          </section>

          <p data-tour="appearance-vars" class="text-xs text-ink-500">
            Variables utilisables dans les textes : <code>{{ '{boutique}' }}</code> (nom de la boutique), <code>{{ '{slogan}' }}</code>,
            <code>{{ '{pourcentage}' }}</code> (part reversée aux associations) et <code>{{ '{annee}' }}</code>. Elles se règlent dans
            <a routerLink="/admin/reglages">Réglages</a>.
          </p>

          <div data-tour="appearance-save-bar" class="sticky bottom-0 z-10 -mx-4 flex flex-wrap items-center gap-3 border-t border-line bg-white px-4 py-3 sm:-mx-6 sm:px-6 lg:mx-0 lg:border">
            <button data-tour="appearance-save" type="submit" class="btn-primary btn-sm" [disabled]="saving() || !dirty() || hasInvalid()">{{ saving() ? 'Enregistrement…' : 'Enregistrer' }}</button>
            @if (dirty()) {
              <button type="button" class="btn-ghost btn-sm" [disabled]="saving()" (click)="discard()">Annuler les modifications</button>
              <span class="text-xs text-ink-500">{{ dirtyKeys().length }} modification{{ dirtyKeys().length > 1 ? 's' : '' }} non enregistrée{{ dirtyKeys().length > 1 ? 's' : '' }}</span>
            }
          </div>
        </form>
      </div>
    }
  `,
})
export class AdminAppearanceComponent implements HasUnsavedChanges {
  private readonly api = inject(AdminApiService);

  readonly icReset = RotateCcw;

  /** Registre tel qu'enregistré côté back. */
  readonly texts = signal<AdminSiteText[]>([]);
  /** Valeurs en cours de saisie (clé → valeur), toutes rubriques confondues. */
  readonly draft = signal<Record<string, string>>({});
  readonly group = signal('');
  readonly loading = signal(true);
  readonly loadError = signal<string | null>(null);
  readonly saving = signal(false);
  readonly error = signal<string | null>(null);
  readonly notice = signal<string | null>(null);

  readonly groups = computed(() => [...new Set(this.texts().map((t) => t.group))]);
  readonly fields = computed(() => this.texts().filter((t) => t.group === this.group()));
  readonly note = computed(() => GROUP_NOTES[this.group()] ?? null);

  readonly dirtyKeys = computed(() => {
    const draft = this.draft();
    return this.texts()
      .filter((t) => (draft[t.key] ?? t.value) !== t.value)
      .map((t) => t.key);
  });
  readonly dirty = computed(() => this.dirtyKeys().length > 0);
  readonly hasInvalid = computed(() => this.texts().some((t) => this.invalid(t)));

  constructor() {
    this.load();
  }

  hasUnsavedChanges(): boolean {
    return this.dirty();
  }

  load(): void {
    this.loading.set(true);
    this.loadError.set(null);
    this.api.siteTexts().subscribe({
      next: (texts) => {
        this.fill(texts);
        this.loading.set(false);
      },
      error: (err: unknown) => {
        this.loading.set(false);
        this.loadError.set(adminError(err, 'Textes du site indisponibles.'));
      },
    });
  }

  private fill(texts: AdminSiteText[]): void {
    this.texts.set(texts);
    this.draft.set(Object.fromEntries(texts.map((t) => [t.key, t.value])));
    if (!texts.some((t) => t.group === this.group())) {
      this.group.set(texts[0]?.group ?? '');
    }
  }

  id(field: AdminSiteText): string {
    return `texte-${field.key.replace(/\./g, '-')}`;
  }

  value(field: AdminSiteText): string {
    return this.draft()[field.key] ?? field.value;
  }

  set(field: AdminSiteText, value: string): void {
    this.draft.update((draft) => ({ ...draft, [field.key]: value }));
    this.notice.set(null);
  }

  invalid(field: AdminSiteText): boolean {
    const value = this.value(field).trim();
    return field.type === 'LINK' && !!value && !isSafeLink(value);
  }

  /** Un texte vidé alors que sa valeur par défaut ne l'est pas : l'élément disparaît du site. */
  isEmptyText(field: AdminSiteText): boolean {
    return field.type !== 'BOOLEAN' && field.type !== 'IMAGE' && !this.value(field).trim() && !!field.defaultValue;
  }

  dirtyCount(group: string): number {
    const dirty = new Set(this.dirtyKeys());
    return this.texts().filter((t) => t.group === group && dirty.has(t.key)).length;
  }

  discard(): void {
    this.fill(this.texts());
    this.error.set(null);
    this.notice.set(null);
  }

  save(): void {
    if (this.saving() || !this.dirty()) {
      return;
    }
    this.error.set(null);
    this.notice.set(null);
    const invalid = this.texts().find((t) => this.invalid(t));
    if (invalid) {
      this.group.set(invalid.group);
      this.error.set(`« ${invalid.label} » : le lien n’est pas valide. Rien n’a été enregistré.`);
      return;
    }
    const draft = this.draft();
    const byKey = new Map(this.texts().map((t) => [t.key, t]));
    // Seuls les champs modifiés partent ; revenir à la valeur par défaut supprime la personnalisation.
    const values: Record<string, string | null> = {};
    for (const key of this.dirtyKeys()) {
      const value = draft[key];
      values[key] = value === byKey.get(key)?.defaultValue ? null : value;
    }
    this.saving.set(true);
    this.api.updateSiteTexts(values).subscribe({
      next: (texts) => {
        this.saving.set(false);
        if (Array.isArray(texts) && texts.length) {
          this.fill(texts);
        } else {
          this.load();
        }
        this.notice.set('Modifications enregistrées. Elles sont visibles sur le site dans la minute.');
      },
      error: (err: unknown) => {
        this.saving.set(false);
        this.error.set(adminError(err, 'Enregistrement impossible.'));
      },
    });
  }
}
