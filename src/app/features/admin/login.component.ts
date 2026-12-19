import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { Loader2, Lock, LucideAngularModule } from 'lucide-angular';

import { AdminAuthService } from '../../core/services/admin-auth.service';
import { adminError } from './admin-ui';
import { BrandMarkComponent } from '../../shared/components/brand-mark.component';

@Component({
  selector: 'app-admin-login',
  standalone: true,
  imports: [ReactiveFormsModule, LucideAngularModule, BrandMarkComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex min-h-screen items-center justify-center bg-page px-4">
      <form class="card w-full max-w-sm p-6" [formGroup]="form" (ngSubmit)="submit()" novalidate>
        <div class="mb-5 flex items-center gap-2">
          <app-brand-mark [size]="28" />
          <span class="text-xs font-medium uppercase tracking-label">Back-office</span>
        </div>
        <h1 class="mb-4 !text-2xl">Connexion</h1>
        <label class="label" for="password">Mot de passe</label>
        <input id="password" type="password" class="input" formControlName="password" autocomplete="current-password" autofocus />
        @if (error()) {
          <p class="alert-error mt-3" role="alert">{{ error() }}</p>
        }
        @if (expired() && !error()) {
          <p class="alert-info mt-3">Connectez-vous pour accéder à cette page.</p>
        }
        <button type="submit" class="btn-primary mt-5 w-full" [disabled]="loading() || form.invalid">
          <lucide-icon [img]="loading() ? icLoader : icLock" [size]="17" [class.spin]="loading()" aria-hidden="true" />
          Se connecter
        </button>
      </form>
    </div>
  `,
})
export class AdminLoginComponent {
  readonly retour = input<string | undefined>(undefined);
  private readonly auth = inject(AdminAuthService);
  private readonly router = inject(Router);
  readonly form = inject(FormBuilder).nonNullable.group({ password: ['', Validators.required] });
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);
  /** Arrivée depuis une page protégée (`?retour=`) sans session valide. */
  readonly expired = computed(() => !!this.retour());
  readonly icLock = Lock;
  readonly icLoader = Loader2;

  constructor() {
    if (this.auth.isLoggedIn()) {
      void this.router.navigateByUrl('/admin');
    }
  }

  submit(): void {
    if (this.form.invalid) {
      return;
    }
    this.loading.set(true);
    this.error.set(null);
    this.auth.login(this.form.getRawValue().password).subscribe({
      next: () => {
        const target = this.retour();
        void this.router.navigateByUrl(target && target.startsWith('/admin') ? target : '/admin');
      },
      error: (err: unknown) => {
        this.loading.set(false);
        const bare401 = err instanceof HttpErrorResponse && err.status === 401 && !(err.error as { code?: string } | null)?.code;
        this.error.set(bare401 ? 'Mot de passe incorrect.' : adminError(err, 'Connexion impossible.'));
      },
    });
  }
}
