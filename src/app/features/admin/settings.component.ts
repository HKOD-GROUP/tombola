import { ChangeDetectionStrategy, Component, ElementRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, FormControl, ReactiveFormsModule, Validators } from '@angular/forms';

import { AdminSettings } from '../../core/models/esper.models';
import { AdminApiService } from '../../core/services/admin-api.service';
import { EMAIL_PATTERN } from '../../core/utils/validators';
import { adminError, centsToEurosInput, eurosToCents, eurosValidator, integerValidator, urlValidator } from './admin-ui';
import { FieldErrorComponent } from './field-error.component';
import { ImageFieldComponent } from './image-field.component';
import { HasUnsavedChanges } from './unsaved-changes.guard';
import { FormSkeletonComponent } from './form-skeleton.component';

const INVALID_FORM = 'Les réglages n’ont pas été enregistrés : corrigez les champs signalés en rouge.';

@Component({
  selector: 'app-admin-settings',
  standalone: true,
  imports: [ReactiveFormsModule, FieldErrorComponent, ImageFieldComponent, FormSkeletonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1 class="mb-1">Réglages</h1>
    <p class="mb-5 text-sm text-ink-500">Ces informations alimentent la boutique, le pied de page et les e-mails.</p>

    @if (loadError()) {
      <div class="alert-error flex flex-wrap items-center justify-between gap-3" role="alert">
        <span>{{ loadError() }}</span>
        <button type="button" class="btn-secondary btn-sm" (click)="load()">Réessayer</button>
      </div>
    } @else if (loading()) {
      <div aria-busy="true">
        <p class="sr-only" role="status">Chargement…</p>
        <app-admin-form-skeleton [sections]="[3, 4, 2, 4, 3, 2]" />
      </div>
    } @else {
      <form [formGroup]="form" (ngSubmit)="save()" class="space-y-5" novalidate>
        <section data-tour="settings-shop" class="card grid gap-4 p-5 sm:grid-cols-2">
          <h2 class="sm:col-span-2">Boutique</h2>
          <div>
            <label class="label" for="shopName">Nom de la boutique</label>
            <input id="shopName" class="input" formControlName="shopName" autocomplete="off" />
            <app-field-error [control]="form.controls.shopName" [messages]="{ required: 'Le nom de la boutique est obligatoire.' }" />
          </div>
          <div data-tour="settings-association">
            <label class="label" for="associationPercent">Part reversée aux associations (%)</label>
            <input id="associationPercent" type="number" min="0" max="100" step="1" inputmode="numeric" class="input" formControlName="associationPercent" />
            <app-field-error [control]="form.controls.associationPercent" [messages]="{ required: 'Indiquez un pourcentage entre 0 et 100.' }" />
            <p class="hint">Sert au calcul du montant reversé affiché sur le tableau de bord.</p>
          </div>
          <div class="sm:col-span-2">
            <label class="label" for="slogan">Slogan</label>
            <input id="slogan" class="input" formControlName="slogan" autocomplete="off" />
            <app-field-error [control]="form.controls.slogan" />
          </div>
        </section>

        <section data-tour="settings-home" class="card grid gap-4 p-5 sm:grid-cols-2">
          <h2 class="sm:col-span-2">Page d’accueil</h2>
          <div class="sm:col-span-2">
            <label class="label" for="heroTitle">Titre principal</label>
            <input id="heroTitle" class="input" formControlName="heroTitle" autocomplete="off" />
            <app-field-error [control]="form.controls.heroTitle" />
          </div>
          <div class="sm:col-span-2">
            <label class="label" for="heroSubtitle">Sous-titre</label>
            <textarea id="heroSubtitle" class="input" formControlName="heroSubtitle"></textarea>
            <app-field-error [control]="form.controls.heroSubtitle" />
          </div>
          <div data-tour="settings-hero-image" class="sm:col-span-2">
            <app-image-field label="Visuel principal" hint="Grand visuel d’accueil, format paysage sur ordinateur. JPEG, PNG ou WebP, 5 Mo maximum."
              [url]="form.controls.heroImageUrl.value" (urlChange)="setImage(form.controls.heroImageUrl, $event)" />
          </div>
        </section>

        <section data-tour="settings-universes" class="card grid gap-5 p-5 sm:grid-cols-3">
          <div class="sm:col-span-3">
            <h2>Visuels des univers</h2>
            <p class="mt-1 text-xs text-ink-500">Affichés sur l’accueil et en tête des pages Homme, Femme et Enfant. Sans visuel, la boutique montre un bloc neutre.</p>
          </div>
          <app-image-field label="Homme" [url]="form.controls.menImageUrl.value" (urlChange)="setImage(form.controls.menImageUrl, $event)" />
          <app-image-field label="Femme" [url]="form.controls.womenImageUrl.value" (urlChange)="setImage(form.controls.womenImageUrl, $event)" />
          <app-image-field label="Enfant" [url]="form.controls.kidsImageUrl.value" (urlChange)="setImage(form.controls.kidsImageUrl, $event)" />
        </section>

        <section data-tour="settings-shipping" class="card grid gap-4 p-5 sm:grid-cols-2">
          <h2 class="sm:col-span-2">Livraison</h2>
          <div data-tour="settings-fee">
            <label class="label" for="shippingFee">Frais de livraison (€ par commande)</label>
            <input id="shippingFee" class="input" inputmode="decimal" formControlName="shippingFee" placeholder="4,90" autocomplete="off" />
            <app-field-error [control]="form.controls.shippingFee" [messages]="{ required: 'Indiquez les frais de livraison (0 pour une livraison gratuite).' }" />
            <p class="hint">Forfait unique, France métropolitaine.</p>
          </div>
          <div data-tour="settings-free">
            <label class="label" for="freeShippingThreshold">Livraison offerte à partir de (€)</label>
            <input id="freeShippingThreshold" class="input" inputmode="decimal" formControlName="freeShippingThreshold" placeholder="aucun seuil" autocomplete="off" />
            <app-field-error [control]="form.controls.freeShippingThreshold" />
            <p class="hint">Vide : pas de franco de port.</p>
          </div>
        </section>

        <section data-tour="settings-contact" class="card grid gap-4 p-5 sm:grid-cols-2">
          <h2 class="sm:col-span-2">Contact</h2>
          <div>
            <label class="label" for="contactEmail">E-mail</label>
            <input id="contactEmail" type="email" class="input" formControlName="contactEmail" autocomplete="off" />
            <app-field-error [control]="form.controls.contactEmail" [messages]="{ pattern: 'Adresse e-mail invalide.' }" />
          </div>
          <div>
            <label class="label" for="contactPhone">Téléphone</label>
            <input id="contactPhone" type="tel" class="input" formControlName="contactPhone" autocomplete="off" />
            <app-field-error [control]="form.controls.contactPhone" />
          </div>
          <div class="sm:col-span-2">
            <label class="label" for="contactAddress">Adresse postale</label>
            <textarea id="contactAddress" class="input" formControlName="contactAddress"></textarea>
            <app-field-error [control]="form.controls.contactAddress" />
          </div>
        </section>

        <section data-tour="settings-social" class="card grid gap-4 p-5 sm:grid-cols-3">
          <h2 class="sm:col-span-3">Réseaux sociaux</h2>
          <div>
            <label class="label" for="instagramUrl">Instagram</label>
            <input id="instagramUrl" type="url" class="input" formControlName="instagramUrl" placeholder="https://instagram.com/…" autocomplete="off" />
            <app-field-error [control]="form.controls.instagramUrl" />
          </div>
          <div>
            <label class="label" for="tiktokUrl">TikTok</label>
            <input id="tiktokUrl" type="url" class="input" formControlName="tiktokUrl" placeholder="https://tiktok.com/@…" autocomplete="off" />
            <app-field-error [control]="form.controls.tiktokUrl" />
          </div>
          <div>
            <label class="label" for="facebookUrl">Facebook</label>
            <input id="facebookUrl" type="url" class="input" formControlName="facebookUrl" placeholder="https://facebook.com/…" autocomplete="off" />
            <app-field-error [control]="form.controls.facebookUrl" />
          </div>
          <p class="hint !mt-0 sm:col-span-3">Un champ vide masque l’icône correspondante sur la boutique.</p>
        </section>

        <section data-tour="settings-stock" class="card grid gap-4 p-5 sm:grid-cols-2">
          <h2 class="sm:col-span-2">Stock</h2>
          <div data-tour="settings-low">
            <label class="label" for="lowStockThreshold">Seuil de stock bas</label>
            <input id="lowStockThreshold" type="number" min="0" step="1" inputmode="numeric" class="input" formControlName="lowStockThreshold" />
            <app-field-error [control]="form.controls.lowStockThreshold" [messages]="{ required: 'Indiquez un seuil (0 pour ne signaler que les ruptures).' }" />
            <p class="hint">Une variante est signalée « stock bas » quand son stock disponible est inférieur ou égal à ce seuil.</p>
          </div>
        </section>

        <div class="sticky bottom-0 z-10 -mx-4 border-t border-line bg-white px-4 py-3 sm:-mx-6 sm:px-6 lg:mx-0 lg:border">
          @if (error()) {
            <p class="alert-error mb-3" role="alert">{{ error() }}</p>
          }
          @if (notice()) {
            <p class="alert-success mb-3" role="status">{{ notice() }}</p>
          }
          <div class="flex flex-wrap items-center gap-3">
            <button data-tour="settings-save" type="submit" class="btn-primary btn-sm" [disabled]="saving()">{{ saving() ? 'Enregistrement…' : 'Enregistrer les réglages' }}</button>
            @if (form.dirty) {
              <span class="text-xs text-ink-500">Modifications non enregistrées</span>
            }
          </div>
        </div>
      </form>
    }
  `,
})
export class AdminSettingsComponent implements HasUnsavedChanges {
  private readonly api = inject(AdminApiService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly form = inject(FormBuilder).nonNullable.group({
    shopName: ['', [Validators.required, Validators.maxLength(120)]],
    slogan: ['', Validators.maxLength(300)],
    associationPercent: [10 as number | null, [Validators.required, Validators.min(0), Validators.max(100), integerValidator]],
    heroTitle: ['', Validators.maxLength(300)],
    heroSubtitle: ['', Validators.maxLength(600)],
    heroImageUrl: [null as string | null],
    menImageUrl: [null as string | null],
    womenImageUrl: [null as string | null],
    kidsImageUrl: [null as string | null],
    shippingFee: ['', [Validators.required, eurosValidator]],
    freeShippingThreshold: ['', eurosValidator],
    contactEmail: ['', [Validators.pattern(EMAIL_PATTERN), Validators.maxLength(255)]],
    contactPhone: ['', Validators.maxLength(40)],
    contactAddress: ['', Validators.maxLength(500)],
    instagramUrl: ['', [urlValidator, Validators.maxLength(500)]],
    tiktokUrl: ['', [urlValidator, Validators.maxLength(500)]],
    facebookUrl: ['', [urlValidator, Validators.maxLength(500)]],
    lowStockThreshold: [3 as number | null, [Validators.required, Validators.min(0), integerValidator]],
  });

  readonly loading = signal(true);
  readonly loadError = signal<string | null>(null);
  readonly saving = signal(false);
  readonly error = signal<string | null>(null);
  readonly notice = signal<string | null>(null);

  /**
   * Activation et accroche du jeu-concours : gérées par l'écran Concours (source
   * unique). `PUT /settings` remplaçant tous les champs, les valeurs lues sont
   * renvoyées telles quelles pour ne jamais les modifier d'ici.
   */
  private contest: Pick<AdminSettings, 'contestEnabled' | 'contestTeaser'> = { contestEnabled: false, contestTeaser: null };

  constructor() {
    this.load();
    // Le rappel « corrigez les champs » disparaît dès que le formulaire redevient valide.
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
    this.api.settings().subscribe({
      next: (s) => {
        this.fill(s);
        this.loading.set(false);
      },
      error: (err: unknown) => {
        this.loading.set(false);
        this.loadError.set(adminError(err, 'Réglages indisponibles.'));
      },
    });
  }

  private fill(s: AdminSettings): void {
    this.contest = { contestEnabled: !!s.contestEnabled, contestTeaser: s.contestTeaser ?? null };
    this.form.reset({
      shopName: s.shopName ?? '',
      slogan: s.slogan ?? '',
      associationPercent: s.associationPercent ?? 0,
      heroTitle: s.heroTitle ?? '',
      heroSubtitle: s.heroSubtitle ?? '',
      heroImageUrl: s.heroImageUrl || null,
      menImageUrl: s.menImageUrl || null,
      womenImageUrl: s.womenImageUrl || null,
      kidsImageUrl: s.kidsImageUrl || null,
      shippingFee: centsToEurosInput(s.shippingFeeCents ?? 0),
      freeShippingThreshold: centsToEurosInput(s.freeShippingThresholdCents),
      contactEmail: s.contactEmail ?? '',
      contactPhone: s.contactPhone ?? '',
      contactAddress: s.contactAddress ?? '',
      instagramUrl: s.instagramUrl ?? '',
      tiktokUrl: s.tiktokUrl ?? '',
      facebookUrl: s.facebookUrl ?? '',
      lowStockThreshold: s.lowStockThreshold ?? 3,
    });
  }

  setImage(control: FormControl<string | null>, url: string | null): void {
    control.setValue(url);
    control.markAsDirty();
    this.notice.set(null);
  }

  save(): void {
    this.error.set(null);
    this.notice.set(null);
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.error.set(INVALID_FORM);
      queueMicrotask(() => {
        const el = this.host.nativeElement.querySelector<HTMLElement>('input.ng-invalid, textarea.ng-invalid');
        el?.focus();
        el?.scrollIntoView({ block: 'center' });
      });
      return;
    }
    const v = this.form.getRawValue();
    const text = (value: string) => value.trim() || null;
    // Remplacement complet côté back : tous les champs sont envoyés.
    const body: AdminSettings = {
      shopName: v.shopName.trim(),
      slogan: v.slogan.trim(),
      associationPercent: Number(v.associationPercent),
      heroTitle: v.heroTitle.trim(),
      heroSubtitle: v.heroSubtitle.trim(),
      heroImageUrl: v.heroImageUrl,
      menImageUrl: v.menImageUrl,
      womenImageUrl: v.womenImageUrl,
      kidsImageUrl: v.kidsImageUrl,
      shippingFeeCents: eurosToCents(v.shippingFee) ?? 0,
      freeShippingThresholdCents: eurosToCents(v.freeShippingThreshold),
      contactEmail: text(v.contactEmail),
      contactPhone: text(v.contactPhone),
      contactAddress: text(v.contactAddress),
      instagramUrl: text(v.instagramUrl),
      tiktokUrl: text(v.tiktokUrl),
      facebookUrl: text(v.facebookUrl),
      ...this.contest,
      lowStockThreshold: Number(v.lowStockThreshold),
    };
    this.saving.set(true);
    this.api.updateSettings(body).subscribe({
      next: (saved) => {
        this.saving.set(false);
        this.fill(saved?.shopName ? saved : body);
        this.notice.set('Réglages enregistrés.');
      },
      error: (err: unknown) => {
        this.saving.set(false);
        this.error.set(adminError(err, 'Enregistrement impossible.'));
      },
    });
  }
}
