import { ChangeDetectionStrategy, Component, ElementRef, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  FormArray,
  FormBuilder,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  ValidationErrors,
  ValidatorFn,
  Validators,
} from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ArrowLeft, ArrowRight, ExternalLink, ImagePlus, Loader2, LucideAngularModule, Plus, Trash2 } from 'lucide-angular';
import { catchError, concatMap, forkJoin, from, map, of, toArray } from 'rxjs';

import { AdminCategory, AdminProduct, AdminProductInput, AdminVariant, Universe } from '../../core/models/esper.models';
import { AdminApiService } from '../../core/services/admin-api.service';
import {
  HEX_PATTERN,
  SLUG_PATTERN,
  UNIVERSE_OPTIONS,
  adminError,
  centsToEurosInput,
  eurosToCents,
  eurosValidator,
  integerValidator,
  slugify,
} from './admin-ui';
import { ConfirmDialogComponent } from './confirm-dialog.component';
import { FieldErrorComponent } from './field-error.component';
import { IMAGE_ACCEPT, imageFileError } from './image-field.component';
import { HasUnsavedChanges } from './unsaved-changes.guard';
import { FormSkeletonComponent } from './form-skeleton.component';

const INVALID_FORM = 'Le produit n’a pas été enregistré : corrigez les champs signalés en rouge.';
const MAX_IMAGES = 20;
const MAX_VARIANTS = 200;
const DEFAULT_HEX = '#171717';

type VariantGroup = FormGroup<{
  sku: FormControl<string>;
  size: FormControl<string>;
  colorName: FormControl<string>;
  colorHex: FormControl<string>;
  stock: FormControl<number | null>;
  active: FormControl<boolean>;
}>;

type GridColorGroup = FormGroup<{ name: FormControl<string>; hex: FormControl<string> }>;

const variantKey = (size: string, color: string) => `${size.trim().toLowerCase()}|${color.trim().toLowerCase()}`;

/** Le prix barré, s'il est renseigné, doit dépasser le prix de vente. */
const compareAtValidator: ValidatorFn = (group: AbstractControl): ValidationErrors | null => {
  const price = eurosToCents(group.get('price')?.value as string);
  const compareAt = eurosToCents(group.get('compareAtPrice')?.value as string);
  return price !== null && compareAt !== null && compareAt <= price ? { compareAt: true } : null;
};

/** Refuse deux variantes de même taille et couleur, ou de même SKU. */
const uniqueVariantsValidator: ValidatorFn = (array: AbstractControl): ValidationErrors | null => {
  const combos = new Set<string>();
  const skus = new Set<string>();
  for (const group of (array as FormArray<VariantGroup>).controls) {
    const v = group.getRawValue();
    const combo = variantKey(v.size, v.colorName);
    const sku = v.sku.trim().toLowerCase();
    if (v.size.trim() && v.colorName.trim()) {
      if (combos.has(combo)) {
        return { duplicateVariant: `${v.size.trim()} / ${v.colorName.trim()}` };
      }
      combos.add(combo);
    }
    if (sku) {
      if (skus.has(sku)) {
        return { duplicateSku: v.sku.trim() };
      }
      skus.add(sku);
    }
  }
  return null;
};

/** Création (`/admin/produits/nouveau`) et édition (`/admin/produits/:id`) d'un produit. */
@Component({
  selector: 'app-admin-product-edit',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, LucideAngularModule, FieldErrorComponent, ConfirmDialogComponent, FormSkeletonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './product-edit.component.html',
})
export class AdminProductEditComponent implements HasUnsavedChanges {
  /** Paramètre de route ; absent en création. */
  readonly id = input<string | undefined>(undefined);
  /** `?cree=1` après une création. */
  readonly cree = input<string | undefined>(undefined);

  private readonly api = inject(AdminApiService);
  private readonly router = inject(Router);
  private readonly fb = inject(FormBuilder);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly icBack = ArrowLeft;
  readonly icLeft = ArrowLeft;
  readonly icRight = ArrowRight;
  readonly icExternal = ExternalLink;
  readonly icUpload = ImagePlus;
  readonly icLoader = Loader2;
  readonly icPlus = Plus;
  readonly icTrash = Trash2;
  readonly universes = UNIVERSE_OPTIONS;
  readonly imageAccept = IMAGE_ACCEPT;
  readonly maxImages = MAX_IMAGES;
  readonly sizePresets = [
    { label: 'Adulte XS–XXL', sizes: 'XS, S, M, L, XL, XXL' },
    { label: 'Enfant', sizes: '4 ans, 6 ans, 8 ans, 10 ans, 12 ans, 14 ans' },
    { label: 'Pantalons', sizes: '36, 38, 40, 42, 44, 46' },
    { label: 'Pointures', sizes: '36, 37, 38, 39, 40, 41, 42, 43, 44, 45' },
    { label: 'Taille unique', sizes: 'TU' },
  ];

  readonly form = this.fb.nonNullable.group(
    {
      name: ['', [Validators.required, Validators.maxLength(200)]],
      slug: ['', [Validators.pattern(SLUG_PATTERN), Validators.maxLength(160)]],
      description: ['', Validators.maxLength(20000)],
      universe: ['' as Universe | '', Validators.required],
      categoryId: ['', Validators.required],
      price: ['', [Validators.required, eurosValidator]],
      compareAtPrice: ['', eurosValidator],
      sizeGuide: ['', Validators.maxLength(20000)],
      active: [true],
      featured: [false],
      isNew: [false],
      variants: this.fb.array<VariantGroup>([], uniqueVariantsValidator),
    },
    { validators: compareAtValidator },
  );

  /** Générateur de grille tailles × couleurs (hors du produit lui-même). */
  readonly grid = this.fb.nonNullable.group({
    sizes: [''],
    stock: [0 as number | null, [Validators.min(0), integerValidator]],
    colors: this.fb.array<GridColorGroup>([this.gridColor()]),
  });

  readonly product = signal<AdminProduct | null>(null);
  readonly categories = signal<AdminCategory[]>([]);
  readonly images = signal<string[]>([]);
  private readonly imagesDirty = signal(false);
  readonly uploading = signal(false);
  readonly imageError = signal<string | null>(null);

  readonly loading = signal(true);
  readonly loadError = signal<string | null>(null);
  readonly saving = signal(false);
  readonly error = signal<string | null>(null);
  readonly notice = signal<string | null>(null);
  readonly gridNotice = signal<string | null>(null);

  /** Variante déjà enregistrée dont la suppression attend une confirmation (indice dans le tableau). */
  readonly variantToRemove = signal<number | null>(null);
  readonly confirmDelete = signal(false);
  readonly deleting = signal(false);

  /** Variantes déjà enregistrées côté back (SKU figé, stock réservé connu). */
  private readonly persisted = new WeakMap<VariantGroup, AdminVariant>();
  /** Vrai le temps d'une navigation voulue (après création ou suppression). */
  private leaving = false;

  readonly isNewProduct = computed(() => !this.id());
  readonly title = computed(() => (this.isNewProduct() ? 'Nouveau produit' : (this.product()?.name ?? 'Produit')));

  get variants(): FormArray<VariantGroup> {
    return this.form.controls.variants;
  }

  get gridColors(): FormArray<GridColorGroup> {
    return this.grid.controls.colors;
  }

  constructor() {
    // (Re)charge quand l'identifiant de route change, y compris si le composant est réutilisé.
    effect(() => {
      const id = this.id();
      untracked(() => this.load(id));
    });
    // Le rappel « corrigez les champs » disparaît dès que le formulaire redevient valide.
    this.form.statusChanges.pipe(takeUntilDestroyed()).subscribe((status) => {
      if (status === 'VALID' && this.error() === INVALID_FORM) {
        this.error.set(null);
      }
    });
    // En création, le slug suit le nom tant qu'il n'a pas été saisi à la main.
    this.form.controls.name.valueChanges.pipe(takeUntilDestroyed()).subscribe((name) => {
      if (this.isNewProduct() && this.form.controls.slug.pristine) {
        this.form.controls.slug.setValue(slugify(name).slice(0, 160));
      }
    });
  }

  hasUnsavedChanges(): boolean {
    return !this.leaving && (this.form.dirty || this.imagesDirty());
  }

  /* ---------- Chargement ---------- */

  load(id = this.id()): void {
    this.loading.set(true);
    this.loadError.set(null);
    this.error.set(null);
    this.notice.set(null);
    forkJoin({
      categories: this.api.categories(),
      product: id ? this.api.product(id) : of(null),
    }).subscribe({
      next: ({ categories, product }) => {
        this.categories.set([...categories].sort((a, b) => a.position - b.position));
        this.fill(product);
        this.loading.set(false);
        if (product && this.cree() && !this.notice()) {
          this.notice.set('Produit créé.');
        }
      },
      error: (err: unknown) => {
        this.loading.set(false);
        this.loadError.set(adminError(err, id ? 'Produit introuvable.' : 'Chargement impossible.'));
      },
    });
  }

  private fill(product: AdminProduct | null): void {
    this.product.set(product);
    this.variants.clear();
    for (const v of product?.variants ?? []) {
      const group = this.variantGroup(v);
      this.persisted.set(group, v);
      this.variants.push(group);
    }
    this.form.reset({
      name: product?.name ?? '',
      slug: product?.slug ?? '',
      description: product?.description ?? '',
      universe: product?.universe ?? '',
      categoryId: product?.categoryId ?? '',
      price: centsToEurosInput(product?.priceCents),
      compareAtPrice: centsToEurosInput(product?.compareAtPriceCents),
      sizeGuide: product?.sizeGuide ?? '',
      active: product?.active ?? true,
      featured: product?.featured ?? false,
      isNew: product?.isNew ?? false,
      variants: this.variants.getRawValue(),
    });
    this.images.set([...(product?.images ?? [])].sort((a, b) => a.position - b.position).map((i) => i.url));
    this.imagesDirty.set(false);
    this.imageError.set(null);
    this.gridNotice.set(null);
  }

  /* ---------- Images ---------- */

  pickImages(input: HTMLInputElement): void {
    const files = Array.from(input.files ?? []);
    input.value = '';
    if (!files.length) {
      return;
    }
    const room = MAX_IMAGES - this.images().length;
    const errors: string[] = [];
    if (files.length > room) {
      errors.push(`${MAX_IMAGES} images maximum par produit : ${files.length - room} fichier(s) ignoré(s).`);
    }
    const accepted = files.slice(0, Math.max(room, 0)).filter((file) => {
      const invalid = imageFileError(file);
      if (invalid) {
        errors.push(invalid);
      }
      return !invalid;
    });
    this.imageError.set(errors.join(' ') || null);
    if (!accepted.length) {
      return;
    }
    this.uploading.set(true);
    // Envoi un par un pour conserver l'ordre de sélection ; un échec n'arrête pas les suivants.
    from(accepted)
      .pipe(
        concatMap((file) =>
          this.api.upload(file).pipe(
            map((res) => ({ url: res.url as string | null, error: null as string | null })),
            catchError((err: unknown) => of({ url: null, error: `« ${file.name} » : ${adminError(err, 'envoi impossible.')}` })),
          ),
        ),
        toArray(),
      )
      .subscribe((results) => {
        this.uploading.set(false);
        const urls = results.map((r) => r.url).filter((u): u is string => !!u);
        if (urls.length) {
          this.images.update((list) => [...list, ...urls]);
          this.imagesDirty.set(true);
        }
        const failed = [...errors, ...results.map((r) => r.error).filter((e): e is string => !!e)];
        this.imageError.set(failed.join(' ') || null);
      });
  }

  moveImage(index: number, delta: -1 | 1): void {
    const target = index + delta;
    this.images.update((list) => {
      if (target < 0 || target >= list.length) {
        return list;
      }
      const next = [...list];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
    this.imagesDirty.set(true);
  }

  removeImage(index: number): void {
    this.images.update((list) => list.filter((_, i) => i !== index));
    this.imagesDirty.set(true);
  }

  /* ---------- Variantes ---------- */

  private variantGroup(v?: Partial<AdminVariant>): VariantGroup {
    return new FormGroup({
      sku: new FormControl(v?.sku ?? '', { nonNullable: true, validators: [Validators.maxLength(60)] }),
      size: new FormControl(v?.size ?? '', { nonNullable: true, validators: [Validators.required, Validators.maxLength(30)] }),
      colorName: new FormControl(v?.colorName ?? '', { nonNullable: true, validators: [Validators.required, Validators.maxLength(60)] }),
      colorHex: new FormControl(v?.colorHex || DEFAULT_HEX, {
        nonNullable: true,
        validators: [Validators.required, Validators.pattern(HEX_PATTERN)],
      }),
      stock: new FormControl<number | null>(v?.stock ?? 0, [Validators.required, Validators.min(0), integerValidator]),
      active: new FormControl(v?.active ?? true, { nonNullable: true }),
    });
  }

  isPersisted(group: VariantGroup): boolean {
    return this.persisted.has(group);
  }

  reserved(group: VariantGroup): number {
    return this.persisted.get(group)?.reserved ?? 0;
  }

  /** Valeur acceptable par `<input type="color">` (toujours `#rrggbb`). */
  pickerValue(hex: string): string {
    return HEX_PATTERN.test(hex) ? hex.toLowerCase() : DEFAULT_HEX;
  }

  setHex(control: FormControl<string>, value: string): void {
    control.setValue(value.toUpperCase());
    control.markAsDirty();
  }

  addVariant(): void {
    if (this.variants.length >= MAX_VARIANTS) {
      this.gridNotice.set(`${MAX_VARIANTS} variantes maximum par produit.`);
      return;
    }
    // Reprend la couleur de la dernière ligne : on saisit en général plusieurs tailles d'une même couleur.
    const last = this.variants.at(this.variants.length - 1)?.getRawValue();
    this.variants.push(this.variantGroup({ colorName: last?.colorName ?? '', colorHex: last?.colorHex ?? DEFAULT_HEX }));
    this.variants.markAsDirty();
  }

  askRemoveVariant(index: number): void {
    if (this.isPersisted(this.variants.at(index))) {
      this.variantToRemove.set(index);
    } else {
      this.removeVariant(index);
    }
  }

  removeVariant(index: number | null = this.variantToRemove()): void {
    this.variantToRemove.set(null);
    if (index === null) {
      return;
    }
    this.variants.removeAt(index);
    this.variants.markAsDirty();
  }

  variantLabel(index: number | null): string {
    const v = index === null ? null : this.variants.at(index)?.getRawValue();
    return v ? `${v.size} / ${v.colorName}` : '';
  }

  /* ---------- Grille tailles × couleurs ---------- */

  private gridColor(name = '', hex = DEFAULT_HEX): GridColorGroup {
    return new FormGroup({
      name: new FormControl(name, { nonNullable: true, validators: [Validators.maxLength(60)] }),
      hex: new FormControl(hex, { nonNullable: true, validators: [Validators.pattern(HEX_PATTERN)] }),
    });
  }

  addGridColor(): void {
    this.gridColors.push(this.gridColor());
  }

  removeGridColor(index: number): void {
    this.gridColors.removeAt(index);
    if (!this.gridColors.length) {
      this.addGridColor();
    }
  }

  usePreset(sizes: string): void {
    this.grid.controls.sizes.setValue(sizes);
  }

  /** Préremplit la grille avec les tailles et couleurs déjà présentes (pour ajouter une taille ou une couleur). */
  useExisting(): void {
    const sizes: string[] = [];
    const colors = new Map<string, { name: string; hex: string }>();
    for (const v of this.variants.getRawValue()) {
      const size = v.size.trim();
      const name = v.colorName.trim();
      if (size && !sizes.some((s) => s.toLowerCase() === size.toLowerCase())) {
        sizes.push(size);
      }
      if (name && !colors.has(name.toLowerCase())) {
        colors.set(name.toLowerCase(), { name, hex: v.colorHex });
      }
    }
    this.grid.controls.sizes.setValue(sizes.join(', '));
    this.gridColors.clear();
    for (const c of colors.values()) {
      this.gridColors.push(this.gridColor(c.name, c.hex));
    }
    if (!this.gridColors.length) {
      this.addGridColor();
    }
  }

  generateGrid(): void {
    this.gridNotice.set(null);
    const g = this.grid.getRawValue();
    const sizes = [...new Set(g.sizes.split(/[,;\n]/).map((s) => s.trim()).filter(Boolean))];
    const colors = g.colors.map((c) => ({ name: c.name.trim(), hex: c.hex.trim() })).filter((c) => c.name);
    if (!sizes.length || !colors.length) {
      this.gridNotice.set('Indiquez au moins une taille et une couleur nommée.');
      return;
    }
    if (sizes.some((s) => s.length > 30)) {
      this.gridNotice.set('Une taille ne peut pas dépasser 30 caractères.');
      return;
    }
    if (this.grid.invalid || colors.some((c) => !HEX_PATTERN.test(c.hex))) {
      this.gridNotice.set('Vérifiez le stock initial et les codes couleur (format #RRGGBB).');
      return;
    }
    const existing = new Set(this.variants.getRawValue().map((v) => variantKey(v.size, v.colorName)));
    let added = 0;
    let skipped = 0;
    let overflow = 0;
    for (const color of colors) {
      for (const size of sizes) {
        const key = variantKey(size, color.name);
        if (existing.has(key)) {
          skipped++;
        } else if (this.variants.length >= MAX_VARIANTS) {
          overflow++;
        } else {
          existing.add(key);
          this.variants.push(
            this.variantGroup({ size, colorName: color.name, colorHex: color.hex.toUpperCase(), stock: Number(g.stock ?? 0) }),
          );
          added++;
        }
      }
    }
    if (added) {
      this.variants.markAsDirty();
    }
    const parts = [`${added} variante${added > 1 ? 's' : ''} ajoutée${added > 1 ? 's' : ''}`];
    if (skipped) {
      parts.push(`${skipped} déjà présente${skipped > 1 ? 's' : ''}`);
    }
    if (overflow) {
      parts.push(`${overflow} ignorée${overflow > 1 ? 's' : ''} (limite de ${MAX_VARIANTS} variantes)`);
    }
    this.gridNotice.set(`${parts.join(', ')}. Pensez à enregistrer le produit.`);
  }

  /* ---------- Enregistrement ---------- */

  save(): void {
    this.error.set(null);
    this.notice.set(null);
    if (this.uploading()) {
      this.error.set('Attendez la fin de l’envoi des images avant d’enregistrer.');
      return;
    }
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.error.set(INVALID_FORM);
      this.focusFirstInvalid();
      return;
    }
    const v = this.form.getRawValue();
    const body: AdminProductInput = {
      slug: v.slug.trim() || null,
      name: v.name.trim(),
      description: v.description.trim(),
      universe: v.universe as Universe,
      categoryId: v.categoryId,
      priceCents: eurosToCents(v.price) ?? 0,
      compareAtPriceCents: eurosToCents(v.compareAtPrice),
      sizeGuide: v.sizeGuide.trim() || null,
      images: this.images().map((url, position) => ({ url, position })),
      variants: this.variants.controls.map((group) => {
        const variant = group.getRawValue();
        return {
          sku: variant.sku.trim() || null,
          size: variant.size.trim(),
          colorName: variant.colorName.trim(),
          colorHex: variant.colorHex.trim().toUpperCase(),
          // Stock d'une variante existante non modifié ici : omis, le back garde la valeur courante
          // (une vente a pu le faire baisser depuis l'ouverture de la fiche).
          stock: this.isPersisted(group) && group.controls.stock.pristine ? null : Number(variant.stock ?? 0),
          active: variant.active,
        };
      }),
      active: v.active,
      featured: v.featured,
      isNew: v.isNew,
    };
    const id = this.id();
    this.saving.set(true);
    (id ? this.api.updateProduct(id, body) : this.api.createProduct(body)).subscribe({
      next: (saved) => {
        this.saving.set(false);
        if (!id) {
          this.leaving = true;
          void this.router.navigate(['/admin/produits', saved.id], { queryParams: { cree: 1 }, replaceUrl: true });
          return;
        }
        this.fill(saved);
        this.notice.set('Produit enregistré.');
      },
      error: (err: unknown) => {
        this.saving.set(false);
        this.error.set(adminError(err, 'Enregistrement impossible.'));
      },
    });
  }

  private focusFirstInvalid(): void {
    queueMicrotask(() => {
      const el = this.host.nativeElement.querySelector<HTMLElement>('input.ng-invalid, select.ng-invalid, textarea.ng-invalid');
      el?.focus();
      el?.scrollIntoView({ block: 'center' });
    });
  }

  remove(): void {
    const product = this.product();
    if (!product) {
      return;
    }
    this.deleting.set(true);
    this.error.set(null);
    this.api.deleteProduct(product.id).subscribe({
      next: (res) => {
        this.deleting.set(false);
        this.confirmDelete.set(false);
        if (res?.outcome === 'DEACTIVATED') {
          // Déjà commandé : le produit existe toujours, on recharge son état réel.
          this.load();
          this.notice.set('Ce produit a déjà été commandé : il a été désactivé et retiré de la vente, sans être supprimé.');
          return;
        }
        this.leaving = true;
        void this.router.navigate(['/admin/produits']);
      },
      error: (err: unknown) => {
        this.deleting.set(false);
        this.confirmDelete.set(false);
        this.error.set(adminError(err, 'Suppression impossible.'));
      },
    });
  }
}
