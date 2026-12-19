import { ChangeDetectionStrategy, Component, DestroyRef, afterNextRender, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { OrderStatusResponse } from '../../core/models/esper.models';
import { CartService } from '../../core/services/cart.service';
import { OrderService } from '../../core/services/order.service';
import { ShopService } from '../../core/services/shop.service';
import { SiteContentService } from '../../core/services/site-content.service';
import { formatEuros } from '../../core/utils/format';
import { ContestEntriesNoteComponent } from '../contest/components/contest-entries.component';

const POLL_INTERVAL_MS = 2000;
const POLL_MAX_ATTEMPTS = 30;

type State = 'polling' | 'paid' | 'pending' | 'failed' | 'error' | 'missing';

/**
 * Retour de paiement : interroge `GET /public/orders/{ref}/status` toutes les
 * 2 s (30 essais) jusqu'a `PAID`, puis confirme la commande et vide le panier.
 */
@Component({
  selector: 'app-payment-success',
  standalone: true,
  imports: [RouterLink, ContestEntriesNoteComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="container-page flex min-h-[60vh] flex-col items-center justify-center py-16 text-center sm:py-24">
      <div class="w-full max-w-xl">
        @switch (state()) {
          @case ('polling') {
            <!-- Attente du statut : silhouette de la confirmation (emblème, titre, texte, rappel, boutons) -->
            <div aria-busy="true">
              <span class="skeleton mx-auto h-14 w-14" aria-hidden="true"></span>
              <div class="mt-8 flex h-4 items-center justify-center" aria-hidden="true"><span class="skeleton h-3 w-40"></span></div>
              <div role="status">
                <h1 class="mt-4 text-3xl font-normal sm:text-4xl">Confirmation de votre paiement…</h1>
                <p class="mt-5 font-light leading-[1.75] text-ink-700">Cela ne prend généralement que quelques secondes. Merci de ne pas fermer cette page.</p>
              </div>
              <div aria-hidden="true">
                <div class="mt-4 space-y-3">
                  <div class="skeleton-text mx-auto w-11/12"></div>
                  <div class="skeleton-text mx-auto w-2/3"></div>
                </div>
                <div class="skeleton mx-auto mt-8 h-20 w-full max-w-md"></div>
                <div class="mt-10 flex flex-wrap justify-center gap-3">
                  <span class="skeleton-btn !w-52"></span>
                  <span class="skeleton-btn !w-52"></span>
                </div>
              </div>
            </div>
          }
          @case ('paid') {
            @if (status(); as s) {
              <span class="esper-emblem esper-emblem-lg mx-auto block h-14 w-14 text-esper" aria-hidden="true"></span>
              <p class="eyebrow mt-8 !text-esper">Commande confirmée</p>
              <h1 class="mt-4 text-3xl font-normal sm:text-4xl">Merci pour votre commande</h1>
              <p class="mt-5 font-light leading-[1.75] text-ink-700">
                Votre commande <strong class="font-medium text-ink">{{ s.reference || reference() }}</strong>
                d’un montant de <strong class="font-medium text-ink">{{ formatEuros(s.totalCents) }}</strong> est enregistrée.
                @if (s.email) {
                  Un e-mail de confirmation vient d’être envoyé à <strong class="font-medium text-ink">{{ s.email }}</strong>.
                } @else {
                  Un e-mail de confirmation vient de vous être envoyé.
                }
              </p>
              <p class="mt-4 font-light leading-[1.75] text-ink-700">
                Nous préparons votre colis. Vous recevrez un second e-mail avec le numéro de suivi dès son expédition.
              </p>
              <p class="mx-auto mt-8 max-w-md bg-esper-50 px-5 py-4 text-sm leading-6 text-esper-800">
                {{ slogan() }}<br />
                {{ site.text('cart.engagement.text') }}
              </p>
              <!-- Rappel du jeu concours : masqué si désactivé ou sans participation -->
              <app-contest-entries-note
                class="mx-auto mt-5 max-w-md"
                [count]="s.entriesCount"
                hint="Vos numéros figurent dans l’e-mail de confirmation."
              />
              <div class="mt-10 flex flex-wrap justify-center gap-3">
                <a routerLink="/" class="btn-primary">Retour à l’accueil</a>
                <a routerLink="/mes-commandes" class="btn-secondary">Suivre ma commande</a>
              </div>
            }
          }
          @case ('pending') {
            <h1 class="text-2xl font-normal sm:text-3xl">Paiement en cours de confirmation</h1>
            <p class="mt-4 font-light leading-[1.75] text-ink-700">
              Votre banque met un peu plus de temps que prévu à confirmer le paiement de la commande
              <strong class="font-medium text-ink">{{ reference() }}</strong>. Dès qu’il sera validé, vous recevrez un e-mail de confirmation.
            </p>
            <div class="mt-10 flex flex-wrap justify-center gap-3">
              <button type="button" class="btn-primary" (click)="start()">Vérifier à nouveau</button>
              <a routerLink="/mes-commandes" class="btn-secondary">Suivre ma commande</a>
            </div>
          }
          @case ('failed') {
            <h1 class="text-2xl font-normal sm:text-3xl">Le paiement n’a pas abouti</h1>
            <p class="mt-4 font-light leading-[1.75] text-ink-700">
              Aucun montant n’a été débité. Vous pouvez réessayer avec la même carte ou un autre moyen de paiement.
            </p>
            <div class="mt-10 flex flex-wrap justify-center gap-3">
              @if (retryable()) {
                <a [routerLink]="['/commande/paiement', reference()]" class="btn-primary">Réessayer le paiement</a>
              }
              <a routerLink="/panier" class="btn-secondary">Retour au panier</a>
            </div>
          }
          @case ('missing') {
            <h1 class="text-2xl font-normal sm:text-3xl">Commande introuvable</h1>
            <p class="mt-4 font-light text-ink-700">Le lien ne contient pas de référence de commande valide.</p>
            <a routerLink="/mes-commandes" class="btn-secondary mt-10">Retrouver mes commandes</a>
          }
          @default {
            <h1 class="text-2xl font-normal sm:text-3xl">Statut momentanément indisponible</h1>
            <p class="mt-4 font-light leading-[1.75] text-ink-700">
              Nous n’arrivons pas à vérifier votre commande <strong class="font-medium text-ink">{{ reference() }}</strong> pour le moment.
              Si votre paiement a été accepté, vous recevrez un e-mail de confirmation.
            </p>
            <button type="button" class="btn-primary mt-10" (click)="start()">Réessayer</button>
          }
        }
      </div>
    </div>
  `,
})
export class PaymentSuccessComponent {
  /** `?ref=` */
  readonly ref = input<string | undefined>(undefined);
  /** Ajoute par le prestataire en cas de retour 3-D Secure. */
  readonly redirect_status = input<string | undefined>(undefined);

  private readonly orders = inject(OrderService);
  private readonly cart = inject(CartService);
  private readonly shopService = inject(ShopService);

  readonly formatEuros = formatEuros;
  readonly site = inject(SiteContentService);
  readonly slogan = () => this.shopService.view().slogan;
  readonly percent = () => this.shopService.view().associationPercent;

  readonly state = signal<State>('polling');
  readonly status = signal<OrderStatusResponse | null>(null);
  readonly reference = () => this.ref() ?? '';
  /** Paiement refusé mais commande encore en attente : on peut retenter. */
  readonly retryable = () => {
    const status = this.status()?.status;
    return !status || status === 'PENDING_PAYMENT';
  };

  private timer: ReturnType<typeof setTimeout> | null = null;
  private attempts = 0;

  constructor() {
    this.shopService.load().subscribe();
    const destroyRef = inject(DestroyRef);
    destroyRef.onDestroy(() => this.stop());
    afterNextRender(() => {
      if (!this.reference()) {
        this.state.set('missing');
        return;
      }
      if (this.redirect_status() === 'failed') {
        this.state.set('failed');
        return;
      }
      this.start();
    });
  }

  start(): void {
    this.stop();
    this.attempts = 0;
    this.state.set('polling');
    this.poll();
  }

  private poll(): void {
    this.attempts++;
    this.orders.status(this.reference()).subscribe({
      next: (s) => {
        this.status.set(s);
        if (s.status === 'PAID') {
          this.state.set('paid');
          this.cart.clear();
          this.cart.setPendingOrder(null);
          return;
        }
        if (s.status === 'EXPIRED' || s.status === 'CANCELLED' || s.status === 'REFUNDED') {
          this.state.set('failed');
          return;
        }
        this.next();
      },
      error: (err: { status?: number }) => {
        // Référence inconnue : inutile de réessayer pendant une minute.
        if (err?.status === 404) {
          this.state.set('missing');
          return;
        }
        this.next(true);
      },
    });
  }

  private next(failed = false): void {
    if (this.attempts >= POLL_MAX_ATTEMPTS) {
      this.state.set(failed ? 'error' : 'pending');
      return;
    }
    this.timer = setTimeout(() => this.poll(), POLL_INTERVAL_MS);
  }

  private stop(): void {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }
}
