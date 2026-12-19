import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

/** Écran Concours : titre et onglets (réglages, lots, participations, tirage), un sous-écran par route. */
@Component({
  selector: 'app-admin-contest-shell',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1 class="mb-1">Jeu-concours</h1>
    <p class="mb-4 text-sm text-ink-500">Chaque commande payée pendant le concours donne des participations, selon le barème réglé ici.</p>

    <nav data-tour="contest-tabs" class="mb-5 flex gap-1 overflow-x-auto border-b border-line" aria-label="Jeu-concours">
      @for (tab of tabs; track tab.path) {
        <a
          [routerLink]="tab.path"
          routerLinkActive="!border-esper !text-ink font-medium"
          [routerLinkActiveOptions]="{ exact: tab.exact }"
          ariaCurrentWhenActive="page"
          class="-mb-px shrink-0 border-b-2 border-transparent px-3 py-2.5 text-sm text-ink-600 no-underline hover:text-ink"
        >
          {{ tab.label }}
        </a>
      }
    </nav>

    <router-outlet />
  `,
})
export class AdminContestShellComponent {
  readonly tabs = [
    { path: '/admin/concours', label: 'Réglages', exact: true },
    { path: '/admin/concours/lots', label: 'Lots', exact: false },
    { path: '/admin/concours/participations', label: 'Participations', exact: false },
    { path: '/admin/concours/tirage', label: 'Tirage', exact: false },
  ];
}
