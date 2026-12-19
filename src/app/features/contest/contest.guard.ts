import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { map, of, switchMap } from 'rxjs';

import { ShopService } from '../../core/services/shop.service';
import { SSR_RESPONSE_STATUS } from '../../core/tokens/platform.tokens';
import { ContestService } from './contest.service';

/**
 * `/jeu-concours` et `/jeu-concours/reglement` n'existent que si la boutique
 * annonce `contestEnabled` et que `GET /public/contest` ne répond pas 404 ;
 * sinon retour à l'accueil. En rendu serveur, `server.ts` transforme ce refus
 * en redirection HTTP 302 (voir `SsrResponseStatus.location`).
 *
 * Si l'API du concours est seulement injoignable, la page s'affiche quand même
 * avec un message d'attente : la navigation n'est pas bloquée par une panne.
 */
export const contestEnabledGuard: CanActivateFn = () => {
  const router = inject(Router);
  const contests = inject(ContestService);
  const ssrStatus = inject(SSR_RESPONSE_STATUS, { optional: true });

  const toHome = () => {
    if (ssrStatus) {
      ssrStatus.code = 302;
      ssrStatus.location = '/';
    }
    return router.createUrlTree(['/']);
  };

  return inject(ShopService)
    .load()
    .pipe(
      switchMap((shop) => (shop?.contestEnabled === true ? contests.load() : of(false as const))),
      map((contest) => {
        if (contest === false) {
          return toHome();
        }
        return contest || contests.error() ? true : toHome();
      }),
    );
};
