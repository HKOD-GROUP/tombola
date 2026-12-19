import { inject } from '@angular/core';
import { CanDeactivateFn } from '@angular/router';

import { AdminAuthService } from '../../core/services/admin-auth.service';

/** Écran d'édition qui peut contenir des modifications non enregistrées. */
export interface HasUnsavedChanges {
  hasUnsavedChanges(): boolean;
}

/** Demande confirmation avant de quitter un écran dont le formulaire a été modifié. */
export const unsavedChangesGuard: CanDeactivateFn<HasUnsavedChanges> = (component) => {
  // Session expirée : la redirection vers la connexion ne doit pas être bloquée.
  if (!inject(AdminAuthService).token()) {
    return true;
  }
  if (!component?.hasUnsavedChanges?.() || typeof window === 'undefined') {
    return true;
  }
  return window.confirm('Des modifications ne sont pas enregistrées. Quitter cette page et les perdre ?');
};
