import { ChangeDetectionStrategy, Component, DestroyRef, effect, inject, input, signal, untracked } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ArrowLeft, LucideAngularModule, Truck } from 'lucide-angular';

import { AdminOrder } from '../../core/models/esper.models';
import { AdminApiService } from '../../core/services/admin-api.service';
import { formatDateTimeShort, formatEuros } from '../../core/utils/format';
import { ORDER_STATUS_BADGES, ORDER_STATUS_LABELS, SHIPPING_LABELS, adminError } from './admin-ui';
import { ConfirmDialogComponent } from './confirm-dialog.component';
import { FieldErrorComponent } from './field-error.component';

/** Délais (ms) de relecture après une demande de remboursement, finalisée par le prestataire de paiement. */
const REFUND_POLL_DELAYS = [3000, 5000, 8000];

@Component({
  selector: 'app-admin-order-detail',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, LucideAngularModule, ConfirmDialogComponent, FieldErrorComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './order-detail.component.html',
})
export class AdminOrderDetailComponent {
  readonly id = input.required<string>();
  private readonly api = inject(AdminApiService);

  readonly icBack = ArrowLeft;
  readonly icTruck = Truck;
  readonly statusLabels = ORDER_STATUS_LABELS;
  readonly statusBadges = ORDER_STATUS_BADGES;
  readonly shippingLabels = SHIPPING_LABELS;
  readonly carriers = ['Colissimo', 'Mondial Relay', 'Chronopost', 'Lettre suivie', 'DHL', 'UPS', 'Remise en main propre'];
  readonly euros = (c: number | null | undefined) => formatEuros(c);
  readonly date = formatDateTimeShort;

  readonly shipForm = inject(FormBuilder).nonNullable.group({
    carrier: ['', Validators.maxLength(60)],
    trackingNumber: ['', Validators.maxLength(100)],
  });

  readonly order = signal<AdminOrder | null>(null);
  readonly loading = signal(true);
  readonly loadError = signal<string | null>(null);
  readonly error = signal<string | null>(null);
  readonly notice = signal<string | null>(null);
  readonly shipping = signal(false);
  readonly confirmShip = signal(false);
  readonly confirmRefund = signal(false);
  readonly refunding = signal(false);
  /** Remboursement demandé, en attente de confirmation par le prestataire de paiement. */
  readonly refundPending = signal(false);

  private timers: ReturnType<typeof setTimeout>[] = [];

  constructor() {
    effect(() => {
      const id = this.id();
      untracked(() => this.load(id));
    });
    inject(DestroyRef).onDestroy(() => this.clearTimers());
  }

  private clearTimers(): void {
    this.timers.forEach((t) => clearTimeout(t));
    this.timers = [];
  }

  load(id = this.id()): void {
    this.loading.set(true);
    this.loadError.set(null);
    this.api.order(id).subscribe({
      next: (o) => {
        this.loading.set(false);
        this.apply(o);
      },
      error: (err: unknown) => {
        this.loading.set(false);
        this.loadError.set(adminError(err, 'Commande introuvable.'));
      },
    });
  }

  private apply(order: AdminOrder): void {
    this.order.set(order);
    this.shipForm.reset({ carrier: order.carrier ?? '', trackingNumber: order.trackingNumber ?? '' });
    if (order.status === 'REFUNDED') {
      this.refundPending.set(false);
    }
  }

  askShip(): void {
    if (this.shipForm.invalid) {
      this.shipForm.markAllAsTouched();
      return;
    }
    this.confirmShip.set(true);
  }

  ship(): void {
    const v = this.shipForm.getRawValue();
    this.shipping.set(true);
    this.error.set(null);
    this.notice.set(null);
    this.api.ship(this.id(), { carrier: v.carrier.trim() || null, trackingNumber: v.trackingNumber.trim() || null }).subscribe({
      next: (o) => {
        this.shipping.set(false);
        this.confirmShip.set(false);
        if (o?.reference) {
          this.apply(o);
        } else {
          this.load();
        }
        this.notice.set('Commande marquée comme expédiée. Le client a été prévenu par e-mail.');
      },
      error: (err: unknown) => {
        this.shipping.set(false);
        this.confirmShip.set(false);
        this.error.set(adminError(err, 'Mise à jour de l’expédition impossible.'));
      },
    });
  }

  refund(): void {
    this.refunding.set(true);
    this.error.set(null);
    this.notice.set(null);
    this.api.refund(this.id()).subscribe({
      next: () => {
        this.refunding.set(false);
        this.confirmRefund.set(false);
        this.refundPending.set(true);
        this.notice.set(
          'Remboursement demandé. Le statut passe à « Remboursée » dès la confirmation du prestataire de paiement (en général quelques secondes).',
        );
        this.pollRefund();
      },
      error: (err: unknown) => {
        this.refunding.set(false);
        this.confirmRefund.set(false);
        this.error.set(adminError(err, 'Remboursement impossible.'));
      },
    });
  }

  /** Relit la commande à quelques reprises, sans indicateur de chargement, jusqu'au statut « Remboursée ». */
  private pollRefund(): void {
    this.clearTimers();
    let elapsed = 0;
    for (const delay of REFUND_POLL_DELAYS) {
      elapsed += delay;
      this.timers.push(
        setTimeout(() => {
          if (this.order()?.status === 'REFUNDED') {
            return;
          }
          this.api.order(this.id()).subscribe({ next: (o) => this.apply(o), error: () => undefined });
        }, elapsed),
      );
    }
  }
}
