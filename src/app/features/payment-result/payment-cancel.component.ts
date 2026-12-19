import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';

/** Paiement abandonné (`/paiement/annule?ref=`) : rien n'est débité, le panier est conservé. */
@Component({
  selector: 'app-payment-cancel',
  standalone: true,
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="container-page flex min-h-[60vh] flex-col items-center justify-center py-16 text-center sm:py-24">
      <div class="w-full max-w-xl">
        <h1 class="text-2xl font-normal sm:text-3xl">Paiement interrompu</h1>
        <p class="mt-4 font-light leading-[1.75] text-ink-700">
          Aucun montant n’a été débité.
          @if (ref()) {
            Votre commande <strong class="font-medium text-ink">{{ ref() }}</strong> reste réservée pendant une durée limitée : vous pouvez
            reprendre le paiement, ou modifier votre panier et repasser commande.
          } @else {
            Votre panier est conservé : vous pouvez le modifier et repasser commande quand vous le souhaitez.
          }
        </p>
        <div class="mt-10 flex flex-wrap justify-center gap-3">
          @if (ref()) {
            <a [routerLink]="['/commande/paiement', ref()]" class="btn-primary">Reprendre le paiement</a>
          }
          <a routerLink="/panier" class="btn-secondary">Retour au panier</a>
        </div>
      </div>
    </div>
  `,
})
export class PaymentCancelComponent {
  /** `?ref=` */
  readonly ref = input<string | undefined>(undefined);
}
