import { ChangeDetectionStrategy, Component, effect, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';

import { SeoService } from '../../core/services/seo.service';
import { MarkdownComponent } from '../../shared/components/markdown.component';
import { CONTEST_DEFAULT_TITLE } from './contest-page.component';
import { ContestService } from './contest.service';

/**
 * `/jeu-concours/reglement` : règlement du jeu concours (`rulesBody`, Markdown).
 * Même garde que `/jeu-concours` : inaccessible si le concours est désactivé.
 */
@Component({
  selector: 'app-contest-rules',
  standalone: true,
  imports: [RouterLink, MarkdownComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <article class="container-page pb-20 pt-14 sm:pb-28 sm:pt-24" [attr.aria-busy]="!loaded()">
      <header class="max-w-prose border-b border-ink pb-8">
        <p class="eyebrow !text-esper">Jeu concours</p>
        <h1 class="mt-4 text-3xl font-normal sm:text-5xl">Règlement du jeu</h1>
        <p class="mt-4 text-sm font-light text-ink-500">{{ contest()?.title || defaultTitle }}</p>
      </header>

      @if (contest()?.rulesBody; as body) {
        <app-markdown class="mt-10 sm:mt-12" [source]="body" />
      } @else if (loaded()) {
        <div class="mt-10 max-w-prose sm:mt-12">
          <p class="lead">
            @if (contest()) {
              Le règlement sera publié prochainement.
            } @else {
              Le règlement est momentanément indisponible. Merci de réessayer dans quelques instants.
            }
          </p>
        </div>
      } @else {
        <div class="mt-10 max-w-prose sm:mt-12" aria-hidden="true">
          <div class="skeleton-title mb-6 w-1/2"></div>
          <div class="space-y-3">
            <div class="skeleton-text w-11/12"></div>
            <div class="skeleton-text w-full"></div>
            <div class="skeleton-text w-10/12"></div>
            <div class="skeleton-text w-full"></div>
            <div class="skeleton-text w-7/12"></div>
          </div>
          <div class="mt-8 space-y-3">
            <div class="skeleton-text w-full"></div>
            <div class="skeleton-text w-11/12"></div>
            <div class="skeleton-text w-full"></div>
            <div class="skeleton-text w-1/2"></div>
          </div>
        </div>
        <p class="sr-only" role="status">Chargement du règlement…</p>
      }

      <div class="mt-12 flex max-w-prose flex-wrap items-center gap-x-8 gap-y-4 border-t border-line pt-8">
        <a routerLink="/jeu-concours" class="link-label">Retour au jeu concours</a>
        <a routerLink="/collection" class="link-label">Voir la collection</a>
      </div>
    </article>
  `,
})
export class ContestRulesComponent {
  private readonly contests = inject(ContestService);
  private readonly seo = inject(SeoService);
  private readonly router = inject(Router);

  readonly defaultTitle = CONTEST_DEFAULT_TITLE;
  readonly contest = this.contests.contest;
  readonly loaded = this.contests.loaded;

  constructor() {
    this.contests.load().subscribe();

    effect(() => {
      const title = this.contest()?.title?.trim() || CONTEST_DEFAULT_TITLE;
      this.seo.apply({
        title: `Règlement du jeu concours | ESPER`,
        description: `Règlement complet : ${title}. Conditions de participation, lots, tirage au sort.`,
        canonicalPath: '/jeu-concours/reglement',
      });
    });

    // Concours désactivé entre-temps : plus rien à montrer.
    effect(() => {
      if (this.loaded() && !this.contest() && !this.contests.error()) {
        void this.router.navigateByUrl('/');
      }
    });
  }
}
