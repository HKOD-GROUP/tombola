import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Loader2, LucideAngularModule } from 'lucide-angular';

import { OrderService } from '../../core/services/order.service';
import { parseApiError } from '../../core/utils/api-error';
import { EMAIL_PATTERN } from '../../core/utils/validators';

/**
 * Suivi de commande sans compte (`/mes-commandes`) : l'acheteur saisit son
 * e-mail et reçoit un lien magique. La réponse est identique que l'adresse
 * soit connue ou non.
 */
@Component({
  selector: 'app-request-link',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, LucideAngularModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="container-page pb-20 pt-14 sm:pb-28 sm:pt-24">
      <div class="mx-auto max-w-lg">
        <p class="eyebrow !text-esper">Suivi de commande</p>
        <h1 class="mt-4 text-3xl font-normal sm:text-4xl">Mes commandes</h1>

        @if (sent()) {
          <div class="alert-success mt-8" role="status">
            Si des commandes sont associées à <strong class="font-medium">{{ sentTo() }}</strong>, un e-mail contenant un lien d’accès vient de
            vous être envoyé. Pensez à vérifier vos courriers indésirables.
          </div>
          <button type="button" class="link-label mt-8" (click)="reset()">Utiliser une autre adresse</button>
        } @else {
          <p class="mt-5 font-light leading-[1.75] text-ink-700">
            Saisissez l’adresse e-mail utilisée lors de votre achat : nous vous envoyons un lien pour consulter vos commandes et suivre leur
            livraison. Aucun mot de passe à retenir.
          </p>
          <form class="mt-8" (ngSubmit)="submit()" novalidate>
            <label class="label" for="suivi-email">Adresse e-mail</label>
            <input
              id="suivi-email"
              type="email"
              class="input"
              [formControl]="email"
              autocomplete="email"
              inputmode="email"
              [attr.aria-invalid]="invalid()"
              aria-describedby="suivi-email-err"
            />
            @if (invalid()) {
              <p id="suivi-email-err" class="field-error">Indiquez une adresse e-mail valide.</p>
            }
            @if (error(); as message) {
              <div class="alert-error mt-5" role="alert">{{ message }}</div>
            }
            <button type="submit" class="btn-primary mt-7 w-full sm:w-auto" [disabled]="sending()">
              @if (sending()) {
                <lucide-icon [img]="icLoader" [size]="17" class="spin" aria-hidden="true" /> Envoi…
              } @else {
                Recevoir mon lien
              }
            </button>
          </form>
        }

        <p class="mt-12 border-t border-line pt-6 text-sm font-light text-ink-600">
          Une question sur une commande ? <a routerLink="/contact">Contactez-nous</a>.
        </p>
      </div>
    </div>
  `,
})
export class RequestLinkComponent {
  private readonly orders = inject(OrderService);

  readonly icLoader = Loader2;

  readonly email = new FormControl('', {
    nonNullable: true,
    validators: [Validators.required, Validators.pattern(EMAIL_PATTERN), Validators.maxLength(255)],
  });
  readonly sending = signal(false);
  readonly sent = signal(false);
  readonly sentTo = signal('');
  readonly error = signal<string | null>(null);
  private readonly touched = signal(false);

  invalid(): boolean {
    return this.touched() && this.email.invalid;
  }

  submit(): void {
    this.touched.set(true);
    this.error.set(null);
    if (this.email.invalid || this.sending()) {
      return;
    }
    const email = this.email.value.trim().toLowerCase();
    this.sending.set(true);
    this.orders.requestAccessLink(email).subscribe({
      next: () => {
        this.sending.set(false);
        this.sentTo.set(email);
        this.sent.set(true);
      },
      error: (err: unknown) => {
        this.sending.set(false);
        this.error.set(parseApiError(err, 'Votre demande n’a pas pu être envoyée. Merci de réessayer.').message);
      },
    });
  }

  reset(): void {
    this.sent.set(false);
    this.touched.set(false);
    this.email.reset('');
  }
}
