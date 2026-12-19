import { HttpClient, HttpParams, HttpResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import {
  AdminCategory,
  AdminCategoryInput,
  AdminContest,
  AdminContestEntry,
  AdminContestEntryQuery,
  AdminContestExport,
  AdminContestInput,
  AdminContestPrize,
  AdminContestPrizeInput,
  AdminDeleteProductResult,
  AdminMessageQuery,
  AdminOrder,
  AdminOrderQuery,
  AdminProduct,
  AdminProductInput,
  AdminProductQuery,
  AdminSettings,
  AdminSiteText,
  AdminShipRequest,
  AdminStats,
  AdminStockItem,
  ContactMessage,
  ContentPage,
  ContentPageInput,
  Page,
  Promotion,
  PromotionInput,
  ShippingStatus,
  UploadResponse,
} from '../models/esper.models';
import { ADMIN_API } from './api';

type ParamValue = string | number | boolean | null | undefined;

/** Paramètres de requête : les valeurs vides, `null` et `undefined` sont omises. */
function params(values: object): HttpParams {
  let p = new HttpParams();
  for (const [k, v] of Object.entries(values) as [string, ParamValue][]) {
    if (v !== null && v !== undefined && v !== '') {
      p = p.set(k, String(v));
    }
  }
  return p;
}

const id = encodeURIComponent;

/** Appels `/admin-console/**` de la boutique (le jeton est ajouté par `adminTokenInterceptor`). */
@Injectable({ providedIn: 'root' })
export class AdminApiService {
  private readonly http = inject(HttpClient);

  /* ---------- Tableau de bord ---------- */

  stats(): Observable<AdminStats> {
    return this.http.get<AdminStats>(`${ADMIN_API}/stats`);
  }

  /* ---------- Catégories ---------- */

  categories(): Observable<AdminCategory[]> {
    return this.http.get<AdminCategory[]>(`${ADMIN_API}/categories`);
  }

  createCategory(body: AdminCategoryInput): Observable<AdminCategory> {
    return this.http.post<AdminCategory>(`${ADMIN_API}/categories`, body);
  }

  updateCategory(categoryId: string, body: AdminCategoryInput): Observable<AdminCategory> {
    return this.http.put<AdminCategory>(`${ADMIN_API}/categories/${id(categoryId)}`, body);
  }

  deleteCategory(categoryId: string): Observable<unknown> {
    return this.http.delete(`${ADMIN_API}/categories/${id(categoryId)}`);
  }

  /* ---------- Produits ---------- */

  products(query: AdminProductQuery): Observable<Page<AdminProduct>> {
    return this.http.get<Page<AdminProduct>>(`${ADMIN_API}/products`, { params: params(query) });
  }

  product(productId: string): Observable<AdminProduct> {
    return this.http.get<AdminProduct>(`${ADMIN_API}/products/${id(productId)}`);
  }

  createProduct(body: AdminProductInput): Observable<AdminProduct> {
    return this.http.post<AdminProduct>(`${ADMIN_API}/products`, body);
  }

  updateProduct(productId: string, body: AdminProductInput): Observable<AdminProduct> {
    return this.http.put<AdminProduct>(`${ADMIN_API}/products/${id(productId)}`, body);
  }

  /** Suppression, ou simple désactivation si le produit a déjà été commandé (`outcome`). */
  deleteProduct(productId: string): Observable<AdminDeleteProductResult | null> {
    return this.http.delete<AdminDeleteProductResult | null>(`${ADMIN_API}/products/${id(productId)}`);
  }

  /* ---------- Stock ---------- */

  stock(lowOnly = false): Observable<AdminStockItem[]> {
    return this.http.get<AdminStockItem[]>(`${ADMIN_API}/stock`, { params: params({ lowOnly: lowOnly ? true : null }) });
  }

  updateStock(sku: string, stock: number): Observable<AdminStockItem | null> {
    return this.http.put<AdminStockItem | null>(`${ADMIN_API}/stock/${id(sku)}`, { stock });
  }

  /* ---------- Images ---------- */

  upload(file: File): Observable<UploadResponse> {
    const form = new FormData();
    form.append('file', file);
    return this.http.post<UploadResponse>(`${ADMIN_API}/uploads`, form);
  }

  /* ---------- Commandes ---------- */

  orders(query: AdminOrderQuery): Observable<Page<AdminOrder>> {
    return this.http.get<Page<AdminOrder>>(`${ADMIN_API}/orders`, { params: params(query) });
  }

  order(orderId: string): Observable<AdminOrder> {
    return this.http.get<AdminOrder>(`${ADMIN_API}/orders/${id(orderId)}`);
  }

  ship(orderId: string, body: AdminShipRequest): Observable<AdminOrder | null> {
    return this.http.post<AdminOrder | null>(`${ADMIN_API}/orders/${id(orderId)}/ship`, body);
  }

  /** Remboursement total ; la commande passe à `REFUNDED` quand le prestataire de paiement confirme. */
  refund(orderId: string): Observable<unknown> {
    return this.http.post(`${ADMIN_API}/orders/${id(orderId)}/refund`, {});
  }

  exportShipping(shippingStatus: ShippingStatus | null): Observable<HttpResponse<Blob>> {
    return this.http.get(`${ADMIN_API}/orders/export-shipping.csv`, {
      params: params({ shippingStatus }),
      responseType: 'blob',
      observe: 'response',
    });
  }

  /* ---------- Promotions ---------- */

  promotions(): Observable<Promotion[]> {
    return this.http.get<Promotion[]>(`${ADMIN_API}/promotions`);
  }

  createPromotion(body: PromotionInput): Observable<Promotion> {
    return this.http.post<Promotion>(`${ADMIN_API}/promotions`, body);
  }

  updatePromotion(promotionId: string, body: PromotionInput): Observable<Promotion> {
    return this.http.put<Promotion>(`${ADMIN_API}/promotions/${id(promotionId)}`, body);
  }

  deletePromotion(promotionId: string): Observable<unknown> {
    return this.http.delete(`${ADMIN_API}/promotions/${id(promotionId)}`);
  }

  /* ---------- Contenus ---------- */

  pages(): Observable<ContentPage[]> {
    return this.http.get<ContentPage[]>(`${ADMIN_API}/pages`);
  }

  updatePage(slug: string, body: ContentPageInput): Observable<ContentPage> {
    return this.http.put<ContentPage>(`${ADMIN_API}/pages/${id(slug)}`, body);
  }

  createPage(body: ContentPageInput): Observable<ContentPage> {
    return this.http.post<ContentPage>(`${ADMIN_API}/pages`, body);
  }

  deletePage(slug: string): Observable<void> {
    return this.http.delete<void>(`${ADMIN_API}/pages/${id(slug)}`);
  }

  /* ---------- Apparence et textes ---------- */

  siteTexts(): Observable<AdminSiteText[]> {
    return this.http.get<AdminSiteText[]>(`${ADMIN_API}/site-texts`);
  }

  /** Mise à jour partielle ; `null` rétablit la valeur par défaut. */
  updateSiteTexts(values: Record<string, string | null>): Observable<AdminSiteText[]> {
    return this.http.put<AdminSiteText[]>(`${ADMIN_API}/site-texts`, { values });
  }

  /* ---------- Messages de contact ---------- */

  messages(query: AdminMessageQuery): Observable<Page<ContactMessage>> {
    return this.http.get<Page<ContactMessage>>(`${ADMIN_API}/contact-messages`, { params: params(query) });
  }

  markMessageHandled(messageId: string): Observable<ContactMessage | null> {
    return this.http.post<ContactMessage | null>(`${ADMIN_API}/contact-messages/${id(messageId)}/handled`, {});
  }

  /* ---------- Réglages ---------- */

  settings(): Observable<AdminSettings> {
    return this.http.get<AdminSettings>(`${ADMIN_API}/settings`);
  }

  updateSettings(body: AdminSettings): Observable<AdminSettings> {
    return this.http.put<AdminSettings>(`${ADMIN_API}/settings`, body);
  }

  /* ---------- Jeu-concours ---------- */

  contest(): Observable<AdminContest> {
    return this.http.get<AdminContest>(`${ADMIN_API}/contest`);
  }

  updateContest(body: AdminContestInput): Observable<AdminContest | null> {
    return this.http.put<AdminContest | null>(`${ADMIN_API}/contest`, body);
  }

  contestPrizes(): Observable<AdminContestPrize[]> {
    return this.http.get<AdminContestPrize[]>(`${ADMIN_API}/contest/prizes`);
  }

  createContestPrize(body: AdminContestPrizeInput): Observable<AdminContestPrize> {
    return this.http.post<AdminContestPrize>(`${ADMIN_API}/contest/prizes`, body);
  }

  updateContestPrize(prizeId: string, body: AdminContestPrizeInput): Observable<AdminContestPrize> {
    return this.http.put<AdminContestPrize>(`${ADMIN_API}/contest/prizes/${id(prizeId)}`, body);
  }

  deleteContestPrize(prizeId: string): Observable<unknown> {
    return this.http.delete(`${ADMIN_API}/contest/prizes/${id(prizeId)}`);
  }

  /** Numéro gagnant d'un lot ; `null` l'efface. Le back refuse un numéro qui n'est pas une participation active. */
  setContestWinner(prizeId: string, ticketNumber: string | null): Observable<AdminContestPrize | null> {
    return this.http.put<AdminContestPrize | null>(`${ADMIN_API}/contest/prizes/${id(prizeId)}/winner`, { ticketNumber });
  }

  contestEntries(query: AdminContestEntryQuery): Observable<Page<AdminContestEntry>> {
    return this.http.get<Page<AdminContestEntry>>(`${ADMIN_API}/contest/entries`, { params: params(query) });
  }

  cancelContestEntry(entryId: string, reason: string): Observable<unknown> {
    return this.http.post(`${ADMIN_API}/contest/entries/${id(entryId)}/cancel`, { reason });
  }

  /** Clôture : plus aucune participation n'est attribuée. */
  closeContest(): Observable<unknown> {
    return this.http.post(`${ADMIN_API}/contest/close`, {});
  }

  reopenContest(): Observable<unknown> {
    return this.http.post(`${ADMIN_API}/contest/reopen`, {});
  }

  /** Génère un export ; la réponse (fiche JSON ou CSV selon le back) est lue comme un Blob. */
  createContestExport(): Observable<HttpResponse<Blob>> {
    return this.http.post(`${ADMIN_API}/contest/exports`, {}, { responseType: 'blob', observe: 'response' });
  }

  contestExports(): Observable<AdminContestExport[]> {
    return this.http.get<AdminContestExport[]>(`${ADMIN_API}/contest/exports`);
  }

  downloadContestExport(exportId: string): Observable<HttpResponse<Blob>> {
    return this.http.get(`${ADMIN_API}/contest/exports/${id(exportId)}/download`, { responseType: 'blob', observe: 'response' });
  }
}

/** Nom de fichier lu dans `Content-Disposition`, sinon `fallback`. */
export function filenameFrom(response: HttpResponse<Blob>, fallback: string): string {
  const header = response.headers.get('Content-Disposition') ?? '';
  const star = /filename\*=UTF-8''([^;]+)/i.exec(header);
  if (star) {
    try {
      return decodeURIComponent(star[1]);
    } catch {
      // ignore
    }
  }
  const plain = /filename="?([^";]+)"?/i.exec(header);
  return plain ? plain[1] : fallback;
}

/** Déclenche le téléchargement d'un Blob dans le navigateur. */
export function saveBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
