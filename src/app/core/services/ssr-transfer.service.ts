import { isPlatformBrowser, isPlatformServer } from '@angular/common';
import { Injectable, PLATFORM_ID, TransferState, inject, makeStateKey } from '@angular/core';
import { Observable, of, tap } from 'rxjs';

/**
 * Transfert des réponses d'API du rendu serveur vers le navigateur.
 *
 * L'application n'utilise pas `provideClientHydration` (voir `app.config.ts`),
 * donc pas de cache de transfert HTTP automatique. Ce service fait le
 * minimum : côté serveur, la réponse est déposée dans le `TransferState`
 * (sérialisé dans la page) ; côté navigateur, le premier appel la reprend sans
 * requête, puis la clé est retirée pour que les appels suivants repartent sur
 * le réseau. Une erreur n'est jamais transférée : le navigateur réessaie.
 */
@Injectable({ providedIn: 'root' })
export class SsrTransferService {
  private readonly state = inject(TransferState);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly isServer = isPlatformServer(this.platformId);
  private readonly isBrowser = isPlatformBrowser(this.platformId);

  /** `key` : identifiant stable de la ressource (chemin + paramètres). */
  get<T>(key: string, load: () => Observable<T>): Observable<T> {
    const stateKey = makeStateKey<T>(`esper:${key}`);
    if (this.isBrowser && this.state.hasKey(stateKey)) {
      const value = this.state.get(stateKey, null as T);
      this.state.remove(stateKey);
      return of(value);
    }
    return load().pipe(
      tap((value) => {
        if (this.isServer) {
          this.state.set(stateKey, value);
        }
      }),
    );
  }
}
