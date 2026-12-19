import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-not-found',
  standalone: true,
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="container-page flex min-h-[64vh] flex-col items-center justify-center py-20 text-center">
      <p class="font-display text-[96px] font-light leading-none text-esper sm:text-[140px]" aria-hidden="true">404</p>
      <h1 class="mt-6 text-2xl font-normal sm:text-3xl">Cette page est introuvable</h1>
      <p class="mt-4 max-w-md font-light text-ink-600">Le lien est peut-être incomplet, ou la page a été déplacée.</p>
      <div class="mt-10 flex flex-wrap justify-center gap-3">
        <a routerLink="/" class="btn-primary">Retour à l’accueil</a>
        <a routerLink="/contact" class="btn-secondary">Nous contacter</a>
      </div>
    </div>
  `,
})
export class NotFoundComponent {}
