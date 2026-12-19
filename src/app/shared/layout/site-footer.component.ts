import { ChangeDetectionStrategy, Component, ElementRef, computed, inject, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';

import { ShopService } from '../../core/services/shop.service';
import { BrandMarkComponent } from '../components/brand-mark.component';

/**
 * Pied de page : Notre histoire, contact, livraison et retours, FAQ, mentions
 * légales, CGV, confidentialité, gestion des cookies ; liens sociaux affichés
 * seulement s'ils sont renseignés dans les réglages de la boutique.
 */
@Component({
  selector: 'app-site-footer',
  standalone: true,
  imports: [RouterLink, BrandMarkComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <footer class="on-dark bg-esper text-white">
      <div class="container-page grid gap-12 py-16 sm:py-20 lg:grid-cols-[1.4fr_1fr_1fr_1fr] lg:gap-10">
        <div>
          <app-brand-mark [size]="30" />
          <p class="mt-6 max-w-xs text-lg font-light leading-relaxed text-white">{{ shop.view().slogan }}</p>
          <p class="mt-3 max-w-xs text-sm font-light text-white/70">
            {{ shop.view().associationPercent }} % du chiffre d’affaires reversés à des associations.
          </p>
        </div>

        <nav aria-labelledby="pied-maison">
          <h2 id="pied-maison" class="mb-5 text-xs font-medium uppercase tracking-label !text-white/60">La maison</h2>
          <ul class="space-y-3 text-sm">
            <li><a routerLink="/notre-histoire" class="footer-link">Notre histoire</a></li>
            <li><a routerLink="/contact" class="footer-link">Nous contacter</a></li>
            @for (social of socials(); track social.label) {
              <li>
                <a [href]="social.url" target="_blank" rel="noopener noreferrer" class="footer-link">{{ social.label }}</a>
              </li>
            }
          </ul>
        </nav>

        <nav aria-labelledby="pied-aide">
          <h2 id="pied-aide" class="mb-5 text-xs font-medium uppercase tracking-label !text-white/60">Aide</h2>
          <ul class="space-y-3 text-sm">
            <li><a routerLink="/livraison-retours" class="footer-link">Livraison et retours</a></li>
            <li><a routerLink="/faq" class="footer-link">FAQ</a></li>
            <li><a routerLink="/mes-commandes" class="footer-link">Suivre ma commande</a></li>
          </ul>
        </nav>

        <nav aria-labelledby="pied-legal">
          <h2 id="pied-legal" class="mb-5 text-xs font-medium uppercase tracking-label !text-white/60">Informations</h2>
          <ul class="space-y-3 text-sm">
            <li><a routerLink="/mentions-legales" class="footer-link">Mentions légales</a></li>
            <li><a routerLink="/cgv" class="footer-link">Conditions générales de vente</a></li>
            <li><a routerLink="/confidentialite" class="footer-link">Confidentialité</a></li>
            <li>
              <button type="button" class="footer-link text-left" aria-haspopup="dialog" (click)="openCookies()">Gestion des cookies</button>
            </li>
          </ul>
        </nav>
      </div>

      <div class="border-t border-white/15">
        <p class="container-page py-6 text-xs font-light text-white/60">© {{ year }} {{ shop.view().shopName }}. Tous droits réservés.</p>
      </div>
    </footer>

    <dialog
      #cookies
      class="m-auto w-[calc(100%-2.5rem)] max-w-md bg-white p-8 text-ink backdrop:bg-ink/40"
      aria-labelledby="cookies-titre"
      (click)="onDialogClick($event)"
    >
      <h2 id="cookies-titre" class="text-xl">Gestion des cookies</h2>
      <div class="mt-4 space-y-3 text-sm font-light leading-relaxed text-ink-700">
        <p>
          Ce site n’utilise ni cookie publicitaire ni outil de suivi d’audience. Seuls des éléments strictement nécessaires à son
          fonctionnement sont enregistrés sur votre appareil : le contenu de votre panier et, le cas échéant, votre commande en cours.
        </p>
        <p>
          Lors du paiement, notre prestataire de paiement sécurisé peut déposer des cookies techniques de prévention de la fraude. Ces
          éléments ne nécessitent pas de consentement.
        </p>
        <p>
          Pour en savoir plus, consultez notre
          <a routerLink="/confidentialite" (click)="cookies.close()">politique de confidentialité</a>.
        </p>
      </div>
      <button type="button" class="btn-primary mt-7 w-full" (click)="cookies.close()">J’ai compris</button>
    </dialog>
  `,
  styles: `
    .footer-link {
      color: rgba(255, 255, 255, 0.85);
      font-weight: 300;
      text-decoration: none;
      transition: color 0.2s;
    }
    .footer-link:hover {
      color: #fff;
      text-decoration: underline;
      text-underline-offset: 4px;
    }
  `,
})
export class SiteFooterComponent {
  readonly shop = inject(ShopService);
  readonly year = new Date().getFullYear();

  private readonly cookiesDialog = viewChild.required<ElementRef<HTMLDialogElement>>('cookies');

  /** Réseaux sociaux renseignés dans les réglages (aucun lien sinon). */
  readonly socials = computed(() => {
    const shop = this.shop.view();
    return [
      { label: 'Instagram', url: shop.instagramUrl },
      { label: 'TikTok', url: shop.tiktokUrl },
      { label: 'Facebook', url: shop.facebookUrl },
    ].filter((s): s is { label: string; url: string } => !!s.url && /^https?:\/\//i.test(s.url));
  });

  openCookies(): void {
    this.cookiesDialog().nativeElement.showModal();
  }

  /** Clic sur le voile (hors du contenu) : fermeture. */
  onDialogClick(event: MouseEvent): void {
    const dialog = this.cookiesDialog().nativeElement;
    if (event.target === dialog) {
      const rect = dialog.getBoundingClientRect();
      const inside = event.clientX >= rect.left && event.clientX <= rect.right && event.clientY >= rect.top && event.clientY <= rect.bottom;
      if (!inside) {
        dialog.close();
      }
    }
  }
}
