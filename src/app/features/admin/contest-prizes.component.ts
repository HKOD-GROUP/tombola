import { ChangeDetectionStrategy, Component, ElementRef, inject, signal, viewChild } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { LucideAngularModule, Pencil, Plus, Trash2 } from 'lucide-angular';

import { AdminContestPrize, AdminContestPrizeInput } from '../../core/models/esper.models';
import { AdminApiService } from '../../core/services/admin-api.service';
import { formatEuros } from '../../core/utils/format';
import { adminError, centsToEurosInput, eurosToCents, eurosValidator, integerValidator } from './admin-ui';
import { ConfirmDialogComponent } from './confirm-dialog.component';
import { FieldErrorComponent } from './field-error.component';
import { ImageFieldComponent } from './image-field.component';

/** Lots du concours : création, modification, suppression, et saisie du numéro gagnant après le tirage. */
@Component({
  selector: 'app-admin-contest-prizes',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, LucideAngularModule, FieldErrorComponent, ConfirmDialogComponent, ImageFieldComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mb-4 flex flex-wrap items-center justify-between gap-3">
      <h2>Lots</h2>
      @if (!editing()) {
        <button data-tour="prizes-new" type="button" class="btn-primary btn-sm" (click)="startCreate()">
          <lucide-icon [img]="icPlus" [size]="16" aria-hidden="true" /> Nouveau lot
        </button>
      }
    </div>

    @if (notice()) {
      <p class="alert-success mb-4" role="status">{{ notice() }}</p>
    }
    @if (error()) {
      <p class="alert-error mb-4" role="alert">{{ error() }}</p>
    }

    @if (editing(); as mode) {
      <form data-tour="prizes-form" #formEl class="card mb-5 grid gap-4 p-5 sm:grid-cols-4" [formGroup]="form" (ngSubmit)="save()" novalidate>
        <h2 class="sm:col-span-4">{{ mode === 'new' ? 'Nouveau lot' : 'Modifier « ' + mode.title + ' »' }}</h2>
        <div>
          <label class="label" for="prize-rank">Rang</label>
          <input id="prize-rank" type="number" min="1" step="1" inputmode="numeric" class="input" formControlName="rank" />
          <app-field-error [control]="form.controls.rank" [messages]="{ required: 'Le rang est obligatoire.', min: 'Le rang commence à 1.' }" />
          <p class="hint">1 = premier lot.</p>
        </div>
        <div class="sm:col-span-2">
          <label class="label" for="prize-title">Intitulé</label>
          <input id="prize-title" class="input" formControlName="title" autocomplete="off" />
          <app-field-error [control]="form.controls.title" [messages]="{ required: 'L’intitulé est obligatoire.' }" />
        </div>
        <div>
          <label class="label" for="prize-value">Valeur (€)</label>
          <input id="prize-value" class="input" inputmode="decimal" formControlName="value" autocomplete="off" placeholder="non précisée" />
          <app-field-error [control]="form.controls.value" />
        </div>
        <div class="sm:col-span-4">
          <label class="label" for="prize-description">Description</label>
          <textarea id="prize-description" class="input" formControlName="description"></textarea>
          <app-field-error [control]="form.controls.description" />
        </div>
        <div data-tour="prize-image" class="sm:col-span-4">
          <app-image-field label="Visuel" hint="JPEG, PNG ou WebP, 5 Mo maximum." [url]="imageUrl()" (urlChange)="imageUrl.set($event)" />
        </div>
        <div class="flex flex-wrap gap-2 sm:col-span-4">
          <button type="submit" class="btn-primary btn-sm" [disabled]="saving()">{{ saving() ? 'Enregistrement…' : 'Enregistrer' }}</button>
          <button data-tour="prizes-cancel" type="button" class="btn-ghost btn-sm" [disabled]="saving()" (click)="editing.set(null)">Annuler</button>
        </div>
      </form>
    }

    @if (loading() && !prizes().length) {
      <div aria-busy="true">
        <p class="sr-only" role="status">Chargement…</p>
        <div class="space-y-3" aria-hidden="true">
          @for (i of [0, 1, 2]; track i) {
            <div class="card p-4">
              <div class="flex items-start gap-3">
                <div class="skeleton h-16 w-16 shrink-0"></div>
                <div class="min-w-0 flex-1 space-y-2 py-0.5">
                  <div class="skeleton h-3 w-28"></div>
                  <div class="skeleton h-4 max-w-full" [style.width.px]="210 - i * 36"></div>
                  <div class="skeleton h-3 w-3/4"></div>
                </div>
                <div class="flex shrink-0 gap-1">
                  <div class="skeleton h-9 w-9"></div>
                  <div class="skeleton h-9 w-9"></div>
                </div>
              </div>
              <div class="mt-3 border-t border-line pt-3">
                <div class="skeleton mb-1.5 h-4 w-32"></div>
                <div class="flex flex-wrap items-center gap-2">
                  <div class="skeleton h-[42px] w-44 sm:h-10"></div>
                  <div class="skeleton h-9 w-44"></div>
                </div>
              </div>
            </div>
          }
        </div>
      </div>
    } @else if (loadFailed() && !prizes().length) {
      <div class="card px-5 py-10 text-center text-sm text-ink-500">
        Liste indisponible. <button type="button" class="ml-1 underline" (click)="load()">Réessayer</button>
      </div>
    } @else if (!prizes().length) {
      <div data-tour="prizes-empty" class="card px-5 py-10 text-center text-sm text-ink-500">Aucun lot pour le moment.</div>
    } @else {
      <ul data-tour="prizes-list" class="space-y-3">
        @for (p of prizes(); track p.id) {
          <li class="card p-4">
            <div data-tour="prizes-item" class="flex items-start gap-3">
              <div class="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden border border-line bg-mist">
                @if (p.imageUrl) {
                  <img [src]="p.imageUrl" alt="" class="h-full w-full object-cover" />
                } @else {
                  <span class="px-1 text-center text-[9px] uppercase tracking-[0.1em] text-ink-400">Sans visuel</span>
                }
              </div>
              <div class="min-w-0 flex-1">
                <p class="text-xs text-ink-500">Lot n° {{ p.rank }}@if (p.valueCents) { · valeur {{ euros(p.valueCents) }} }</p>
                <p class="font-medium">{{ p.title }}</p>
                @if (p.description) {
                  <p class="mt-0.5 line-clamp-2 text-xs text-ink-600">{{ p.description }}</p>
                }
              </div>
              <div class="shrink-0 whitespace-nowrap">
                <button type="button" class="icon-btn !h-9 !w-9" (click)="startEdit(p)" [attr.aria-label]="'Modifier ' + p.title" title="Modifier">
                  <lucide-icon [img]="icEdit" [size]="16" aria-hidden="true" />
                </button>
                <button type="button" class="icon-btn !h-9 !w-9 hover:!text-danger-600" (click)="toDelete.set(p)" [attr.aria-label]="'Supprimer ' + p.title" title="Supprimer">
                  <lucide-icon [img]="icTrash" [size]="16" aria-hidden="true" />
                </button>
              </div>
            </div>

            <form data-tour="prizes-winner" class="mt-3 border-t border-line pt-3" (submit)="$event.preventDefault(); saveWinner(p, winner.value)">
              <label class="label" [for]="'winner-' + p.id">Numéro gagnant</label>
              <div class="flex flex-wrap items-center gap-2">
                <input #winner [id]="'winner-' + p.id" class="input !w-44 font-mono uppercase" autocomplete="off" placeholder="ESP-T-000001" maxlength="20"
                  [value]="p.winningTicket ?? ''" [class.!border-danger-600]="winnerErrors()[p.id]"
                  [attr.aria-describedby]="winnerErrors()[p.id] ? 'winner-error-' + p.id : null" />
                <button type="submit" class="btn-secondary btn-sm" [disabled]="winnerBusy() === p.id">
                  {{ winnerBusy() === p.id ? 'Enregistrement…' : 'Enregistrer le numéro' }}
                </button>
                @if (p.winningTicket) {
                  <button type="button" class="btn-ghost btn-sm" [disabled]="winnerBusy() === p.id" (click)="toClear.set(p)">Effacer</button>
                  <span class="badge-go">Gagnant saisi</span>
                }
              </div>
              @if (winnerErrors()[p.id]; as message) {
                <p class="field-error" role="alert" [id]="'winner-error-' + p.id">{{ message }}</p>
              }
              @if (p.winner; as w) {
                <p class="mt-2 text-xs text-ink-600">
                  Gagnant : {{ w.firstName }} {{ w.lastName }}
                  @if (w.email) { · <span class="break-all">{{ w.email }}</span> }
                  @if (w.phone) { · {{ w.phone }} }
                  @if (w.orderId) { · <a [routerLink]="['/admin/commandes', w.orderId]" class="font-mono">{{ w.orderReference || 'commande' }}</a> }
                </p>
                @if (w.status === 'CANCELLED') {
                  <p class="field-error" role="alert">Cette participation a été annulée depuis la saisie : le numéro gagnant est à revoir.</p>
                }
              }
            </form>
          </li>
        }
      </ul>
      <p class="hint">Le numéro gagnant doit être une participation active. Il n’apparaît sur la boutique que si la publication des gagnants est cochée dans les réglages du concours.</p>
    }

    <app-confirm-dialog
      [open]="!!toDelete()"
      title="Supprimer ce lot ?"
      confirmLabel="Supprimer"
      [busy]="deleting()"
      (confirm)="remove()"
      (cancel)="toDelete.set(null)"
    >
      Le lot « {{ toDelete()?.title }} » sera retiré du concours.
      @if (toDelete()?.winningTicket) {
        Son numéro gagnant ({{ toDelete()?.winningTicket }}) sera perdu.
      }
    </app-confirm-dialog>

    <app-confirm-dialog
      [open]="!!toClear()"
      title="Effacer le numéro gagnant ?"
      confirmLabel="Effacer"
      [busy]="winnerBusy() !== null"
      (confirm)="clearWinner()"
      (cancel)="toClear.set(null)"
    >
      Le numéro {{ toClear()?.winningTicket }} ne sera plus associé au lot « {{ toClear()?.title }} ».
    </app-confirm-dialog>
  `,
})
export class AdminContestPrizesComponent {
  private readonly api = inject(AdminApiService);
  private readonly formEl = viewChild<ElementRef<HTMLFormElement>>('formEl');

  readonly icPlus = Plus;
  readonly icEdit = Pencil;
  readonly icTrash = Trash2;
  readonly euros = (c: number) => formatEuros(c, true);

  readonly form = inject(FormBuilder).nonNullable.group({
    rank: [1 as number | null, [Validators.required, Validators.min(1), integerValidator]],
    title: ['', [Validators.required, Validators.maxLength(200)]],
    description: ['', Validators.maxLength(5000)],
    value: ['', eurosValidator],
  });
  readonly imageUrl = signal<string | null>(null);

  readonly prizes = signal<AdminContestPrize[]>([]);
  readonly loading = signal(true);
  readonly loadFailed = signal(false);
  readonly error = signal<string | null>(null);
  readonly notice = signal<string | null>(null);
  readonly editing = signal<AdminContestPrize | 'new' | null>(null);
  readonly saving = signal(false);
  readonly toDelete = signal<AdminContestPrize | null>(null);
  readonly deleting = signal(false);
  readonly toClear = signal<AdminContestPrize | null>(null);
  readonly winnerBusy = signal<string | null>(null);
  /** Erreur du back par lot (numéro inconnu, participation annulée…). */
  readonly winnerErrors = signal<Record<string, string>>({});

  constructor() {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.loadFailed.set(false);
    this.api.contestPrizes().subscribe({
      next: (list) => {
        this.prizes.set([...(list ?? [])].sort((a, b) => a.rank - b.rank));
        this.loading.set(false);
      },
      error: (err: unknown) => {
        this.loading.set(false);
        this.loadFailed.set(true);
        this.error.set(adminError(err, 'Chargement des lots impossible.'));
      },
    });
  }

  /* ---------- Édition ---------- */

  startCreate(): void {
    this.error.set(null);
    const nextRank = this.prizes().reduce((max, p) => Math.max(max, p.rank), 0) + 1;
    this.form.reset({ rank: nextRank, title: '', description: '', value: '' });
    this.imageUrl.set(null);
    this.open('new');
  }

  startEdit(p: AdminContestPrize): void {
    this.form.reset({ rank: p.rank, title: p.title, description: p.description ?? '', value: centsToEurosInput(p.valueCents) });
    this.imageUrl.set(p.imageUrl || null);
    this.open(p);
  }

  private open(mode: AdminContestPrize | 'new'): void {
    this.error.set(null);
    this.notice.set(null);
    this.editing.set(mode);
    setTimeout(() => {
      const el = this.formEl()?.nativeElement;
      el?.scrollIntoView({ block: 'nearest' });
      el?.querySelector<HTMLInputElement>('input')?.focus();
    });
  }

  save(): void {
    const mode = this.editing();
    if (!mode) {
      return;
    }
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    const body: AdminContestPrizeInput = {
      rank: Number(v.rank),
      title: v.title.trim(),
      description: v.description.trim() || null,
      imageUrl: this.imageUrl(),
      valueCents: eurosToCents(v.value) || null,
    };
    this.saving.set(true);
    this.error.set(null);
    (mode === 'new' ? this.api.createContestPrize(body) : this.api.updateContestPrize(mode.id, body)).subscribe({
      next: () => {
        this.saving.set(false);
        this.editing.set(null);
        this.notice.set(mode === 'new' ? `Lot « ${body.title} » créé.` : `Lot « ${body.title} » enregistré.`);
        this.load();
      },
      error: (err: unknown) => {
        this.saving.set(false);
        this.error.set(adminError(err, 'Enregistrement impossible.'));
      },
    });
  }

  remove(): void {
    const prize = this.toDelete();
    if (!prize) {
      return;
    }
    this.deleting.set(true);
    this.error.set(null);
    this.api.deleteContestPrize(prize.id).subscribe({
      next: () => {
        this.deleting.set(false);
        this.toDelete.set(null);
        const current = this.editing();
        if (current && current !== 'new' && current.id === prize.id) {
          this.editing.set(null);
        }
        this.notice.set(`Lot « ${prize.title} » supprimé.`);
        this.prizes.update((list) => list.filter((p) => p.id !== prize.id));
      },
      error: (err: unknown) => {
        this.deleting.set(false);
        this.toDelete.set(null);
        this.error.set(adminError(err, 'Suppression impossible.'));
      },
    });
  }

  /* ---------- Numéro gagnant ---------- */

  saveWinner(prize: AdminContestPrize, raw: string): void {
    const ticket = raw.trim().toUpperCase();
    if (!ticket) {
      if (prize.winningTicket) {
        this.toClear.set(prize);
      } else {
        this.setWinnerError(prize.id, 'Saisissez un numéro de participation (exemple : ESP-T-000001).');
      }
      return;
    }
    this.sendWinner(prize, ticket);
  }

  clearWinner(): void {
    const prize = this.toClear();
    if (prize) {
      this.sendWinner(prize, null);
    }
  }

  private sendWinner(prize: AdminContestPrize, ticket: string | null): void {
    this.winnerBusy.set(prize.id);
    this.setWinnerError(prize.id, null);
    this.notice.set(null);
    this.api.setContestWinner(prize.id, ticket).subscribe({
      next: () => {
        this.winnerBusy.set(null);
        this.toClear.set(null);
        this.prizes.update((list) => list.map((p) => (p.id === prize.id ? { ...p, winningTicket: ticket, winner: null } : p)));
        // Rechargement pour obtenir la fiche du gagnant renvoyée par le back.
        this.load();
        this.notice.set(ticket ? `Numéro gagnant ${ticket} enregistré pour « ${prize.title} ».` : `Numéro gagnant effacé pour « ${prize.title} ».`);
      },
      error: (err: unknown) => {
        this.winnerBusy.set(null);
        this.toClear.set(null);
        this.setWinnerError(prize.id, adminError(err, 'Numéro refusé.'));
      },
    });
  }

  private setWinnerError(prizeId: string, message: string | null): void {
    this.winnerErrors.update((errors) => {
      const next = { ...errors };
      if (message) {
        next[prizeId] = message;
      } else {
        delete next[prizeId];
      }
      return next;
    });
  }
}
