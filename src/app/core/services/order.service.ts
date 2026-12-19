import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { CheckoutRequest, CheckoutResponse, MyOrders, OrderStatusResponse, PaymentSession } from '../models/esper.models';
import { PUBLIC_API } from './api';

/** Commandes publiques : création, session de paiement, statut, suivi par lien magique. */
@Injectable({ providedIn: 'root' })
export class OrderService {
  private readonly http = inject(HttpClient);

  /** `POST /public/orders/checkout` : crée la commande et réserve le stock. */
  checkout(request: CheckoutRequest): Observable<CheckoutResponse> {
    return this.http.post<CheckoutResponse>(`${PUBLIC_API}/orders/checkout`, request);
  }

  /** Session de paiement ; 409 `ESPER_ORDER_NOT_PAYABLE` si la commande est expirée ou déjà payée. */
  paymentSession(reference: string): Observable<PaymentSession> {
    return this.http.get<PaymentSession>(`${PUBLIC_API}/orders/${encodeURIComponent(reference)}/payment`);
  }

  status(reference: string): Observable<OrderStatusResponse> {
    return this.http.get<OrderStatusResponse>(`${PUBLIC_API}/orders/${encodeURIComponent(reference)}/status`);
  }

  /** Demande de lien magique : réponse 202 que l'adresse soit connue ou non. */
  requestAccessLink(email: string): Observable<unknown> {
    return this.http.post(`${PUBLIC_API}/orders/access-link`, { email });
  }

  /** Commandes rattachées au jeton du lien magique ; 401 `ESPER_INVALID_TOKEN` s'il a expiré. */
  me(token: string): Observable<MyOrders> {
    return this.http.get<MyOrders>(`${PUBLIC_API}/orders/me`, { params: { token } });
  }
}
