import { ChangeDetectionStrategy, Component, ElementRef, computed, inject, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';

import { SiteContentService } from '../../core/services/site-content.service';
import { BrandMarkComponent } from '../components/brand-mark.component';
import { SiteLinkDirective } from '../components/site-link.directive';

/**
 * Pied de page : Notre histoire, contact, livraison et retours, FAQ, mentions
 * légales, CGV, CGU, confidentialité, pages libres, gestion des cookies ; liens
 * sociaux affichés seulement s'ils sont renseignés. Textes, libellés et
 * dialogue cookies viennent de `SiteContentService` (back-office).
 */
@Component({
  selector: 'app-site-footer',
  standalone: true,
  imports: [RouterLink, BrandMarkComponent, SiteLinkDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <footer class="on-dark bg-esper text-white">
      <div class="container-page grid gap-12 py-16 sm:py-20 lg:grid-cols-[1.4fr_1fr_1fr_1fr] lg:gap-10">
        <div>
          <app-brand-mark [size]="30" />
          @if (site.text('footer.intro'); as intro) {
            <p class="mt-6 max-w-xs text-lg font-light leading-relaxed text-white">{{ intro }}</p>
          }
          @if (site.text('footer.text'); as text) {
            <p class="mt-3 max-w-xs text-sm font-light text-white/70">{{ text }}</p>
          }
        </div>

        <nav aria-labelledby="pied-maison">
          <h2 id="pied-maison" class="mb-5 text-xs font-medium uppercase tracking-label !text-white/60">{{ site.text('footer.col1.title') }}</h2>
          <ul class="space-y-3 text-sm">
            @for (link of houseLinks(); track link.url) {
              <li><a [routerLink]="link.url" class="footer-link">{{ link.label }}</a></li>
            }
            @for (social of site.socials(); track social.label) {
              <li>
                <a [href]="social.url" target="_blank" rel="noopener noreferrer" class="footer-link">{{ social.label }}</a>
              </li>
            }
            @for (link of extraLinks(); track $index) {
              <li><a [appLink]="link.url" class="footer-link">{{ link.label }}</a></li>
            }
          </ul>
        </nav>

        <nav aria-labelledby="pied-aide">
          <h2 id="pied-aide" class="mb-5 text-xs font-medium uppercase tracking-label !text-white/60">{{ site.text('footer.col2.title') }}</h2>
          <ul class="space-y-3 text-sm">
            @for (link of helpLinks(); track link.url) {
              <li><a [routerLink]="link.url" class="footer-link">{{ link.label }}</a></li>
            }
          </ul>
        </nav>

        <nav aria-labelledby="pied-legal">
          <h2 id="pied-legal" class="mb-5 text-xs font-medium uppercase tracking-label !text-white/60">{{ site.text('footer.col3.title') }}</h2>
          <ul class="space-y-3 text-sm">
            @for (link of legalLinks(); track link.url) {
              <li><a [routerLink]="link.url" class="footer-link">{{ link.label }}</a></li>
            }
            <li>
              <button type="button" class="footer-link text-left" aria-haspopup="dialog" (click)="openCookies()">{{ site.text('cookies.title') }}</button>
            </li>
          </ul>
        </nav>
      </div>

      @if (site.text('footer.copyright'); as copyright) {
        <div class="border-t border-white/15">
          <p class="container-page py-6 text-xs font-light text-white/60">{{ copyright }}</p>
        </div>
      }
    </footer>

    <dialog
      #cookies
      class="m-auto w-[calc(100%-2.5rem)] max-w-md bg-white p-8 text-ink backdrop:bg-ink/40"
      aria-labelledby="cookies-titre"
      (click)="onDialogClick($event)"
    >
      <h2 id="cookies-titre" class="text-xl">{{ site.text('cookies.title') }}</h2>
      <div class="mt-4 space-y-3 text-sm font-light leading-relaxed text-ink-700">
        @for (paragraph of site.paragraphs('cookies.text'); track $index) {
          <p class="whitespace-pre-line">{{ paragraph }}</p>
        }
        @if (site.text('cookies.link.label'); as label) {
          <p>
            {{ site.text('cookies.link.intro') }}
            <a [appLink]="site.link('cookies.link.url')" (click)="cookies.close()">{{ label }}</a>.
          </p>
        }
      </div>
      <button type="button" class="btn-primary mt-7 w-full" (click)="cookies.close()">{{ site.text('cookies.button') }}</button>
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
  /** Textes, liens et dialogue cookies réglés dans le back-office (« Apparence et textes »). */
  readonly site = inject(SiteContentService);

  private readonly cookiesDialog = viewChild.required<ElementRef<HTMLDialogElement>>('cookies');

  /** Liens fixes de la première colonne ; un libellé vide ou une page retirée du pied de page masque le lien. */
  readonly houseLinks = computed(() =>
    this.present([
      { label: this.site.text('footer.link.story'), url: '/notre-histoire', page: 'notre-histoire' },
      { label: this.site.text('footer.link.contact'), url: '/contact' },
    ]),
  );

  /** Liens supplémentaires saisis dans le back-office (« Libellé | adresse »). */
  readonly extraLinks = computed(() => this.site.links('footer.links'));

  readonly helpLinks = computed(() =>
    this.present([
      { label: this.site.text('footer.link.shipping'), url: '/livraison-retours', page: 'livraison-retours' },
      { label: this.site.text('footer.link.faq'), url: '/faq', page: 'faq' },
      { label: this.site.text('footer.link.orders'), url: '/mes-commandes' },
    ]),
  );

  /** Pages légales, puis les pages libres du back-office affichées dans le pied de page. */
  readonly legalLinks = computed(() => [
    ...this.present([
      { label: this.site.text('footer.link.legal'), url: '/mentions-legales', page: 'mentions-legales' },
      { label: this.site.text('footer.link.terms'), url: '/cgv', page: 'cgv' },
      { label: this.site.text('footer.link.termsofuse'), url: '/cgu', page: 'cgu' },
      { label: this.site.text('footer.link.privacy'), url: '/confidentialite', page: 'confidentialite' },
    ]),
    ...this.site.freeFooterPages().map((p) => ({ label: p.title || p.slug, url: `/pages/${p.slug}` })),
  ]);

  private present(links: { label: string; url: string; page?: string }[]): { label: string; url: string }[] {
    return links.filter((l) => !!l.label && (!l.page || this.site.pageInFooter(l.page)));
  }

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
