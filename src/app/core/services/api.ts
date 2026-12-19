import { environment } from '../../../environments/environment';

/** Préfixe de toutes les routes du module `esperAPI` de hkod-api. */
export const API_ROOT = `${environment.apiBaseUrl.replace(/\/+$/, '')}/api/v1/esper`;
export const PUBLIC_API = `${API_ROOT}/public`;
export const ADMIN_API = `${API_ROOT}/admin-console`;
