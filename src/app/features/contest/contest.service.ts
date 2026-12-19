import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Observable, catchError, map, of, shareReplay, tap, throwError } from 'rxjs';

import { PublicContest } from '../../core/models/esper.models';
import { PUBLIC_API } from '../../core/services/api';
import { SsrTransferService } from '../../core/services/ssr-transfer.service';

/** Au-delà, une nouvelle navigation relit le concours (statut, gagnants publiés…). */
const FRESH_MS = 60_000;

/**
 * Jeu concours public (`GET /public/contest`, contrat section 12).
 *
 * `load()` émet le concours, ou `null` quand il n'y a rien à montrer :
 * 404 `ESPER_CONTEST_DISABLED` (concours désactivé, `error()` reste faux) ou
 * API injoignable (`error()` vrai). La réponse du rendu serveur, `null`
 * compris, est reprise par le navigateur via `SsrTransferService`.
 */
@Injectable({ providedIn: 'root' })
export class ContestService {
  private readonly http = inject(HttpClient);
  private readonly transfer = inject(SsrTransferService);

  readonly contest = signal<PublicContest | null>(null);
  /** `true` dès que l'appel est terminé, en succès ou en échec. */
  readonly loaded = signal(false);
  /** `true` si le dernier appel a échoué autrement que par un 404. */
  readonly error = signal(false);

  private request$: Observable<PublicContest | null> | null = null;
  private requestedAt = 0;

  load(force = false): Observable<PublicContest | null> {
    if (!this.request$ || force || Date.now() - this.requestedAt > FRESH_MS) {
      this.requestedAt = Date.now();
      this.request$ = this.transfer
        .get<PublicContest | null>('contest', () =>
          this.http.get<PublicContest>(`${PUBLIC_API}/contest`).pipe(
            map((contest) => normalize(contest)),
            catchError((err: { status?: number }) => (err?.status === 404 ? of(null) : throwError(() => err))),
          ),
        )
        .pipe(
          tap((contest) => {
            this.contest.set(contest);
            this.error.set(false);
            this.loaded.set(true);
          }),
          catchError(() => {
            this.contest.set(null);
            this.error.set(true);
            this.loaded.set(true);
            this.request$ = null;
            return of(null);
          }),
          shareReplay(1),
        );
    }
    return this.request$;
  }
}

/** Lots triés par rang ; une réponse sans `prizes` reste exploitable. */
function normalize(contest: PublicContest | null): PublicContest | null {
  if (!contest) {
    return null;
  }
  const prizes = Array.isArray(contest.prizes) ? [...contest.prizes].sort((a, b) => a.rank - b.rank) : [];
  return { ...contest, prizes };
}
