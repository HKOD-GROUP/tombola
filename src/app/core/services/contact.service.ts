import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { ContactRequest } from '../models/esper.models';
import { PUBLIC_API } from './api';

@Injectable({ providedIn: 'root' })
export class ContactService {
  private readonly http = inject(HttpClient);

  /** `POST /public/contact` → 202. L'erreur HTTP est propagée (voir `parseApiError`). */
  send(request: ContactRequest): Observable<unknown> {
    return this.http.post(`${PUBLIC_API}/contact`, request);
  }
}
