import { environment } from '../../../environments/environment';

/**
 * Le jeu-concours (phase 2) reste servi par le module `tombolaAPI` de hkod-api,
 * distinct de `esperAPI`. Utilisé uniquement par le code de `features/contest`.
 */
export const CONTEST_API_ROOT = `${environment.apiBaseUrl.replace(/\/+$/, '')}/api/v1/tombola`;
export const CONTEST_PUBLIC_API = `${CONTEST_API_ROOT}/public`;
