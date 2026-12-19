import { ChangeDetectionStrategy, Component, computed, effect, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';

import { ContestStatus, PublicContestPrize } from '../../core/models/esper.models';
import { SeoService } from '../../core/services/seo.service';
import { ShopService } from '../../core/services/shop.service';
import { formatDateTimeLong, formatEuros, plural } from '../../core/utils/format';
import { BrandMarkComponent } from '../../shared/components/brand-mark.component';
import { MarkdownComponent } from '../../shared/components/markdown.component';
import { VisualComponent } from '../../shared/components/visual.component';
import { ContestCountdownComponent } from './components/contest-countdown.component';
import { ContestService } from './contest.service';

export const CONTEST_DEFAULT_TITLE = 'Jeu concours de lancement ESPER';
export const CONTEST_TAGLINE = 'Tentez de gagner l’un de nos lots.';

interface StatusInfo {
  badge: string;
  css: string;
  /** Phrase d'état affichée sous l'accroche. */
  message: string;
}

const STATUS: Record<ContestStatus, StatusInfo> = {
  UPCOMING: { badge: 'Bientôt ouvert', css: 'badge-ink', message: 'Le jeu concours n’a pas encore commencé.' },
  OPEN: { badge: 'En cours', css: 'badge-go', message: 'Le jeu concours est ouvert.' },
  CLOSED: { badge: 'Participations closes', css: 'badge-dark', message: 'Les participations sont closes. Merci à toutes et à tous.' },
  DRAWN: { badge: 'Tirage effectué', css: 'badge-dark', message: 'Le tirage au sort a eu lieu.' },
};

/**
 * `/jeu-concours` (contrat section 12) : accroche, statut et compte à rebours,
 * lots, dates, « comment participer » (barème `centsPerEntry`), organisateur
 * et commissaire de justice, règlement, retour vers la boutique.
 *
 * Accessible seulement si le concours est activé (`contestEnabledGuard`, qui a
 * déjà chargé le concours). Si l'API du concours est injoignable, une page
 * d'attente sobre s'affiche ; si le concours est désactivé entre-temps, retour
 * à l'accueil.
 */
@Component({
  selector: 'app-contest-page',
  standalone: true,
  imports: [RouterLink, VisualComponent, MarkdownComponent, BrandMarkComponent, ContestCountdownComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './contest-page.component.html',
})
export class ContestPageComponent {
  private readonly contests = inject(ContestService);
  private readonly shopService = inject(ShopService);
  private readonly seo = inject(SeoService);
  private readonly router = inject(Router);

  readonly defaultTitle = CONTEST_DEFAULT_TITLE;
  readonly tagline = CONTEST_TAGLINE;
  readonly formatEuros = formatEuros;
  readonly formatDateTimeLong = formatDateTimeLong;

  readonly contest = this.contests.contest;
  readonly loaded = this.contests.loaded;
  readonly teaser = computed(() => this.contest()?.teaser?.trim() || this.shopService.view().contestTeaser?.trim() || '');

  readonly status = computed<StatusInfo | null>(() => {
    const status = this.contest()?.status;
    return status ? (STATUS[status] ?? null) : null;
  });

  /** L'achat ne donne des participations que pendant le concours : l'appel à la boutique reste, le libellé change. */
  readonly canParticipate = computed(() => {
    const status = this.contest()?.status;
    return status === 'OPEN' || status === 'UPCOMING';
  });

  /** Prochaine échéance, pour le compte à rebours. */
  readonly countdown = computed<{ label: string; target: string } | null>(() => {
    const c = this.contest();
    if (!c) {
      return null;
    }
    if (c.status === 'UPCOMING' && c.startsAt) {
      return { label: 'Ouverture dans', target: c.startsAt };
    }
    if (c.status === 'OPEN' && c.endsAt) {
      return { label: 'Clôture dans', target: c.endsAt };
    }
    if (c.status === 'CLOSED' && c.drawAt) {
      return { label: 'Tirage au sort dans', target: c.drawAt };
    }
    return null;
  });

  readonly dates = computed(() => {
    const c = this.contest();
    return [
      { label: 'Ouverture', value: c?.startsAt },
      { label: 'Clôture des participations', value: c?.endsAt },
      { label: 'Tirage au sort', value: c?.drawAt },
    ].filter((d): d is { label: string; value: string } => !!d.value);
  });

  /** Barème lisible ; `null` si `centsPerEntry` est absent ou invalide (on n'invente pas de règle). */
  readonly scale = computed(() => {
    const cents = this.contest()?.centsPerEntry;
    if (typeof cents !== 'number' || !(cents > 0)) {
      return null;
    }
    // Exemple volontairement entre deux tranches : montre que seules les tranches complètes comptent.
    const exampleCents = Math.round(cents * 2.5);
    return {
      perEntry: formatEuros(cents, true),
      exampleAmount: formatEuros(exampleCents, true),
      exampleEntries: plural(Math.floor(exampleCents / cents), 'participation'),
    };
  });

  readonly winners = computed(() => (this.contest()?.prizes ?? []).filter((p) => !!p.winningTicket));

  constructor() {
    this.shopService.load().subscribe();
    this.contests.load().subscribe();

    effect(() => {
      const c = this.contest();
      const title = c?.title?.trim() || CONTEST_DEFAULT_TITLE;
      this.seo.apply({
        title: `${title} | ESPER`,
        description: this.teaser() || `${CONTEST_DEFAULT_TITLE} — ${CONTEST_TAGLINE}`,
        canonicalPath: '/jeu-concours',
      });
    });

    // Concours désactivé pendant la visite (rechargement à l'échéance) : plus rien à montrer.
    effect(() => {
      if (this.loaded() && !this.contest() && !this.contests.error()) {
        void this.router.navigateByUrl('/');
      }
    });
  }

  /** L'échéance affichée est atteinte : le statut a changé côté back. */
  refresh(): void {
    this.contests.load(true).subscribe();
  }

  rankLabel(prize: PublicContestPrize): string {
    return prize.rank === 1 ? '1er lot' : `${prize.rank}e lot`;
  }
}
