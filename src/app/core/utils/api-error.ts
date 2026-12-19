import { HttpErrorResponse } from '@angular/common/http';
import { ApiErrorBody } from '../models/esper.models';

/** Messages francais des codes d'erreur metier du contrat. */
const CODE_MESSAGES: Record<string, string> = {
  UNDERAGE: 'La participation est réservée aux personnes majeures (18 ans révolus).',
  RULES_NOT_ACCEPTED: 'Merci d’accepter le règlement et de certifier l’exactitude de vos informations.',
  INVALID_SIZES: 'Merci de choisir une taille pour chaque t-shirt de vos packs.',
  UNSUPPORTED_POSTAL_CODE: 'La livraison est possible uniquement en France métropolitaine (Corse comprise).',
  PACK_NOT_FOUND: 'Un des packs de votre panier n’est plus proposé. Merci de mettre à jour votre panier.',
  OUT_OF_STOCK: 'Un article de votre panier vient d’être épuisé. Merci de modifier votre panier (taille ou pack).',
  GAME_NOT_OPEN: 'Le jeu n’est pas ouvert en ce moment : les commandes sont suspendues.',
  ORDER_NOT_PAYABLE: 'Cette commande ne peut plus être payée (délai de réservation dépassé ou paiement déjà effectué).',
  INVALID_TOKEN: 'Ce lien n’est plus valide. Demandez-en un nouveau ci-dessous.',
  INVALID_PASSWORD: 'Mot de passe incorrect.',
  ADMIN_CONSOLE_DISABLED: 'La console d’administration n’est pas activée sur ce serveur.',
  GAME_NOT_ENDED: 'Le jeu n’est pas encore terminé : la clôture n’est possible qu’après la date de fin.',
  PENDING_PAYMENTS: 'Des paiements sont encore en cours (moins de 35 minutes). Réessayez un peu plus tard.',
  ORDER_NOT_FOUND: 'Commande introuvable.',
  INVALID_ITEMS: 'Votre panier est vide ou contient trop de packs (50 maximum par commande).',
  GAME_CLOSED: 'Le jeu est clôturé : cette action n’est plus possible.',
  PAYMENT_NOT_CONFIGURED: 'Le paiement est momentanément indisponible. Merci de réessayer un peu plus tard.',
  PAYMENT_UNAVAILABLE: 'Le paiement est momentanément indisponible. Merci de réessayer dans quelques instants.',
  ORDER_NOT_SHIPPABLE: 'Seule une commande payée et non expédiée peut être marquée comme expédiée.',
  ORDER_NOT_REFUNDABLE: 'Seule une commande payée peut être remboursée.',
  REFUND_FAILED: 'Le remboursement a échoué auprès du prestataire de paiement. Réessayez ou passez par le tableau de bord du prestataire.',
  GAME_ALREADY_CLOSED: 'Le jeu est déjà clôturé.',
  GAME_NOT_CLOSED: 'Clôturez d’abord le jeu pour générer un export.',
  STATUS_NOT_ALLOWED: 'La clôture se fait uniquement depuis l’onglet Participations & tirage.',
  ENTRY_ALREADY_CANCELLED: 'Cette participation est déjà annulée.',
  INVALID_DATES: 'La date de fin doit être postérieure à la date de début.',
  UNSUPPORTED_FILE_TYPE: 'Format d’image non pris en charge (JPEG, PNG ou WebP).',
  FILE_TOO_LARGE: 'Image trop lourde (5 Mo maximum).',
  EMPTY_FILE: 'Le fichier est vide.',

  /* ---------- Boutique ESPER (parcours d'achat) ---------- */
  ESPER_VALIDATION_ERROR: 'Merci de corriger les champs signalés.',
  ESPER_INVALID_REQUEST: 'La demande est incomplète ou invalide. Merci de vérifier votre saisie.',
  ESPER_INVALID_LINES: 'Votre panier est vide ou dépasse les limites d’une commande (50 articles différents, 20 pièces par article).',
  ESPER_OUT_OF_STOCK: 'Un article de votre panier n’est plus disponible dans la quantité demandée. Merci de mettre à jour votre panier.',
  ESPER_PRODUCT_UNAVAILABLE: 'Un article de votre panier n’est plus proposé à la vente. Merci de mettre à jour votre panier.',
  ESPER_PRODUCT_NOT_FOUND: 'Cet article n’existe pas ou n’est plus proposé.',
  ESPER_VARIANT_NOT_FOUND: 'Cette taille ou cette couleur n’est plus proposée.',
  ESPER_TERMS_NOT_ACCEPTED: 'Merci d’accepter les conditions générales de vente pour valider votre commande.',
  ESPER_UNSUPPORTED_COUNTRY: 'La livraison est possible uniquement en France métropolitaine.',
  ESPER_UNSUPPORTED_POSTAL_CODE: 'La livraison est possible uniquement en France métropolitaine (Corse comprise).',
  ESPER_ORDER_TOTAL_TOO_LOW: 'Le montant de la commande est trop faible pour être réglé en ligne.',
  ESPER_ORDER_NOT_FOUND: 'Commande introuvable.',
  ESPER_ORDER_NOT_PAYABLE: 'Cette commande ne peut plus être payée (délai de réservation dépassé ou paiement déjà effectué).',
  ESPER_PAYMENT_NOT_CONFIGURED: 'Le paiement est momentanément indisponible. Merci de réessayer un peu plus tard.',
  ESPER_PAYMENT_UNAVAILABLE: 'Le paiement est momentanément indisponible. Merci de réessayer dans quelques instants.',
  ESPER_INVALID_TOKEN: 'Ce lien a expiré ou n’est plus valide. Demandez-en un nouveau.',
  ESPER_PAGE_NOT_FOUND: 'Cette page est introuvable.',
  ESPER_INVALID_CONTACT_MESSAGE: 'Votre message n’a pas pu être envoyé. Merci de vérifier votre saisie.',
  ESPER_PROMO_NOT_FOUND: 'Ce code promo n’existe pas.',
  ESPER_PROMO_INACTIVE: 'Ce code promo n’est plus actif.',
  ESPER_PROMO_NOT_STARTED: 'Ce code promo n’est pas encore valable.',
  ESPER_PROMO_EXPIRED: 'Ce code promo a expiré.',
  ESPER_PROMO_EXHAUSTED: 'Ce code promo a atteint son nombre maximal d’utilisations.',
  ESPER_PROMO_MIN_ORDER: 'Le montant de votre panier est insuffisant pour utiliser ce code promo.',
};

/** Message français d'un code d'erreur métier (ex. `promoError` d'un devis), sinon `fallback`. */
export function messageForCode(code: string | null | undefined, fallback = 'Une erreur est survenue. Merci de réessayer.'): string {
  return (code && CODE_MESSAGES[code]) || fallback;
}

export interface ParsedApiError {
  status: number;
  code: string | null;
  message: string;
  fieldErrors: { field: string; message: string }[];
  body: ApiErrorBody | null;
}

export function parseApiError(err: unknown, fallback = 'Une erreur est survenue. Merci de réessayer.'): ParsedApiError {
  if (err instanceof HttpErrorResponse) {
    const body = (err.error && typeof err.error === 'object' ? err.error : null) as ApiErrorBody | null;
    const code = body?.code ?? null;
    let message: string;
    if (err.status === 0) {
      message = 'Le service est momentanément injoignable. Vérifiez votre connexion puis réessayez.';
    } else if (code && CODE_MESSAGES[code]) {
      message = CODE_MESSAGES[code];
    } else if (body?.message && err.status < 500) {
      message = body.message;
    } else {
      message = fallback;
    }
    return { status: err.status, code, message, fieldErrors: body?.fieldErrors ?? [], body };
  }
  return { status: -1, code: null, message: fallback, fieldErrors: [], body: null };
}
