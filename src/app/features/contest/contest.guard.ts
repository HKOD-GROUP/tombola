import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { map } from 'rxjs';

import { ShopService } from '../../core/services/shop.service';

/** `/jeu-concours` n'existe que si la boutique annonce `contestEnabled` ; sinon retour à l'accueil. */
export const contestEnabledGuard: CanActivateFn = () => {
  const router = inject(Router);
  return inject(ShopService)
    .load()
    .pipe(map((shop) => (shop?.contestEnabled === true ? true : router.createUrlTree(['/']))));
};
