import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { Copy, Download, FilePlus2, Lock, LockOpen, LucideAngularModule } from 'lucide-angular';

import { AdminContest, AdminContestExport } from '../../core/models/esper.models';
import { AdminApiService, filenameFrom, saveBlob } from '../../core/services/admin-api.service';
import { formatDateTimeShort } from '../../core/utils/format';
import { adminError } from './admin-ui';
import { ConfirmDialogComponent } from './confirm-dialog.component';

/** Empreinte SHA-256 (hexadécimal) d'un fichier, calculée dans le navigateur ; `null` si indisponible. */
async function sha256Hex(blob: Blob): Promise<string | null> {
  try {
    const digest = await crypto.subtle.digest('SHA-256', await blob.arrayBuffer());
    return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
  } catch {
    return null;
  }
}

/**
 * Tirage : clôture / réouverture du concours et exports CSV des participations
 * actives remis au commissaire de justice, chacun avec son empreinte SHA-256.
 */
@Component({
  selector: 'app-admin-contest-draw',
  standalone: true,
  imports: [LucideAngularModule, ConfirmDialogComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (notice()) {
      <p class="alert-success mb-4" role="status">{{ notice() }}</p>
    }
    @if (error()) {
      <p class="alert-error mb-4" role="alert">{{ error() }}</p>
    }

    <section data-tour="draw-close" class="card mb-5 p-5">
      <h2 class="mb-3">Clôture</h2>
      @if (contestError()) {
        <div class="alert-error flex flex-wrap items-center justify-between gap-3" role="alert">
          <span>{{ contestError() }}</span>
          <button type="button" class="btn-secondary btn-sm" (click)="loadContest()">Réessayer</button>
        </div>
      } @else if (!contest()) {
        <div aria-busy="true">
          <p class="sr-only" role="status">Chargement…</p>
          <div class="flex flex-wrap items-center justify-between gap-4" aria-hidden="true">
            <div class="min-w-0 flex-1 basis-64">
              <div class="skeleton h-5 w-16"></div>
              <div class="mt-2 flex h-5 items-center"><div class="skeleton h-3.5 w-80 max-w-full"></div></div>
              <div class="mt-1 flex h-4 items-center"><div class="skeleton h-3 w-96 max-w-full"></div></div>
            </div>
            <div class="skeleton h-9 w-48"></div>
          </div>
        </div>
      } @else {
        @let c = contest()!;
        <div class="flex flex-wrap items-center justify-between gap-4">
          <div class="min-w-0 text-sm">
            <p>
              <span [class]="c.closedAt ? 'badge-ink' : 'badge-go'">{{ c.closedAt ? 'Clos' : 'Ouvert' }}</span>
              @if (c.closedAt) {
                <span class="ml-2">depuis le {{ date(c.closedAt) }}</span>
              }
            </p>
            <p class="mt-2 text-ink-600">
              {{ count(c.activeEntries) }} participation(s) active(s), {{ count(c.cancelledEntries) }} annulée(s), {{ count(c.participants) }} participant(s).
            </p>
            <p class="mt-1 text-xs text-ink-500">
              {{ c.closedAt
                ? 'Plus aucune participation n’est attribuée. Générez l’export à remettre au commissaire de justice.'
                : 'Clôturez le concours avant de générer l’export du tirage : la liste des participations doit être figée.' }}
            </p>
          </div>
          @if (c.closedAt) {
            <button data-tour="draw-close-button" type="button" class="btn-secondary btn-sm" (click)="confirm.set('reopen')">
              <lucide-icon [img]="icOpen" [size]="16" aria-hidden="true" /> Rouvrir le concours
            </button>
          } @else {
            <button data-tour="draw-close-button" type="button" class="btn-danger btn-sm" (click)="confirm.set('close')">
              <lucide-icon [img]="icLock" [size]="16" aria-hidden="true" /> Clôturer le concours
            </button>
          }
        </div>
      }
    </section>

    <section>
      <div class="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h2>Exports du tirage</h2>
        <button data-tour="draw-generate" type="button" class="btn-primary btn-sm" (click)="askGenerate()" [disabled]="generating()">
          <lucide-icon [img]="icNew" [size]="16" aria-hidden="true" /> {{ generating() ? 'Génération…' : 'Générer un export' }}
        </button>
      </div>
      <p class="mb-3 text-xs text-ink-500">
        Fichier CSV des participations actives. L’empreinte SHA-256 permet au commissaire de justice de vérifier que le fichier reçu n’a pas été modifié.
      </p>

      @if (loading() && !exports().length) {
        <div aria-busy="true">
          <p class="sr-only" role="status">Chargement…</p>
          <div class="space-y-3" aria-hidden="true">
            @for (i of [0, 1]; track i) {
              <div class="card p-4">
                <div class="flex flex-wrap items-start justify-between gap-3">
                  <div class="min-w-0 space-y-2 py-0.5">
                    <div class="skeleton h-4 w-56 max-w-full"></div>
                    <div class="skeleton h-3 w-72 max-w-full"></div>
                  </div>
                  <div class="skeleton h-9 w-36"></div>
                </div>
                <div class="mt-3 border-t border-line pt-3">
                  <div class="skeleton h-3 w-28"></div>
                  <div class="mt-2 flex flex-wrap items-center gap-2">
                    <div class="skeleton h-4 w-[420px] max-w-full"></div>
                    <div class="skeleton h-9 w-24"></div>
                  </div>
                </div>
              </div>
            }
          </div>
        </div>
      } @else if (loadFailed() && !exports().length) {
        <div class="card px-5 py-10 text-center text-sm text-ink-500">
          Liste indisponible. <button type="button" class="ml-1 underline" (click)="loadExports()">Réessayer</button>
        </div>
      } @else if (!exports().length) {
        <div data-tour="draw-empty" class="card px-5 py-10 text-center text-sm text-ink-500">Aucun export généré pour le moment.</div>
      } @else {
        <ul class="space-y-3">
          @for (x of exports(); track x.id) {
            <li data-tour="draw-export" class="card p-4">
              <div class="flex flex-wrap items-start justify-between gap-3">
                <div class="min-w-0 text-sm">
                  <p class="font-medium">{{ x.createdAt ? 'Export du ' + date(x.createdAt) : 'Export' }}</p>
                  <p class="text-xs text-ink-500">
                    @if (x.entriesCount !== null && x.entriesCount !== undefined) { {{ count(x.entriesCount) }} participation(s) }
                    @if (x.filename) { · <span class="break-all font-mono">{{ x.filename }}</span> }
                  </p>
                </div>
                <button data-tour="draw-download" type="button" class="btn-secondary btn-sm" (click)="download(x)" [disabled]="downloading() === x.id">
                  <lucide-icon [img]="icDownload" [size]="16" aria-hidden="true" /> {{ downloading() === x.id ? 'Téléchargement…' : 'Télécharger' }}
                </button>
              </div>
              <div data-tour="draw-hash" class="mt-3 border-t border-line pt-3">
                <p class="text-xs text-ink-500">Empreinte SHA-256</p>
                <div class="mt-1 flex flex-wrap items-center gap-2">
                  <code class="min-w-0 select-all break-all text-xs">{{ x.sha256 }}</code>
                  <button type="button" class="btn-ghost btn-sm" (click)="copy(x)">
                    <lucide-icon [img]="icCopy" [size]="15" aria-hidden="true" /> {{ copied() === x.id ? 'Copiée' : 'Copier' }}
                    <span class="sr-only"> l’empreinte</span>
                  </button>
                </div>
                @if (checks()[x.id]; as check) {
                  <p class="mt-1 text-xs" [class]="check === 'ok' ? 'text-ink-600' : 'text-danger-600'" role="status">
                    {{ check === 'ok'
                      ? 'Fichier téléchargé : son empreinte correspond.'
                      : 'Attention : l’empreinte du fichier téléchargé ne correspond pas à celle enregistrée. Ne le transmettez pas.' }}
                  </p>
                }
              </div>
            </li>
          }
        </ul>
      }
    </section>

    <app-confirm-dialog
      [open]="confirm() === 'close'"
      title="Clôturer le concours ?"
      confirmLabel="Clôturer"
      [busy]="busy()"
      (confirm)="setClosed(true)"
      (cancel)="confirm.set(null)"
    >
      Plus aucune commande ne donnera de participation, même payée avant la date de fin.
      À faire une fois le concours terminé, avant de générer l’export remis au commissaire de justice.
    </app-confirm-dialog>

    <app-confirm-dialog
      [open]="confirm() === 'reopen'"
      title="Rouvrir le concours ?"
      confirmLabel="Rouvrir"
      [busy]="busy()"
      (confirm)="setClosed(false)"
      (cancel)="confirm.set(null)"
    >
      Les commandes payées pendant la période du concours donneront de nouveau des participations.
      <strong class="font-medium">Les exports déjà générés ne seront plus à jour</strong> : ne rouvrez pas un concours dont l’export a été remis pour le tirage.
    </app-confirm-dialog>

    <app-confirm-dialog
      [open]="confirm() === 'export'"
      title="Générer l’export sans clôturer ?"
      confirmLabel="Générer quand même"
      [danger]="false"
      (confirm)="generate()"
      (cancel)="confirm.set(null)"
    >
      Le concours n’est pas clos : de nouvelles participations peuvent encore être attribuées et cet export ne serait alors plus complet.
      Pour le tirage, clôturez d’abord le concours.
    </app-confirm-dialog>
  `,
})
export class AdminContestDrawComponent {
  private readonly api = inject(AdminApiService);

  readonly icLock = Lock;
  readonly icOpen = LockOpen;
  readonly icNew = FilePlus2;
  readonly icDownload = Download;
  readonly icCopy = Copy;
  readonly date = formatDateTimeShort;

  readonly contest = signal<AdminContest | null>(null);
  readonly contestError = signal<string | null>(null);
  readonly exports = signal<AdminContestExport[]>([]);
  readonly loading = signal(true);
  readonly loadFailed = signal(false);
  readonly error = signal<string | null>(null);
  readonly notice = signal<string | null>(null);
  readonly confirm = signal<'close' | 'reopen' | 'export' | null>(null);
  readonly busy = signal(false);
  readonly generating = signal(false);
  readonly downloading = signal<string | null>(null);
  readonly copied = signal<string | null>(null);
  /** Résultat de la vérification d'empreinte des fichiers téléchargés, par export. */
  readonly checks = signal<Record<string, 'ok' | 'mismatch'>>({});

  constructor() {
    this.loadContest();
    this.loadExports();
  }

  count(n: number | null | undefined): string {
    return (n ?? 0).toLocaleString('fr-FR');
  }

  loadContest(): void {
    this.contestError.set(null);
    this.api.contest().subscribe({
      next: (c) => this.contest.set(c),
      error: (err: unknown) => this.contestError.set(adminError(err, 'État du concours indisponible.')),
    });
  }

  loadExports(): void {
    this.loading.set(true);
    this.loadFailed.set(false);
    this.api.contestExports().subscribe({
      next: (list) => {
        this.exports.set([...(list ?? [])].sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? '')));
        this.loading.set(false);
      },
      error: (err: unknown) => {
        this.loading.set(false);
        this.loadFailed.set(true);
        this.error.set(adminError(err, 'Chargement des exports impossible.'));
      },
    });
  }

  setClosed(closed: boolean): void {
    this.busy.set(true);
    this.error.set(null);
    this.notice.set(null);
    (closed ? this.api.closeContest() : this.api.reopenContest()).subscribe({
      next: () => {
        this.busy.set(false);
        this.confirm.set(null);
        this.notice.set(closed ? 'Concours clôturé.' : 'Concours rouvert.');
        this.loadContest();
      },
      error: (err: unknown) => {
        this.busy.set(false);
        this.confirm.set(null);
        this.error.set(adminError(err, closed ? 'Clôture impossible.' : 'Réouverture impossible.'));
      },
    });
  }

  /** Un export généré concours ouvert n'est pas figé : confirmation préalable. */
  askGenerate(): void {
    if (this.contest() && !this.contest()?.closedAt) {
      this.confirm.set('export');
    } else {
      this.generate();
    }
  }

  generate(): void {
    this.confirm.set(null);
    this.generating.set(true);
    this.error.set(null);
    this.notice.set(null);
    this.api.createContestExport().subscribe({
      next: () => {
        this.generating.set(false);
        this.notice.set('Export généré. Téléchargez-le depuis la liste ci-dessous.');
        this.loadExports();
      },
      error: (err: unknown) => {
        this.generating.set(false);
        this.error.set(adminError(err, 'Génération de l’export impossible.'));
      },
    });
  }

  download(x: AdminContestExport): void {
    this.downloading.set(x.id);
    this.error.set(null);
    this.api.downloadContestExport(x.id).subscribe({
      next: (res) => {
        this.downloading.set(null);
        const blob = res.body;
        if (!blob) {
          this.error.set('Le fichier reçu est vide.');
          return;
        }
        saveBlob(blob, filenameFrom(res, x.filename || 'esper-concours-participations.csv'));
        void sha256Hex(blob).then((hash) => {
          const expected = (x.sha256 ?? '').trim().toLowerCase();
          if (hash && expected) {
            this.checks.update((checks) => ({ ...checks, [x.id]: hash === expected ? 'ok' : 'mismatch' }));
          }
        });
      },
      error: (err: unknown) => {
        this.downloading.set(null);
        // Réponse d'erreur reçue sous forme de Blob : le détail JSON n'est pas lisible directement.
        this.error.set(adminError(err, 'Téléchargement impossible.'));
      },
    });
  }

  copy(x: AdminContestExport): void {
    const done = () => {
      this.copied.set(x.id);
      setTimeout(() => this.copied.update((id) => (id === x.id ? null : id)), 2000);
    };
    const failed = () => this.error.set('Copie impossible : sélectionnez l’empreinte et copiez-la manuellement.');
    if (!navigator.clipboard) {
      failed();
      return;
    }
    navigator.clipboard.writeText(x.sha256).then(done, failed);
  }
}
