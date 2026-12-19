import { ChangeDetectionStrategy, Component, afterNextRender, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { MyOrders, OrderView } from '../../core/models/esper.models';
import { OrderService } from '../../core/services/order.service';
import { parseApiError } from '../../core/utils/api-error';
import { formatDateLong, formatEuros, plural } from '../../core/utils/format';
import { VisualComponent } from '../../shared/components/visual.component';
import { ContestEntriesListComponent } from '../contest/components/contest-entries.component';

type State = 'loading' | 'ready' | 'invalid' | 'error';

interface StatusBadge {
  label: string;
  css: string;
}

/**
 * Commandes de l'acheteur (`/mes-commandes/:token`, lien magique reçu par
 * e-mail) : liste, statut, détail des articles et suivi d'expédition.
 */
@Component({
  selector: 'app-my-orders',
  standalone: true,
  imports: [RouterLink, VisualComponent, ContestEntriesListComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="container-page pb-20 pt-14 sm:pb-28 sm:pt-24">
      <div class="mx-auto max-w-3xl">
        <p class="eyebrow !text-esper">Suivi de commande</p>
        <h1 class="mt-4 text-3xl font-normal sm:text-4xl">Mes commandes</h1>

        @switch (state()) {
          @case ('loading') {
            <div aria-busy="true">
              <div aria-hidden="true">
                <div class="mt-4 flex h-6 items-center"><span class="skeleton h-3.5 w-80 max-w-full"></span></div>
                <div class="mt-10 space-y-8">
                  @for (i of [0, 1]; track i) {
                    <div class="border border-line">
                      <div class="flex items-start justify-between gap-6 border-b border-line bg-ink-50 px-5 py-4 sm:px-7">
                        <div>
                          <div class="flex h-6 items-center"><span class="skeleton h-4 w-44"></span></div>
                          <div class="mt-0.5 flex h-5 items-center"><span class="skeleton h-3 w-36"></span></div>
                        </div>
                        <span class="skeleton h-6 w-24"></span>
                      </div>
                      <div class="px-5 py-5 sm:px-7">
                        <div class="mb-5 flex h-5 items-center"><span class="skeleton h-3.5 w-3/4"></span></div>
                        <div class="flex gap-4">
                          <div class="skeleton aspect-[3/4] w-14 shrink-0"></div>
                          <div class="min-w-0 flex-1">
                            <div class="flex h-5 items-center"><span class="skeleton h-3.5 w-1/2"></span></div>
                            <div class="mt-0.5 flex h-5 items-center"><span class="skeleton h-3 w-1/3"></span></div>
                            <div class="mt-0.5 flex h-5 items-center"><span class="skeleton h-3 w-20"></span></div>
                          </div>
                          <div class="flex h-5 shrink-0 items-center"><span class="skeleton h-3.5 w-14"></span></div>
                        </div>
                        <div class="mt-4 space-y-1.5 border-t border-line pt-4">
                          <div class="flex h-5 items-center justify-between gap-4"><span class="skeleton h-3.5 w-20"></span><span class="skeleton h-3.5 w-14"></span></div>
                          <div class="flex h-5 items-center justify-between gap-4"><span class="skeleton h-3.5 w-20"></span><span class="skeleton h-3.5 w-14"></span></div>
                          <div class="flex h-[30px] items-end justify-between gap-4"><span class="skeleton h-4 w-12"></span><span class="skeleton h-4 w-16"></span></div>
                        </div>
                      </div>
                    </div>
                  }
                </div>
              </div>
              <p class="sr-only" role="status">Chargement de vos commandes…</p>
            </div>
          }
          @case ('invalid') {
            <p class="mt-6 font-light leading-[1.75] text-ink-700">
              Ce lien a expiré ou n’est plus valide. Pour votre sécurité, les liens d’accès ont une durée de vie limitée.
            </p>
            <a routerLink="/mes-commandes" class="btn-primary mt-8">Recevoir un nouveau lien</a>
          }
          @case ('error') {
            <div class="alert-error mt-8" role="alert">{{ error() }}</div>
            <button type="button" class="btn-secondary mt-6" (click)="load()">Réessayer</button>
          }
          @default {
            @if (data(); as d) {
              <p class="mt-4 font-light text-ink-600">Commandes passées avec l’adresse <span class="text-ink">{{ d.email }}</span>.</p>

              @if (!d.orders.length) {
                <div class="mt-10 border-t border-line pt-10">
                  <p class="font-light text-ink-700">Aucune commande n’est associée à cette adresse pour le moment.</p>
                  <a routerLink="/" class="btn-secondary mt-8">Découvrir la collection</a>
                </div>
              } @else {
                <ul class="mt-10 space-y-8">
                  @for (order of d.orders; track order.reference) {
                    @let badge = badgeOf(order);
                    <li class="border border-line">
                      <div class="flex flex-wrap items-start justify-between gap-x-6 gap-y-3 border-b border-line bg-ink-50 px-5 py-4 sm:px-7">
                        <div>
                          <h2 class="text-base font-medium">Commande {{ order.reference }}</h2>
                          <p class="mt-0.5 text-sm font-light text-ink-600">Passée le {{ formatDateLong(order.createdAt) }}</p>
                        </div>
                        <span [class]="badge.css">{{ badge.label }}</span>
                      </div>

                      <div class="px-5 py-5 sm:px-7">
                        @if (order.status === 'PAID' && order.shippingStatus === 'SHIPPED') {
                          <div class="mb-5 bg-esper-50 px-4 py-3 text-sm text-esper-800">
                            Votre colis est en route.
                            @if (order.carrier || order.trackingNumber) {
                              <span class="mt-1 block">
                                @if (order.carrier) {
                                  Transporteur : <strong class="font-medium">{{ order.carrier }}</strong>
                                }
                                @if (order.carrier && order.trackingNumber) {
                                  ·
                                }
                                @if (order.trackingNumber) {
                                  Numéro de suivi : <strong class="select-all font-medium">{{ order.trackingNumber }}</strong>
                                }
                              </span>
                            }
                          </div>
                        } @else if (order.status === 'PAID') {
                          <p class="mb-5 text-sm font-light text-ink-600">
                            Votre commande est en cours de préparation. Vous recevrez un e-mail avec le numéro de suivi dès son expédition.
                          </p>
                        } @else if (order.status === 'PENDING_PAYMENT') {
                          <p class="mb-5 text-sm font-light text-ink-600">
                            Cette commande attend son paiement.
                            <a [routerLink]="['/commande/paiement', order.reference]">Reprendre le paiement</a>
                          </p>
                        }

                        <ul class="divide-y divide-line">
                          @for (line of order.lines; track $index) {
                            <li class="flex gap-4 py-3 first:pt-0">
                              <app-visual class="w-14 shrink-0" [src]="line.imageUrl" alt="" ratio="3 / 4" label="" />
                              <div class="min-w-0 flex-1 text-sm">
                                <p class="text-ink">{{ line.productName }}</p>
                                <p class="mt-0.5 font-light text-ink-500">{{ variantLabel(line.colorName, line.size) }}</p>
                                <p class="mt-0.5 font-light text-ink-500">Quantité : {{ line.quantity }}</p>
                              </div>
                              <p class="shrink-0 text-sm tabular-nums">{{ formatEuros(line.unitPriceCents * line.quantity) }}</p>
                            </li>
                          }
                        </ul>

                        <dl class="mt-4 space-y-1.5 border-t border-line pt-4 text-sm">
                          <div class="flex justify-between gap-4"><dt class="text-ink-600">Sous-total</dt><dd class="tabular-nums">{{ formatEuros(order.subtotalCents) }}</dd></div>
                          @if (order.discountCents > 0) {
                            <div class="flex justify-between gap-4 text-esper"><dt>Remise</dt><dd class="tabular-nums">−&nbsp;{{ formatEuros(order.discountCents) }}</dd></div>
                          }
                          <div class="flex justify-between gap-4">
                            <dt class="text-ink-600">Livraison</dt>
                            <dd class="tabular-nums">{{ order.shippingCents > 0 ? formatEuros(order.shippingCents) : 'Offerte' }}</dd>
                          </div>
                          <div class="flex justify-between gap-4 pt-1.5 text-base font-medium"><dt>Total</dt><dd class="tabular-nums">{{ formatEuros(order.totalCents) }}</dd></div>
                        </dl>

                        <!-- Numéros de participation au jeu concours : masqué si désactivé ou sans participation -->
                        <app-contest-entries-list class="mt-4" [entries]="order.entries" />
                      </div>
                    </li>
                  }
                </ul>
                <p class="mt-10 text-sm font-light text-ink-600">
                  {{ plural(d.orders.length, 'commande') }}. Une question ? <a routerLink="/contact">Contactez-nous</a> en indiquant la référence concernée.
                </p>
              }
            }
          }
        }
      </div>
    </div>
  `,
})
export class MyOrdersComponent {
  /** Paramètre de route `:token` (jeton du lien magique). */
  readonly token = input.required<string>();

  private readonly orders = inject(OrderService);

  readonly formatEuros = formatEuros;
  readonly formatDateLong = formatDateLong;
  readonly plural = plural;

  readonly state = signal<State>('loading');
  readonly data = signal<MyOrders | null>(null);
  readonly error = signal<string | null>(null);

  constructor() {
    // Page rendue dans le navigateur uniquement : le jeton ne transite pas par le rendu serveur.
    afterNextRender(() => this.load());
  }

  load(): void {
    this.state.set('loading');
    this.orders.me(this.token()).subscribe({
      next: (data) => {
        this.data.set({ email: data?.email ?? '', orders: Array.isArray(data?.orders) ? data.orders : [] });
        this.state.set('ready');
      },
      error: (err: unknown) => {
        const e = parseApiError(err, 'Vos commandes n’ont pas pu être chargées. Merci de réessayer.');
        if (e.code === 'ESPER_INVALID_TOKEN' || e.status === 401 || e.status === 403 || e.status === 404) {
          this.state.set('invalid');
          return;
        }
        this.error.set(e.message);
        this.state.set('error');
      },
    });
  }

  badgeOf(order: OrderView): StatusBadge {
    switch (order.status) {
      case 'PAID':
        return order.shippingStatus === 'SHIPPED' ? { label: 'Expédiée', css: 'badge-go' } : { label: 'En préparation', css: 'badge-dark' };
      case 'PENDING_PAYMENT':
        return { label: 'En attente de paiement', css: 'badge-todo' };
      case 'REFUNDED':
        return { label: 'Remboursée', css: 'badge-ink' };
      case 'CANCELLED':
        return { label: 'Annulée', css: 'badge-ink' };
      case 'EXPIRED':
        return { label: 'Expirée', css: 'badge-ink' };
      default:
        return { label: order.status, css: 'badge-ink' };
    }
  }

  variantLabel(color: string | null, size: string | null): string {
    return [color, size ? `Taille ${size}` : null].filter(Boolean).join(' · ');
  }
}
