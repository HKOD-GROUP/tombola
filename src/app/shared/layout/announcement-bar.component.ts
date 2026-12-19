import { ChangeDetectionStrategy, Component, afterNextRender, computed, inject, signal } from '@angular/core';
import { LucideAngularModule, X } from 'lucide-angular';

import { SiteContentService } from '../../core/services/site-content.service';
import { SiteLinkDirective } from '../components/site-link.directive';

const STORAGE_KEY = 'esper.bandeau.ferme';

/**
 * Bandeau d'annonce en haut du site, réglé dans le back-office (« Apparence et
 * textes ») : activé ou non, texte, lien facultatif, refermable. Le visiteur
 * qui l'a refermé ne le revoit que si le texte change.
 */
@Component({
  selector: 'app-announcement-bar',
  standalone: true,
  imports: [LucideAngularModule, SiteLinkDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (visible()) {
      <aside class="on-dark relative bg-esper text-white" aria-label="Annonce">
        <p class="container-page py-2.5 text-center text-xs font-medium uppercase tracking-label" [class.px-12]="dismissible()">
          @if (link()) {
            <a [appLink]="link()" class="text-white underline-offset-4 hover:text-white hover:underline">{{ text() }}</a>
          } @else {
            {{ text() }}
          }
        </p>
        @if (dismissible()) {
          <button type="button" class="absolute right-1 top-1/2 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center text-white/80 hover:text-white" aria-label="Fermer l’annonce" (click)="dismiss()">
            <lucide-icon [img]="icClose" [size]="16" [strokeWidth]="1.5" aria-hidden="true" />
          </button>
        }
      </aside>
    }
  `,
})
export class AnnouncementBarComponent {
  private readonly site = inject(SiteContentService);

  readonly icClose = X;
  readonly text = computed(() => this.site.text('banner.text').trim());
  readonly link = computed(() => this.site.link('banner.link'));
  readonly dismissible = computed(() => this.site.flag('banner.dismissible'));
  /** Texte du bandeau refermé par ce visiteur (lu dans le navigateur après le premier rendu). */
  private readonly dismissed = signal<string | null>(null);

  readonly visible = computed(
    () => this.site.flag('banner.enabled') && !!this.text() && !(this.dismissible() && this.dismissed() === this.text()),
  );

  constructor() {
    afterNextRender(() => {
      try {
        this.dismissed.set(localStorage.getItem(STORAGE_KEY));
      } catch {
        // Stockage indisponible (navigation privée) : le bandeau reste affiché.
      }
    });
  }

  dismiss(): void {
    this.dismissed.set(this.text());
    try {
      localStorage.setItem(STORAGE_KEY, this.text());
    } catch {
      // Sans stockage, le bandeau est seulement masqué jusqu'au prochain chargement.
    }
  }
}
