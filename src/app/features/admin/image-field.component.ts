import { ChangeDetectionStrategy, Component, inject, input, output, signal } from '@angular/core';
import { ImagePlus, Loader2, LucideAngularModule, Trash2 } from 'lucide-angular';

import { AdminApiService } from '../../core/services/admin-api.service';
import { adminError } from './admin-ui';

export const IMAGE_ACCEPT = 'image/jpeg,image/png,image/webp,image/gif';
export const IMAGE_MAX_BYTES = 5 * 1024 * 1024;

/** Contrôle local avant envoi (le back applique les mêmes règles) ; `null` si le fichier est acceptable. */
export function imageFileError(file: File): string | null {
  if (!IMAGE_ACCEPT.split(',').includes(file.type)) {
    return `« ${file.name} » : format non pris en charge (JPEG, PNG, WebP ou GIF).`;
  }
  if (file.size > IMAGE_MAX_BYTES) {
    return `« ${file.name} » : image trop lourde (5 Mo maximum).`;
  }
  return null;
}

let nextId = 0;

/**
 * Champ « une image » des réglages : aperçu, envoi d'un fichier (`POST /uploads`)
 * et retrait. La valeur est l'URL publique, ou `null` (bloc provisoire côté boutique).
 */
@Component({
  selector: 'app-image-field',
  standalone: true,
  imports: [LucideAngularModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <p class="label">{{ label() }}</p>
    <div class="flex items-start gap-3">
      <div class="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden border border-line bg-mist">
        @if (url()) {
          <img [src]="url()" alt="" class="h-full w-full object-cover" />
        } @else {
          <span class="px-1 text-center text-[10px] uppercase tracking-[0.1em] text-ink-400">Aucun visuel</span>
        }
      </div>
      <div class="min-w-0">
        <div class="flex flex-wrap gap-2">
          <input #file [id]="id" type="file" class="peer sr-only" [accept]="accept" (change)="pick(file)" />
          <label [for]="id" class="btn-secondary btn-sm cursor-pointer peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-esper" [class.pointer-events-none]="uploading()" [class.opacity-45]="uploading()">
            <lucide-icon [img]="uploading() ? icLoader : icAdd" [size]="15" [class.spin]="uploading()" aria-hidden="true" />
            {{ uploading() ? 'Envoi…' : url() ? 'Remplacer' : 'Choisir une image' }}
            <span class="sr-only"> — {{ label() }}</span>
          </label>
          @if (url() && !uploading()) {
            <button type="button" class="btn-ghost btn-sm" (click)="urlChange.emit(null)">
              <lucide-icon [img]="icRemove" [size]="15" aria-hidden="true" /> Retirer
              <span class="sr-only"> — {{ label() }}</span>
            </button>
          }
        </div>
        @if (hint()) {
          <p class="hint">{{ hint() }}</p>
        }
        @if (error()) {
          <p class="field-error" role="alert">{{ error() }}</p>
        }
      </div>
    </div>
  `,
})
export class ImageFieldComponent {
  readonly label = input.required<string>();
  readonly url = input<string | null | undefined>(null);
  readonly hint = input('');
  readonly urlChange = output<string | null>();

  private readonly api = inject(AdminApiService);
  readonly id = `image-field-${nextId++}`;
  readonly accept = IMAGE_ACCEPT;
  readonly icAdd = ImagePlus;
  readonly icLoader = Loader2;
  readonly icRemove = Trash2;
  readonly uploading = signal(false);
  readonly error = signal<string | null>(null);

  pick(input: HTMLInputElement): void {
    const file = input.files?.[0];
    input.value = '';
    if (!file) {
      return;
    }
    const invalid = imageFileError(file);
    if (invalid) {
      this.error.set(invalid);
      return;
    }
    this.error.set(null);
    this.uploading.set(true);
    this.api.upload(file).subscribe({
      next: (res) => {
        this.uploading.set(false);
        this.urlChange.emit(res.url);
      },
      error: (err: unknown) => {
        this.uploading.set(false);
        this.error.set(adminError(err, 'Envoi de l’image impossible.'));
      },
    });
  }
}
