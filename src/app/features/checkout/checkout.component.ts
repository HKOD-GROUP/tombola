import { ChangeDetectionStrategy, Component, ElementRef, afterNextRender, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Loader2, Lock, LucideAngularModule } from 'lucide-angular';

import { CheckoutRequest } from '../../core/models/esper.models';
import { CartService, PendingOrder } from '../../core/services/cart.service';
import { SiteContentService } from '../../core/services/site-content.service';
import { OrderService } from '../../core/services/order.service';
import { parseApiError } from '../../core/utils/api-error';
import { formatEuros } from '../../core/utils/format';
import { EMAIL_PATTERN, frenchPhoneValidator, normalizeFrenchPhone, postalCodeValidator } from '../../core/utils/validators';
import { CartSummaryComponent } from '../../shared/components/cart-summary.component';

const IDENTITY_KEY = 'esper_identity_v1';

type FieldName = 'firstName' | 'lastName' | 'email' | 'phone' | 'line1' | 'line2' | 'postalCode' | 'city';

/** Codes d'erreur qui renvoient l'acheteur vers son panier. */
const CART_ERROR_CODES = new Set(['ESPER_OUT_OF_STOCK', 'ESPER_PRODUCT_UNAVAILABLE', 'ESPER_INVALID_LINES', 'ESPER_VARIANT_NOT_FOUND']);

/**
 * Commande (`/commande`, rendu navigateur uniquement) : coordonnées, adresse de
 * livraison en France métropolitaine, récapitulatif du devis, acceptation des
 * CGV, puis `POST /public/orders/checkout`. Achat sans compte. La commande
 * créée réserve le stock ; le paiement se fait à l'étape suivante.
 */
@Component({
  selector: 'app-checkout',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, LucideAngularModule, CartSummaryComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './checkout.component.html',
})
export class CheckoutComponent {
  readonly cart = inject(CartService);
  readonly site = inject(SiteContentService);
  private readonly orders = inject(OrderService);
  private readonly router = inject(Router);
  private readonly fb = inject(FormBuilder);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly icLock = Lock;
  readonly icLoader = Loader2;
  readonly formatEuros = formatEuros;

  readonly ready = signal(false);
  readonly submitting = signal(false);
  readonly error = signal<string | null>(null);
  /** L'erreur concerne le contenu du panier : on propose d'y retourner. */
  readonly cartProblem = signal(false);
  readonly pending = signal<PendingOrder | null>(null);
  /** Erreurs serveur par champ (`fieldErrors`). */
  readonly serverErrors = signal<Partial<Record<FieldName, string>>>({});

  readonly form = this.fb.nonNullable.group({
    firstName: ['', [Validators.required, Validators.maxLength(100)]],
    lastName: ['', [Validators.required, Validators.maxLength(100)]],
    email: ['', [Validators.required, Validators.pattern(EMAIL_PATTERN), Validators.maxLength(255)]],
    phone: ['', [Validators.required, frenchPhoneValidator]],
    line1: ['', [Validators.required, Validators.maxLength(255)]],
    line2: ['', [Validators.maxLength(255)]],
    postalCode: ['', [Validators.required, postalCodeValidator]],
    city: ['', [Validators.required, Validators.maxLength(120)]],
    acceptTerms: [false, Validators.requiredTrue],
  });

  /** Le devis est prêt et aucune ligne ne bloque. */
  readonly canSubmit = computed(() => !!this.cart.quote() && !this.cart.quoteLoading() && !this.cart.quoteError() && !this.cart.hasIssues() && !this.submitting());

  constructor() {
    afterNextRender(() => {
      this.cart.restore();
      this.cart.refreshQuote();
      this.pending.set(this.cart.getPendingOrder());
      this.restoreIdentity();
      this.ready.set(true);
    });
  }

  show(name: FieldName | 'acceptTerms'): boolean {
    const c = this.form.get(name);
    return !!c && c.invalid && (c.touched || c.dirty);
  }

  serverError(name: FieldName): string | undefined {
    return this.serverErrors()[name];
  }

  submit(): void {
    this.error.set(null);
    this.cartProblem.set(false);
    this.serverErrors.set({});
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.focusFirstInvalid();
      return;
    }
    if (this.cart.isEmpty() || this.submitting()) {
      return;
    }
    const v = this.form.getRawValue();
    const request: CheckoutRequest = {
      customer: {
        firstName: v.firstName.trim(),
        lastName: v.lastName.trim(),
        email: v.email.trim().toLowerCase(),
        phone: normalizeFrenchPhone(v.phone.trim()),
      },
      shippingAddress: {
        line1: v.line1.trim(),
        line2: v.line2.trim() || null,
        postalCode: v.postalCode.trim(),
        city: v.city.trim(),
        country: 'FR',
      },
      lines: this.cart.lines().map((l) => ({ ...l })),
      // Seul un code accepté par le devis est transmis.
      promoCode: this.cart.quote()?.promo?.code ?? null,
      acceptTerms: true,
    };
    this.saveIdentity();
    this.submitting.set(true);
    this.orders.checkout(request).subscribe({
      next: (order) => {
        void this.router.navigate(['/commande/paiement', order.reference]);
      },
      error: (err: unknown) => {
        this.submitting.set(false);
        const e = parseApiError(err, 'La commande n’a pas pu être créée. Merci de réessayer.');
        if (e.fieldErrors.length) {
          const map: Partial<Record<FieldName, string>> = {};
          for (const fe of e.fieldErrors) {
            // « customer.firstName », « shippingAddress.line1 » → nom du champ du formulaire.
            map[fe.field.replace(/^.*\./, '') as FieldName] = fe.message;
          }
          this.serverErrors.set(map);
        }
        if (e.code && CART_ERROR_CODES.has(e.code)) {
          this.cartProblem.set(true);
          this.cart.refreshQuote();
        } else if (e.code?.startsWith('ESPER_PROMO_')) {
          // Code promo devenu inapplicable : le devis rechargé le retire, la
          // tentative suivante part sans lui au lieu d'échouer à l'identique.
          this.cart.refreshQuote();
        }
        this.error.set(e.message);
        setTimeout(() => this.host.nativeElement.querySelector<HTMLElement>('#erreur-commande')?.focus());
      },
    });
  }

  private focusFirstInvalid(): void {
    setTimeout(() => this.host.nativeElement.querySelector<HTMLElement>('.ng-invalid[formControlName]')?.focus());
  }

  /** Coordonnées gardées le temps de la session (retour depuis le paiement). */
  private saveIdentity(): void {
    try {
      const { acceptTerms, ...identity } = this.form.getRawValue();
      void acceptTerms;
      sessionStorage.setItem(IDENTITY_KEY, JSON.stringify(identity));
    } catch {
      // Stockage indisponible : sans conséquence.
    }
  }

  private restoreIdentity(): void {
    try {
      const raw = sessionStorage.getItem(IDENTITY_KEY);
      if (raw) {
        const { acceptTerms, ...identity } = JSON.parse(raw) as Record<string, string>;
        void acceptTerms;
        this.form.patchValue(identity);
      }
    } catch {
      // ignore
    }
  }
}
