import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, of, shareReplay } from 'rxjs';

import { ContentPage } from '../models/esper.models';
import { PUBLIC_API } from './api';
import { SsrTransferService } from './ssr-transfer.service';

/**
 * Pages de contenu administrables (`GET /public/pages/{slug}`, corps Markdown).
 * `page()` ne lève jamais d'erreur : `null` si la page n'existe pas ou si l'API
 * ne répond pas — l'appelant affiche alors son contenu de repli.
 */
@Injectable({ providedIn: 'root' })
export class ContentService {
  private readonly http = inject(HttpClient);
  private readonly transfer = inject(SsrTransferService);
  private readonly cache = new Map<string, Observable<ContentPage | null>>();

  page(slug: string): Observable<ContentPage | null> {
    let request$ = this.cache.get(slug);
    if (!request$) {
      request$ = this.transfer
        .get<ContentPage | null>(`pages/${slug}`, () => this.http.get<ContentPage>(`${PUBLIC_API}/pages/${encodeURIComponent(slug)}`))
        .pipe(
          catchError(() => {
            // Échec non mémorisé : la prochaine visite retentera.
            this.cache.delete(slug);
            return of(null);
          }),
          shareReplay(1),
        );
      this.cache.set(slug, request$);
    }
    return request$;
  }
}
