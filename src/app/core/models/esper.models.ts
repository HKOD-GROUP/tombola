/**
 * Types du contrat ESPER V1 (`feat-esper-v1-contract.md`, sections 4 à 6).
 * Montants en centimes d'euro (`*Cents`, entiers), dates ISO-8601 UTC.
 * Un champ marqué `?` dans le contrat est typé `T | null` et optionnel :
 * l'API peut l'omettre ou le renvoyer à `null`.
 */

/* ========================================================================
   Communs
   ======================================================================== */

export type Universe = 'MEN' | 'WOMEN' | 'KIDS';
export type UniverseSlug = 'homme' | 'femme' | 'enfant';

export interface UniverseInfo {
  readonly universe: Universe;
  /** Segment d'URL : `/homme`, `/femme`, `/enfant`. */
  readonly slug: UniverseSlug;
  readonly label: string;
}

/** Les trois univers, dans l'ordre d'affichage. */
export const UNIVERSES: readonly UniverseInfo[] = [
  { universe: 'MEN', slug: 'homme', label: 'Homme' },
  { universe: 'WOMEN', slug: 'femme', label: 'Femme' },
  { universe: 'KIDS', slug: 'enfant', label: 'Enfant' },
];

export function universeBySlug(slug: string | null | undefined): UniverseInfo | undefined {
  return UNIVERSES.find((u) => u.slug === slug);
}

export function universeInfo(universe: Universe): UniverseInfo {
  return UNIVERSES.find((u) => u.universe === universe) ?? UNIVERSES[0];
}

/** Pagination du contrat : `page` à partir de 0. */
export interface Page<T> {
  items: T[];
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
}

export function emptyPage<T>(pageSize = 24): Page<T> {
  return { items: [], page: 0, pageSize, totalItems: 0, totalPages: 0 };
}

/** Format d'erreur commun de hkod-api (`ErrorResponse`) ; codes métier préfixés `ESPER_`. */
export interface ApiErrorBody {
  status?: number;
  error?: string;
  message?: string;
  code?: string;
  path?: string;
  timestamp?: string;
  fieldErrors?: { field: string; message: string }[];
  details?: unknown;
}

export type OrderStatus = 'PENDING_PAYMENT' | 'PAID' | 'EXPIRED' | 'CANCELLED' | 'REFUNDED';
export type ShippingStatus = 'TO_SHIP' | 'SHIPPED';
export type ProductSort = 'NEWEST' | 'PRICE_ASC' | 'PRICE_DESC';
export type PromotionType = 'PERCENT' | 'FIXED';

export interface ColorSwatch {
  name: string;
  /** Code hexadécimal ; `null` si la couleur n'en a pas (rendu neutre, classe `.swatch-none`). */
  hex: string | null;
}

/* ========================================================================
   API publique (section 5)
   ======================================================================== */

/** `GET /public/shop` */
export interface PublicShop {
  shopName: string;
  slogan: string;
  associationPercent: number;
  heroTitle: string;
  heroSubtitle: string;
  heroImageUrl?: string | null;
  menImageUrl?: string | null;
  womenImageUrl?: string | null;
  kidsImageUrl?: string | null;
  shippingFeeCents: number;
  freeShippingThresholdCents?: number | null;
  contactEmail?: string | null;
  contactPhone?: string | null;
  contactAddress?: string | null;
  instagramUrl?: string | null;
  tiktokUrl?: string | null;
  facebookUrl?: string | null;
  contestEnabled: boolean;
  contestTeaser?: string | null;
}

/** `GET /public/catalog/navigation` : seulement les catégories ayant des produits actifs. */
export interface NavigationCategory {
  slug: string;
  name: string;
  productCount: number;
}

export interface NavigationUniverse {
  universe: Universe;
  categories: NavigationCategory[];
}

export type CatalogNavigation = NavigationUniverse[];

/** Élément de `GET /public/products`. */
export interface ProductCard {
  slug: string;
  name: string;
  universe: Universe;
  categorySlug: string;
  categoryName: string;
  priceCents: number;
  compareAtPriceCents?: number | null;
  imageUrl?: string | null;
  hoverImageUrl?: string | null;
  isNew: boolean;
  soldOut: boolean;
  colors: ColorSwatch[];
}

export interface ProductVariantView {
  sku: string;
  /** Libellé libre : « S », « 38 », « 6 ans », « TU ». */
  size: string;
  colorName: string;
  colorHex: string | null;
  available: boolean;
  lowStock: boolean;
}

/** `GET /public/products/{slug}` */
export interface ProductDetail extends ProductCard {
  description: string | null;
  sizeGuide?: string | null;
  images: string[];
  variants: ProductVariantView[];
}

/** Paramètres de `GET /public/products`. */
export interface ProductQuery {
  universe?: Universe | null;
  /** Slug de catégorie. */
  category?: string | null;
  sizes?: readonly string[] | null;
  /** Noms de couleur (`colorName`). */
  colors?: readonly string[] | null;
  q?: string | null;
  featured?: boolean | null;
  sort?: ProductSort | null;
  page?: number | null;
  /** 24 par défaut côté API. */
  pageSize?: number | null;
}

/** `GET /public/products/facets` (paramètres `universe`, `category`). */
export interface ProductFacets {
  sizes: string[];
  colors: ColorSwatch[];
}

/** Ligne de panier envoyée à l'API (`cart/quote`, `orders/checkout`). */
export interface CartLineRequest {
  sku: string;
  quantity: number;
}

/** Corps de `POST /public/cart/quote`. */
export interface CartQuoteRequest {
  lines: CartLineRequest[];
  promoCode?: string | null;
}

/**
 * Ligne de devis. Pour un SKU inconnu ou retiré de la vente, le back renvoie
 * la ligne avec `available: false`, des montants à 0 et les libellés à `null`.
 */
export interface CartQuoteLine {
  sku: string;
  productSlug: string | null;
  productName: string | null;
  imageUrl?: string | null;
  size: string | null;
  colorName: string | null;
  unitPriceCents: number;
  quantity: number;
  lineTotalCents: number;
  availableQuantity: number;
  available: boolean;
}

/** Réponse de `POST /public/cart/quote`. */
export interface CartQuote {
  lines: CartQuoteLine[];
  subtotalCents: number;
  discountCents: number;
  shippingCents: number;
  totalCents: number;
  promo?: { code: string; label: string } | null;
  /** Code d'erreur `ESPER_PROMO_*`. */
  promoError?: string | null;
  /** Participations au jeu concours que donnerait cette commande ; 0 ou absent si le concours n'attribue rien. */
  contestEntries?: number | null;
}

export interface CheckoutCustomer {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
}

export interface ShippingAddress {
  line1: string;
  line2?: string | null;
  postalCode: string;
  city: string;
  country: 'FR';
}

/** Corps de `POST /public/orders/checkout`. */
export interface CheckoutRequest {
  customer: CheckoutCustomer;
  shippingAddress: ShippingAddress;
  lines: CartLineRequest[];
  promoCode?: string | null;
  acceptTerms: true;
}

/** Réponse de `POST /public/orders/checkout`. */
export interface CheckoutResponse {
  reference: string;
  totalCents: number;
}

/** `GET /public/orders/{reference}/payment` (DTO réel `EsperPaymentResponse`). */
export interface PaymentSession {
  reference: string;
  clientSecret: string;
  publishableKey: string;
  /** Montant à payer (total de la commande). */
  amountCents: number;
  currency: string;
  subtotalCents: number;
  discountCents: number;
  shippingCents: number;
  /** Fin de la réservation du stock. */
  expiresAt: string;
}

/** `GET /public/orders/{reference}/status` (DTO réel `EsperOrderStatusResponse`). */
export interface OrderStatusResponse {
  reference: string;
  status: OrderStatus;
  shippingStatus?: ShippingStatus | null;
  totalCents: number;
  /** E-mail masqué (`m***@example.com`). */
  email?: string | null;
  paidAt?: string | null;
  /** Nombre de participations au jeu concours attribuées à la commande (section 12). */
  entriesCount?: number | null;
}

export interface OrderViewLine {
  productName: string;
  size: string;
  colorName: string;
  quantity: number;
  unitPriceCents: number;
  imageUrl?: string | null;
}

export interface OrderView {
  reference: string;
  status: OrderStatus;
  shippingStatus: ShippingStatus;
  createdAt: string;
  totalCents: number;
  subtotalCents: number;
  discountCents: number;
  shippingCents: number;
  trackingNumber?: string | null;
  carrier?: string | null;
  lines: OrderViewLine[];
  /** Participations au jeu concours attribuées à la commande (section 12). */
  entries?: OrderEntry[] | null;
}

/** `GET /public/orders/me?token=` */
export interface MyOrders {
  email: string;
  orders: OrderView[];
}

/** Corps de `POST /public/orders/access-link` (réponse 202 dans tous les cas). */
export interface AccessLinkRequest {
  email: string;
}

/** Slugs des pages de contenu créées par défaut côté back. */
export type ContentPageSlug = 'notre-histoire' | 'livraison-retours' | 'faq' | 'mentions-legales' | 'cgv' | 'confidentialite';

/** `GET /public/pages/{slug}` — `body` en Markdown. */
export interface ContentPage {
  slug: string;
  title: string;
  body: string;
  updatedAt: string;
  /** Lien vers la page dans le pied de page (absent sur un ancien back : affichée). */
  showInFooter?: boolean;
  /** Page du site à URL fixe (non supprimable) ; sinon page libre servie à `/pages/{slug}`. */
  system?: boolean;
}

/** Page listée dans le pied de page (`GET /public/site`). */
export interface SiteFooterPage {
  slug: string;
  title: string;
  system: boolean;
}

/** `GET /public/site` : textes, visuels et options configurables (clé → valeur en vigueur). */
export interface PublicSite {
  texts: Record<string, string>;
  footerPages: SiteFooterPage[];
}

/** Corps de `POST /public/contact` (réponse 202). */
export interface ContactRequest {
  name: string;
  email: string;
  subject: string;
  message: string;
}

/* ========================================================================
   Jeu concours, partie publique (section 12)
   ======================================================================== */

/** Statut public calculé par le back. */
export type ContestStatus = 'UPCOMING' | 'OPEN' | 'CLOSED' | 'DRAWN';
export type ContestEntryStatus = 'ACTIVE' | 'CANCELLED';

/** Participation d'une commande : numéro `ESP-T-000001`. */
export interface OrderEntry {
  ticketNumber: string;
  status: ContestEntryStatus;
}

export interface PublicContestPrize {
  id: string;
  rank: number;
  title: string;
  description?: string | null;
  imageUrl?: string | null;
  valueCents?: number | null;
  /** Numéro gagnant, présent seulement quand les gagnants sont publiés. */
  winningTicket?: string | null;
}

/** `GET /public/contest` (404 `ESPER_CONTEST_DISABLED` si le concours est désactivé). */
export interface PublicContest {
  title: string;
  teaser?: string | null;
  /** Markdown. */
  description?: string | null;
  /** Règlement, en Markdown. */
  rulesBody?: string | null;
  startsAt?: string | null;
  endsAt?: string | null;
  drawAt?: string | null;
  status: ContestStatus;
  /** Barème : une participation par tranche de `centsPerEntry` d'articles, remises déduites, hors livraison. */
  centsPerEntry: number;
  organizerName?: string | null;
  bailiffName?: string | null;
  prizes: PublicContestPrize[];
}

/* ========================================================================
   Modèle (section 4) et API admin (section 6, `/admin-console`)
   Le contrat fixe les champs du modèle ; la forme exacte de certaines
   réponses admin (statistiques, listes) reste à aligner avec le back.
   ======================================================================== */

/** `POST /admin-console/session` */
export interface AdminSessionRequest {
  password: string;
}

export interface AdminSession {
  token: string;
  expiresAt: string;
}

export interface Category {
  id: string;
  slug: string;
  name: string;
  position: number;
  active: boolean;
}

/** Corps de `POST /categories` et `PUT /categories/{id}`. */
export type CategoryInput = Omit<Category, 'id'>;

export interface ProductImage {
  url: string;
  position: number;
}

export interface Variant {
  sku: string;
  productId?: string;
  size: string;
  colorName: string;
  colorHex: string;
  stock: number;
  active: boolean;
}

export interface Product {
  id: string;
  slug: string;
  name: string;
  description: string;
  universe: Universe;
  categoryId: string;
  priceCents: number;
  compareAtPriceCents?: number | null;
  sizeGuide?: string | null;
  images: ProductImage[];
  active: boolean;
  featured: boolean;
  isNew: boolean;
  createdAt: string;
}

/** Catégorie du back-office ; `productCount` compte tous ses produits, actifs ou non. */
export interface AdminCategory extends Category {
  productCount: number;
}

/** Corps de `POST /categories` et `PUT /categories/{id}` ; `slug` vide : dérivé du nom par le back. */
export interface AdminCategoryInput {
  slug?: string | null;
  name: string;
  position?: number | null;
  active?: boolean | null;
}

/** Variante du back-office : `stock` = disponible, `reserved` = paniers en cours de paiement. */
export interface AdminVariant extends Variant {
  reserved: number;
}

/** Élément de `GET /products` et réponse de `GET /products/{id}` : produit complet, images et variantes. */
export interface AdminProduct extends Product {
  categorySlug?: string | null;
  categoryName?: string | null;
  variants: AdminVariant[];
  soldOut: boolean;
  /** Somme des stocks disponibles de toutes les variantes. */
  totalStock: number;
  updatedAt?: string | null;
}

/** Variante envoyée à l'API ; `sku` vide : généré par le back. */
export interface AdminVariantInput {
  sku?: string | null;
  size: string;
  colorName: string;
  /** `#RRGGBB` */
  colorHex?: string | null;
  /** Omis ou `null` : le back conserve le stock actuel (0 à la création). */
  stock?: number | null;
  active: boolean;
}

/** Réponse de `DELETE /products/{id}` : supprimé, ou seulement désactivé s'il a déjà été commandé. */
export interface AdminDeleteProductResult {
  outcome: 'DELETED' | 'DEACTIVATED';
}

/** Corps de `POST /products` et `PUT /products/{id}` : `images[]` et `variants[]` complets. */
export interface AdminProductInput {
  /** Vide : dérivé du nom par le back. */
  slug?: string | null;
  name: string;
  description: string;
  universe: Universe;
  categoryId: string;
  priceCents: number;
  compareAtPriceCents?: number | null;
  sizeGuide?: string | null;
  images: ProductImage[];
  variants: AdminVariantInput[];
  active: boolean;
  featured: boolean;
  isNew: boolean;
}

/** Filtres de `GET /products` (paginé). */
export interface AdminProductQuery {
  q?: string | null;
  universe?: Universe | null;
  /** Slug de catégorie. */
  category?: string | null;
  active?: boolean | null;
  page?: number | null;
  pageSize?: number | null;
}

/** Élément de `GET /stock` (variantes ; `lowOnly` pour ne garder que les stocks bas). */
export interface AdminStockItem extends AdminVariant {
  productId: string;
  productName: string;
  productSlug: string;
  productActive: boolean;
  /** Stock disponible au niveau ou sous le seuil `lowStockThreshold`. */
  low: boolean;
}

/** Corps de `PUT /stock/{sku}`. */
export interface StockUpdateRequest {
  stock: number;
}

/** Réponse de `POST /uploads` (multipart `file`). */
export interface UploadResponse {
  url: string;
}

export type OrderCustomer = CheckoutCustomer;

export interface OrderLine {
  sku?: string;
  productName: string;
  size: string;
  colorName: string;
  quantity: number;
  unitPriceCents: number;
  imageUrl?: string | null;
}

export interface Order {
  /** Identifiant technique utilisé par les routes admin (`/orders/{id}`). */
  id?: string;
  /** `ESP-000001` */
  reference: string;
  status: OrderStatus;
  shippingStatus: ShippingStatus;
  customer: OrderCustomer;
  shippingAddress: ShippingAddress;
  lines: OrderLine[];
  subtotalCents: number;
  discountCents: number;
  shippingCents: number;
  totalCents: number;
  promoCode?: string | null;
  trackingNumber?: string | null;
  carrier?: string | null;
  createdAt: string;
  paidAt?: string | null;
  shippedAt?: string | null;
}

export interface AdminOrderLine extends OrderLine {
  productId?: string | null;
  productSlug?: string | null;
  lineTotalCents: number;
}

/** Commande complète du back-office (liste et détail). */
export interface AdminOrder extends Order {
  id: string;
  lines: AdminOrderLine[];
  stripePaymentIntentId?: string | null;
  refundedAt?: string | null;
}

/** Corps de `POST /orders/{id}/ship` côté back : les deux champs sont facultatifs. */
export interface AdminShipRequest {
  carrier?: string | null;
  trackingNumber?: string | null;
}

/** Filtres de `GET /contact-messages` (paginé). */
export interface AdminMessageQuery {
  handled?: boolean | null;
  page?: number | null;
  pageSize?: number | null;
}

/** Filtres de `GET /orders` (paginé). */
export interface AdminOrderQuery {
  status?: OrderStatus | null;
  shippingStatus?: ShippingStatus | null;
  q?: string | null;
  page?: number | null;
  pageSize?: number | null;
}

/** Corps de `POST /orders/{id}/ship`. */
export interface ShipOrderRequest {
  carrier: string;
  trackingNumber: string;
}

export interface Promotion {
  id: string;
  /** Unique, en majuscules. */
  code: string;
  label: string;
  type: PromotionType;
  /** Pourcentage (`PERCENT`) ou montant en centimes (`FIXED`). */
  value: number;
  minOrderCents?: number | null;
  startsAt?: string | null;
  endsAt?: string | null;
  maxUses?: number | null;
  usedCount: number;
  active: boolean;
}

/** Corps de `POST /promotions` et `PUT /promotions/{id}`. */
export type PromotionInput = Omit<Promotion, 'id' | 'usedCount'>;

/** Corps de `PUT /pages/{slug}`. */
export interface ContentPageInput {
  /** Obligatoire à la création ; en modification, renomme une page libre. */
  slug?: string;
  title: string;
  body: string;
  showInFooter?: boolean;
}

export type SiteTextType = 'TEXT' | 'LONG_TEXT' | 'MARKDOWN' | 'IMAGE' | 'LINK' | 'BOOLEAN';

/** `GET /site-texts` : entrée du registre des textes configurables, avec sa valeur en vigueur. */
export interface AdminSiteText {
  key: string;
  group: string;
  label: string;
  type: SiteTextType;
  hint?: string | null;
  maxLength: number;
  defaultValue: string;
  value: string;
  overridden: boolean;
}

export interface ContactMessage {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  createdAt: string;
  handled: boolean;
}

/** `GET /settings` et `PUT /settings` : tous les champs de `PublicShop` + `lowStockThreshold`. */
export interface AdminSettings extends PublicShop {
  lowStockThreshold: number;
}

/** Jour de la série du tableau de bord (`date` : `YYYY-MM-DD`, Europe/Paris). */
export interface AdminDailyStat {
  date: string;
  orders: number;
  revenueCents: number;
}

/**
 * `GET /stats`. `revenueCents` : total encaissé des commandes payées (port inclus).
 * `merchandiseCents` : sous-total moins remises (hors port), base de `associationCents`.
 * `daily` : une entrée par jour ayant au moins une commande payée, par date croissante.
 */
export interface AdminStats {
  revenueCents: number;
  merchandiseCents: number;
  shippingCents: number;
  discountCents: number;
  paidOrders: number;
  averageBasketCents: number;
  associationPercent: number;
  /** Montant reversé aux associations (`associationPercent` de `merchandiseCents`). */
  associationCents: number;
  pendingOrders: number;
  refundedOrders: number;
  toShip: number;
  unhandledMessages: number;
  daily: AdminDailyStat[];
  lowStock: AdminStockItem[];
}

/* ---------- Back-office : jeu-concours (`/admin-console/contest`, contrat §12) ---------- */

export type AdminContestEntryStatus = 'ACTIVE' | 'CANCELLED';

/** `PUT /contest` : remplacement complet des réglages du concours. */
export interface AdminContestInput {
  enabled: boolean;
  title: string;
  teaser?: string | null;
  /** Markdown. */
  description?: string | null;
  /** Règlement, Markdown. */
  rulesBody?: string | null;
  startsAt?: string | null;
  endsAt?: string | null;
  drawAt?: string | null;
  /** Barème : une participation par tranche de `centsPerEntry` (sous-total moins remises, hors port). */
  centsPerEntry: number;
  organizerName?: string | null;
  bailiffName?: string | null;
  publishWinners: boolean;
}

/** `GET /contest` (DTO réel `EsperContestResponse`, à plat) : réglages, statut calculé et compteurs. */
export interface AdminContest extends AdminContestInput {
  status?: 'UPCOMING' | 'OPEN' | 'CLOSED' | 'DRAWN';
  /** Renseigné une fois le concours clos (modifiable seulement par `close` / `reopen`). */
  closedAt?: string | null;
  activeEntries: number;
  cancelledEntries: number;
  participants: number;
}

/** `POST /contest/prizes`, `PUT /contest/prizes/{id}` (`rank` facultatif côté back : placé en dernier à la création). */
export interface AdminContestPrizeInput {
  rank?: number | null;
  title: string;
  description?: string | null;
  imageUrl?: string | null;
  valueCents?: number | null;
}

/** Participation gagnante d'un lot (DTO réel `EsperContestPrizeResponse.Winner`). */
export interface AdminContestWinner {
  entryId: string;
  ticketNumber: string;
  status: AdminContestEntryStatus;
  orderId?: string | null;
  orderReference?: string | null;
  firstName?: string | null;
  lastName?: string | null;
  email?: string | null;
  phone?: string | null;
}

export interface AdminContestPrize extends AdminContestPrizeInput {
  id: string;
  rank: number;
  /** Numéro de participation gagnant (`ESP-T-000001`), saisi après le tirage. */
  winningTicket?: string | null;
  winnerSetAt?: string | null;
  winner?: AdminContestWinner | null;
}

/** `GET /contest/entries` (DTO réel `EsperContestEntryResponse`). */
export interface AdminContestEntry {
  id: string;
  ticketNumber: string;
  status: AdminContestEntryStatus;
  orderId?: string | null;
  orderReference?: string | null;
  email?: string | null;
  firstName?: string | null;
  lastName?: string | null;
  createdAt?: string | null;
  cancelledAt?: string | null;
  cancelReason?: string | null;
}

export interface AdminContestEntryQuery {
  q?: string | null;
  status?: AdminContestEntryStatus | null;
  page?: number;
  pageSize?: number;
}

/** `GET /contest/exports` : export CSV des participations actives remis au commissaire de justice. */
export interface AdminContestExport {
  id: string;
  createdAt?: string | null;
  filename?: string | null;
  entriesCount?: number | null;
  /** Empreinte SHA-256 du fichier, en hexadécimal. */
  sha256: string;
}
