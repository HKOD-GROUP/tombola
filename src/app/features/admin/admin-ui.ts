import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

import { OrderStatus, PromotionType, ShippingStatus, Universe } from '../../core/models/esper.models';
import { parseApiError } from '../../core/utils/api-error';

/* ---------- Libellés ---------- */

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  PENDING_PAYMENT: 'En attente',
  PAID: 'Payée',
  EXPIRED: 'Expirée',
  CANCELLED: 'Annulée',
  REFUNDED: 'Remboursée',
};

export const ORDER_STATUS_BADGES: Record<OrderStatus, string> = {
  PENDING_PAYMENT: 'badge-todo',
  PAID: 'badge-go',
  EXPIRED: 'badge-ink',
  CANCELLED: 'badge-ink',
  REFUNDED: 'badge-danger',
};

export const SHIPPING_LABELS: Record<ShippingStatus, string> = {
  TO_SHIP: 'À expédier',
  SHIPPED: 'Expédiée',
};

export const UNIVERSE_LABELS: Record<Universe, string> = {
  MEN: 'Homme',
  WOMEN: 'Femme',
  KIDS: 'Enfant',
};

export const UNIVERSE_OPTIONS: readonly { value: Universe; label: string }[] = [
  { value: 'MEN', label: 'Homme' },
  { value: 'WOMEN', label: 'Femme' },
  { value: 'KIDS', label: 'Enfant' },
];

export const PROMOTION_TYPE_LABELS: Record<PromotionType, string> = {
  PERCENT: 'Pourcentage',
  FIXED: 'Montant fixe',
};

/* ---------- Montants ---------- */

/** « 49,90 » (saisie en euros) -> 4990 centimes ; `null` si vide ou invalide. */
export function eurosToCents(value: string | number | null | undefined): number | null {
  if (value === null || value === undefined || String(value).trim() === '') {
    return null;
  }
  const text = String(value).replace(/\s/g, '').replace(',', '.');
  if (!/^\d+(\.\d{1,2})?$/.test(text)) {
    return null;
  }
  return Math.round(Number(text) * 100);
}

/** 4990 -> « 49,90 » pour un champ de saisie. */
export function centsToEurosInput(cents: number | null | undefined): string {
  return cents === null || cents === undefined ? '' : (cents / 100).toFixed(2).replace('.', ',');
}

/** Montant en euros (« 49,90 ») : vide accepté, sinon nombre positif à deux décimales au plus. */
export const eurosValidator: ValidatorFn = (control: AbstractControl): ValidationErrors | null => {
  const value = String(control.value ?? '').trim();
  if (!value) {
    return null;
  }
  return eurosToCents(value) === null ? { euros: true } : null;
};

/** Nombre entier (vide accepté) : refuse « 1,5 » ou « abc ». */
export const integerValidator: ValidatorFn = (control: AbstractControl): ValidationErrors | null => {
  const value = control.value as number | string | null;
  if (value === null || value === undefined || value === '') {
    return null;
  }
  return Number.isInteger(Number(value)) ? null : { integer: true };
};

/** Adresse web `http(s)://…` (vide accepté). */
export const urlValidator: ValidatorFn = (control: AbstractControl): ValidationErrors | null => {
  const value = String(control.value ?? '').trim();
  if (!value) {
    return null;
  }
  return /^https?:\/\/\S+$/i.test(value) ? null : { url: true };
};

export const HEX_PATTERN = /^#[0-9A-Fa-f]{6}$/;
export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** « Vestes & manteaux » -> `vestes-manteaux`. */
export function slugify(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/* ---------- Erreurs ---------- */

/** Messages propres au back-office, prioritaires sur le message du back. */
const ADMIN_CODE_MESSAGES: Record<string, string> = {
  ESPER_INVALID_PASSWORD: 'Mot de passe incorrect.',
  ESPER_ADMIN_CONSOLE_DISABLED: 'La console d’administration n’est pas activée sur ce serveur.',
  ESPER_FORBIDDEN: 'Accès refusé. Reconnectez-vous.',
  ESPER_REFUND_FAILED:
    'Le remboursement a échoué auprès du prestataire de paiement. Réessayez ou passez par le tableau de bord du prestataire.',
  ESPER_STORAGE_FAILED: 'L’image n’a pas pu être enregistrée. Réessayez dans un instant.',
  ESPER_UNSUPPORTED_FILE_TYPE: 'Format d’image non pris en charge (JPEG, PNG, WebP ou GIF).',
  ESPER_FILE_TOO_LARGE: 'Image trop lourde (5 Mo maximum).',
  ESPER_EMPTY_FILE: 'Le fichier est vide.',
  ESPER_CATEGORY_NOT_EMPTY: 'Cette catégorie contient encore des produits : déplacez-les ou supprimez-les d’abord.',
  ESPER_CATEGORY_SLUG_ALREADY_USED: 'Une autre catégorie utilise déjà ce slug.',
  ESPER_PROMO_CODE_ALREADY_USED: 'Ce code promo existe déjà.',
  ESPER_PAGE_SLUG_ALREADY_USED: 'Une autre page utilise déjà cette adresse.',
  ESPER_SYSTEM_PAGE: 'Cette page fait partie du site : elle ne peut être ni supprimée ni déplacée.',
  ESPER_PRODUCT_NOT_FOUND: 'Produit introuvable.',
  ESPER_ORDER_NOT_FOUND: 'Commande introuvable.',
  ESPER_ORDER_NOT_SHIPPABLE: 'Seule une commande payée peut être expédiée.',
  ESPER_ORDER_NOT_REFUNDABLE: 'Seule une commande payée peut être remboursée.',
};

/**
 * Message d'erreur affichable d'un appel du back-office : message dédié au
 * code, sinon message du back (déjà en français), complété par le détail des
 * champs refusés par la validation.
 */
export function adminError(err: unknown, fallback: string): string {
  const e = parseApiError(err, fallback);
  if (e.code && ADMIN_CODE_MESSAGES[e.code]) {
    return ADMIN_CODE_MESSAGES[e.code];
  }
  if (e.status === 413) {
    return ADMIN_CODE_MESSAGES['ESPER_FILE_TOO_LARGE'];
  }
  if (e.fieldErrors.length) {
    const fields = e.fieldErrors.map((f) => `${f.field} : ${f.message}`).join(' ; ');
    return `Certains champs ont été refusés (${fields}).`;
  }
  return e.message;
}
