import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { Check, Clock, LucideAngularModule, Play, RotateCcw } from 'lucide-angular';

import { TourService } from './tour/tour.service';

/**
 * Centre de formation : les modules de la visite guidée, leur durée, la
 * progression mémorisée dans le navigateur, et un aide-mémoire écrit par module
 * pour ceux qui préfèrent lire.
 */
@Component({
  selector: 'app-admin-formation',
  standalone: true,
  imports: [LucideAngularModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mb-5 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
      <div class="min-w-0">
        <h1>Formation</h1>
        <p class="mt-1 max-w-2xl text-sm text-ink-600">
          Des visites guidées, écran par écran : chaque bouton est montré et expliqué. Elles ne modifient rien dans la boutique. Suivez-les dans l’ordre, ou choisissez celle dont vous avez besoin.
        </p>
      </div>
      <div class="w-full sm:w-64" data-tour="formation-progress">
        <p class="mb-1.5 flex justify-between text-xs text-ink-600">
          <span>Votre progression</span>
          <span class="tabular-nums">{{ overall().seen }} / {{ overall().total }} étapes</span>
        </p>
        <div class="h-1.5 bg-ink-200" role="progressbar" aria-label="Progression de la formation" aria-valuemin="0" [attr.aria-valuemax]="overall().total" [attr.aria-valuenow]="overall().seen">
          <div class="h-full bg-esper transition-[width] duration-300" [style.width.%]="overall().percent"></div>
        </div>
      </div>
    </div>

    <ol class="space-y-3">
      @for (m of rows(); track m.module.id; let i = $index) {
        <li class="card p-4 sm:p-5" [attr.data-tour]="'formation-module:' + m.module.id">
          <div class="flex flex-wrap items-start gap-x-5 gap-y-3">
            <span class="flex h-9 w-9 shrink-0 items-center justify-center border text-sm font-medium tabular-nums"
              [class]="m.status === 'done' ? 'border-esper bg-esper text-white' : 'border-ink-300 text-ink-700'" aria-hidden="true">
              @if (m.status === 'done') {
                <lucide-icon [img]="icDone" [size]="17" />
              } @else {
                {{ i + 1 }}
              }
            </span>

            <div class="min-w-0 flex-1 basis-60">
              <h2>{{ m.module.title }}</h2>
              <p class="mt-0.5 text-sm text-ink-600">{{ m.module.summary }}</p>
              <p class="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-500">
                <span class="inline-flex items-center gap-1.5">
                  <span class="flex"><lucide-icon [img]="icClock" [size]="13" [strokeWidth]="1.5" aria-hidden="true" /></span>
                  environ {{ m.module.minutes }} min
                </span>
                <span class="tabular-nums">{{ m.seen }} / {{ m.total }} étapes vues</span>
                @if (m.status === 'done') {
                  <span class="badge-go">Terminé</span>
                } @else if (m.status === 'started') {
                  <span class="badge-todo">En cours</span>
                }
              </p>
              <div class="mt-2 h-1 max-w-xs bg-ink-200" aria-hidden="true">
                <div class="h-full bg-esper" [style.width.%]="(m.seen / m.total) * 100"></div>
              </div>
            </div>

            <div class="flex shrink-0 flex-wrap items-center gap-2">
              @switch (m.status) {
                @case ('new') {
                  <button type="button" class="btn-primary btn-sm" (click)="tour.start(m.module.id)">
                    <span class="flex"><lucide-icon [img]="icPlay" [size]="14" aria-hidden="true" /></span> Commencer
                    <span class="sr-only"> le module {{ m.module.title }}</span>
                  </button>
                }
                @case ('started') {
                  <button type="button" class="btn-primary btn-sm" (click)="tour.resume(m.module.id)">
                    <span class="flex"><lucide-icon [img]="icPlay" [size]="14" aria-hidden="true" /></span> Reprendre
                    <span class="sr-only"> le module {{ m.module.title }}</span>
                  </button>
                  <button type="button" class="btn-ghost btn-sm" (click)="tour.restart(m.module.id)">
                    <span class="flex"><lucide-icon [img]="icRestart" [size]="14" aria-hidden="true" /></span> Recommencer
                    <span class="sr-only"> le module {{ m.module.title }}</span>
                  </button>
                }
                @default {
                  <button type="button" class="btn-secondary btn-sm" (click)="tour.restart(m.module.id)">
                    <span class="flex"><lucide-icon [img]="icRestart" [size]="14" aria-hidden="true" /></span> Recommencer
                    <span class="sr-only"> le module {{ m.module.title }}</span>
                  </button>
                }
              }
            </div>
          </div>

          <details class="mt-4 border-t border-line pt-3">
            <summary class="cursor-pointer text-sm font-medium text-esper">Aide-mémoire à lire</summary>
            <ul class="mt-3 list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-ink-700">
              @for (line of m.module.memo; track $index) {
                <li>{{ line }}</li>
              }
            </ul>
          </details>
        </li>
      }
    </ol>

    <p class="hint">
      La progression est mémorisée dans ce navigateur, sur cet appareil. Pendant une visite : flèches gauche et droite ou Entrée pour changer d’étape, Échap pour quitter.
    </p>
  `,
})
export class AdminFormationComponent {
  readonly tour = inject(TourService);

  readonly icPlay = Play;
  readonly icRestart = RotateCcw;
  readonly icClock = Clock;
  readonly icDone = Check;

  readonly rows = computed(() =>
    this.tour.modules.map((module) => ({
      module,
      seen: this.tour.seenCount(module.id),
      total: module.steps.length,
      status: this.tour.status(module.id),
    })),
  );

  readonly overall = computed(() => {
    const seen = this.rows().reduce((n, r) => n + r.seen, 0);
    const total = this.rows().reduce((n, r) => n + r.total, 0);
    return { seen, total, percent: total ? (seen / total) * 100 : 0 };
  });
}
