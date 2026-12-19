import { Directive, computed, inject, input } from '@angular/core';
import { Router } from '@angular/router';

/**
 * Lien dont l'adresse est configurable dans le back-office : un chemin du site
 * (`/collection`) est suivi par le routeur sans rechargement, une adresse
 * externe s'ouvre dans un nouvel onglet. À poser sur un `<a>`.
 */
@Directive({
  selector: 'a[appLink]',
  standalone: true,
  host: {
    '[attr.href]': 'url() || null',
    '[attr.target]': 'external() ? "_blank" : null',
    '[attr.rel]': 'external() ? "noopener noreferrer" : null',
    '(click)': 'onClick($event)',
  },
})
export class SiteLinkDirective {
  private readonly router = inject(Router);

  readonly url = input<string | null | undefined>('', { alias: 'appLink' });
  readonly external = computed(() => /^https?:\/\//i.test(this.url() ?? ''));

  onClick(event: MouseEvent): void {
    const url = this.url();
    if (!url || !url.startsWith('/') || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) {
      return;
    }
    event.preventDefault();
    void this.router.navigateByUrl(url);
  }
}
