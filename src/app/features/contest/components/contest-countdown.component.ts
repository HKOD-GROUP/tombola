import { ChangeDetectionStrategy, Component, DestroyRef, afterNextRender, computed, inject, input, output, signal } from '@angular/core';

/**
 * Compte à rebours discret vers une échéance du concours (« Clôture dans
 * 12 j 04 h 32 min 10 s »). L'horloge ne tourne que dans le navigateur : rien
 * n'est rendu côté serveur ni une fois l'échéance passée. `elapsed` est émis
 * une fois quand l'échéance est atteinte pendant l'affichage.
 */
@Component({
  selector: 'app-contest-countdown',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (parts(); as p) {
      <p class="text-sm font-light text-ink-600" role="timer" [attr.aria-label]="ariaLabel()">
        <span aria-hidden="true">
          {{ label() }}
          <span class="ml-1 font-normal tabular-nums text-ink">{{ p.days }} j {{ p.hours }} h {{ p.minutes }} min {{ p.seconds }} s</span>
        </span>
      </p>
    }
  `,
  host: { class: 'block' },
})
export class ContestCountdownComponent {
  /** Échéance, ISO-8601. */
  readonly target = input<string | null | undefined>(null);
  /** « Ouverture dans », « Clôture dans »… */
  readonly label = input('');
  readonly elapsed = output<void>();

  /** `null` tant que l'horloge du navigateur n'a pas démarré. */
  private readonly now = signal<number | null>(null);
  private wasRunning = false;

  private readonly remainingMs = computed<number | null>(() => {
    const now = this.now();
    const target = this.target();
    const time = target ? new Date(target).getTime() : NaN;
    return now === null || Number.isNaN(time) ? null : time - now;
  });

  readonly parts = computed(() => {
    const ms = this.remainingMs();
    if (ms === null || ms <= 0) {
      return null;
    }
    const s = Math.floor(ms / 1000);
    const pad = (n: number) => String(n).padStart(2, '0');
    return {
      days: Math.floor(s / 86400),
      hours: pad(Math.floor((s % 86400) / 3600)),
      minutes: pad(Math.floor((s % 3600) / 60)),
      seconds: pad(s % 60),
    };
  });

  /** Lu par les lecteurs d'écran : sans les secondes, pour ne pas être réannoncé en boucle. */
  readonly ariaLabel = computed(() => {
    const p = this.parts();
    return p ? `${this.label()} ${p.days} jours, ${Number(p.hours)} heures et ${Number(p.minutes)} minutes` : null;
  });

  constructor() {
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      this.tick();
      const id = setInterval(() => this.tick(), 1000);
      destroyRef.onDestroy(() => clearInterval(id));
    });
  }

  private tick(): void {
    this.now.set(Date.now());
    const ms = this.remainingMs();
    if (ms === null) {
      return;
    }
    if (ms > 0) {
      this.wasRunning = true;
    } else if (this.wasRunning) {
      this.wasRunning = false;
      this.elapsed.emit();
    }
  }
}
