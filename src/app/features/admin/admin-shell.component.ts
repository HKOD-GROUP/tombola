import { DOCUMENT } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  HostListener,
  ViewEncapsulation,
  computed,
  effect,
  untracked,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import {
  BadgePercent,
  Boxes,
  ExternalLink,
  FileText,
  GraduationCap,
  CircleQuestionMark,
  LayoutDashboard,
  LogOut,
  LucideAngularModule,
  Mail,
  Palette,
  Menu,
  Settings,
  Shirt,
  ShoppingCart,
  Tags,
  Trophy,
  X,
} from 'lucide-angular';
import { filter, map } from 'rxjs';

import { AdminStats } from '../../core/models/esper.models';
import { AdminApiService } from '../../core/services/admin-api.service';
import { AdminAuthService } from '../../core/services/admin-auth.service';
import { BrandMarkComponent } from '../../shared/components/brand-mark.component';
import { TourOverlayComponent } from './tour/tour-overlay.component';
import { TourService } from './tour/tour.service';

/** Compteur de `GET /admin-console/stats` affiché en pastille sur une entrée. */
type AdminNavBadge = 'toShip' | 'unhandledMessages';

interface AdminNavItem {
  path: string;
  label: string;
  icon: typeof LayoutDashboard;
  /** `true` : active seulement sur l'URL exacte (tableau de bord). */
  exact: boolean;
  badge?: AdminNavBadge;
  /** Libellé lu de la pastille, ex. « à expédier ». */
  badgeLabel?: string;
}

interface AdminNavSection {
  title: string;
  items: AdminNavItem[];
}

/** Navigation du back-office : source unique du tiroir et du titre de la barre supérieure. */
const NAV_SECTIONS: AdminNavSection[] = [
  {
    title: 'Vue d\'ensemble',
    items: [{ path: '/admin', label: 'Tableau de bord', icon: LayoutDashboard, exact: true }],
  },
  {
    title: 'Catalogue',
    items: [
      { path: '/admin/produits', label: 'Produits', icon: Shirt, exact: false },
      { path: '/admin/categories', label: 'Catégories', icon: Tags, exact: false },
      { path: '/admin/stock', label: 'Stock', icon: Boxes, exact: false },
    ],
  },
  {
    title: 'Ventes',
    items: [
      { path: '/admin/commandes', label: 'Commandes', icon: ShoppingCart, exact: false, badge: 'toShip', badgeLabel: 'à expédier' },
      { path: '/admin/promotions', label: 'Promotions', icon: BadgePercent, exact: false },
    ],
  },
  {
    title: 'Concours',
    items: [{ path: '/admin/concours', label: 'Jeu-concours', icon: Trophy, exact: false }],
  },
  {
    title: 'Contenus et apparence',
    items: [
      { path: '/admin/contenus', label: 'Contenus', icon: FileText, exact: false },
      { path: '/admin/apparence', label: 'Apparence et textes', icon: Palette, exact: false },
      { path: '/admin/messages', label: 'Messages', icon: Mail, exact: false, badge: 'unhandledMessages', badgeLabel: 'non traités' },
      { path: '/admin/reglages', label: 'Réglages', icon: Settings, exact: false },
    ],
  },
  {
    title: 'Aide',
    items: [{ path: '/admin/formation', label: 'Formation', icon: GraduationCap, exact: false }],
  },
];

const FOCUSABLE = 'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Cadre du back-office : barre supérieure fixe (burger, marque, titre de la
 * page, accès au site et déconnexion) et tiroir de navigation latéral, sur
 * mobile comme sur ordinateur. Styles resserrés propres à l'admin, limités à
 * `.admin` (le design system public garde ses champs et titres plus aérés).
 *
 * Tiroir : `role="dialog"` modal, focus placé sur « Fermer » puis piégé,
 * fermeture par Échap, clic sur le voile ou navigation, focus rendu au burger ;
 * `inert` quand il est fermé, défilement du fond bloqué quand il est ouvert.
 */
@Component({
  selector: 'app-admin-shell',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, LucideAngularModule, BrandMarkComponent, TourOverlayComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  styles: `
    .admin h1 { font-size: 24px; line-height: 30px; }
    .admin h2 { font-size: 16px; line-height: 24px; font-weight: 500; letter-spacing: 0; }
    .admin h3 { font-size: 14px; line-height: 20px; font-weight: 500; letter-spacing: 0; }
    .admin .label { margin-bottom: 6px; }
    .admin .input { min-height: 42px; padding: 8px 12px; }
    .admin select.input { padding-right: 38px; background-position: right 12px center; }
    .admin textarea.input { min-height: 96px; }
    .admin input[type='color'].input { padding: 3px; }
    .admin .table-admin td { vertical-align: middle; }
    /* Squelettes : un ton plus soutenu que sur le site public, pour rester lisibles sur les cartes blanches posées sur fond gris. */
    .admin .skeleton { background-color: #E9E9E6; }
    @media (min-width: 640px) {
      /* 16 px conservés sur mobile : en dessous, iOS zoome à la saisie. */
      .admin .input { min-height: 40px; font-size: 14px; line-height: 22px; }
    }
    .admin-nav-link.is-active { background: #F1F6F3; color: #025532; font-weight: 500; }
    .admin-nav-link.is-active .admin-nav-bar { opacity: 1; }
    @media (prefers-reduced-motion: reduce) {
      .admin-drawer-panel, .admin-drawer-veil { transition: none !important; }
    }
  `,
  template: `
    <div class="admin min-h-screen bg-ink-100">
      <header class="sticky top-0 z-40 border-b border-line bg-white/95 backdrop-blur" [attr.inert]="open() ? '' : null">
        <div class="flex h-14 items-center gap-1 px-2 sm:gap-2 sm:px-4">
          <button
            #burger
            type="button"
            class="flex h-11 w-11 shrink-0 items-center justify-center text-ink transition-colors hover:bg-ink-100 hover:text-esper"
            aria-label="Ouvrir le menu"
            aria-haspopup="dialog"
            aria-controls="menu-admin"
            data-tour="shell-burger"
            [attr.aria-expanded]="open()"
            (click)="open.set(true)"
          >
            <lucide-icon [img]="icMenu" [size]="22" [strokeWidth]="1.5" aria-hidden="true" />
          </button>

          <a routerLink="/admin" class="flex h-11 shrink-0 items-center gap-3 px-1 text-esper no-underline" aria-label="ESPER, administration : tableau de bord">
            <app-brand-mark [size]="24" />
            <span class="hidden whitespace-nowrap border-l border-line pl-3 text-[10px] font-medium uppercase tracking-[0.14em] text-ink-500 sm:block">Administration</span>
          </a>

          <p class="ml-2 min-w-0 flex-1 truncate border-l border-line pl-3 text-sm font-medium text-ink sm:ml-1" aria-live="polite" data-tour="shell-title">
            {{ pageTitle() }}
          </p>

          <a
            routerLink="/admin/formation"
            class="flex h-11 min-w-11 shrink-0 items-center justify-center gap-2 px-2 text-sm text-ink-700 no-underline transition-colors hover:bg-ink-100 hover:text-esper sm:px-3"
            aria-label="Formation : apprendre à utiliser l’administration"
            data-tour="shell-formation"
          >
            <span class="flex"><lucide-icon [img]="icFormation" [size]="18" [strokeWidth]="1.5" aria-hidden="true" /></span>
            <span class="hidden md:inline">Formation</span>
          </a>

          <a
            href="/"
            target="_blank"
            rel="noopener"
            class="flex h-11 min-w-11 shrink-0 items-center justify-center gap-2 px-2 text-sm text-ink-700 no-underline transition-colors hover:bg-ink-100 hover:text-esper sm:px-3"
            aria-label="Voir le site (nouvel onglet)"
            data-tour="shell-site"
          >
            <lucide-icon [img]="icExternal" [size]="18" [strokeWidth]="1.5" aria-hidden="true" />
            <span class="hidden md:inline">Voir le site</span>
          </a>
          <button
            type="button"
            class="flex h-11 min-w-11 shrink-0 items-center justify-center gap-2 px-2 text-sm text-ink-700 transition-colors hover:bg-ink-100 hover:text-esper sm:px-3"
            aria-label="Déconnexion"
            data-tour="shell-logout"
            (click)="auth.logout()"
          >
            <lucide-icon [img]="icLogout" [size]="18" [strokeWidth]="1.5" aria-hidden="true" />
            <span class="hidden md:inline">Déconnexion</span>
          </button>
        </div>
      </header>

      <!-- Pendant une visite guidée, une marge basse permet d'amener n'importe quelle cible en haut de l'écran. -->
      <main class="min-w-0 px-4 py-5 sm:px-6 lg:px-8 lg:py-7" [attr.inert]="open() ? '' : null" [style.padding-bottom]="tour.active() ? '70vh' : null">
        <div class="mx-auto max-w-6xl">
          @if (tour.inviteVisible()) {
            <aside class="mb-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border border-line border-l-2 border-l-esper bg-white px-4 py-3" aria-label="Invitation à la formation" data-tour="shell-invite">
              <p class="min-w-0 flex-1 basis-56 text-sm text-ink-700">
                <strong class="font-medium text-ink">Première visite ?</strong>
                Une visite guidée de quelques minutes vous montre le menu et le tableau de bord. Elle ne modifie rien.
              </p>
              <div class="flex flex-wrap items-center gap-1">
                <button type="button" class="btn-primary btn-sm" (click)="tour.start('decouverte')">Démarrer la découverte</button>
                <button type="button" class="btn-ghost btn-sm" (click)="tour.postponeInvite()">Plus tard</button>
                <button type="button" class="btn-ghost btn-sm" (click)="tour.refuseInvite()">Ne plus proposer</button>
              </div>
            </aside>
          }
          @if (helpModule(); as help) {
            <div class="-mt-2 mb-1 flex justify-end">
              <button
                type="button"
                class="inline-flex min-h-9 items-center gap-1.5 px-1 text-xs text-ink-600 underline-offset-4 transition-colors hover:text-esper hover:underline"
                [attr.aria-label]="'Aide sur cette page : lancer la formation « ' + help.title + ' »'"
                data-tour="shell-help"
                (click)="tour.startForUrl(url())"
              >
                <span class="flex"><lucide-icon [img]="icHelp" [size]="15" [strokeWidth]="1.5" aria-hidden="true" /></span>
                Aide sur cette page
              </button>
            </div>
          }
          <router-outlet />
        </div>
      </main>

      <div class="fixed inset-0 z-50" [class.pointer-events-none]="!open()" [attr.inert]="open() ? null : ''">
        <div
          class="admin-drawer-veil absolute inset-0 bg-ink/45 transition-opacity duration-300 ease-esper"
          [class.opacity-0]="!open()"
          aria-hidden="true"
          (click)="close()"
        ></div>

        <div
          #panel
          id="menu-admin"
          role="dialog"
          aria-modal="true"
          aria-label="Menu de l'administration"
          data-tour="nav-panel"
          class="admin-drawer-panel absolute inset-y-0 left-0 flex w-[86vw] max-w-[340px] flex-col bg-white transition-transform duration-300 ease-esper"
          [class.-translate-x-full]="!open()"
          [class.shadow-lift]="open()"
          (keydown)="trapFocus($event)"
          (click)="onPanelClick($event)"
        >
          <div class="flex h-14 shrink-0 items-center justify-between border-b border-line pl-5 pr-2">
            <span class="flex items-center gap-3 text-esper">
              <app-brand-mark [size]="24" />
              <span class="whitespace-nowrap border-l border-line pl-3 text-[10px] font-medium uppercase tracking-[0.14em] text-ink-500">Administration</span>
            </span>
            <button
              #closeButton
              type="button"
              class="flex h-11 w-11 items-center justify-center text-ink transition-colors hover:bg-ink-100 hover:text-esper"
              aria-label="Fermer le menu"
              data-tour="nav-close"
              (click)="close()"
            >
              <lucide-icon [img]="icClose" [size]="22" [strokeWidth]="1.5" aria-hidden="true" />
            </button>
          </div>

          <nav class="flex-1 overflow-y-auto overscroll-contain px-3 pb-6 pt-2" aria-label="Administration" data-tour="nav-list">
            @for (section of sections; track section.title; let s = $index) {
              <p class="px-3 pb-2 pt-5 text-[10px] font-medium uppercase tracking-[0.16em] text-ink-500" [id]="'menu-admin-section-' + s">
                {{ section.title }}
              </p>
              <ul [attr.aria-labelledby]="'menu-admin-section-' + s">
                @for (item of section.items; track item.path) {
                  <li>
                    <a
                      [routerLink]="item.path"
                      routerLinkActive="is-active"
                      [routerLinkActiveOptions]="{ exact: item.exact }"
                      ariaCurrentWhenActive="page"
                      [attr.data-tour]="'nav:' + item.path"
                      class="admin-nav-link relative flex min-h-[46px] items-center gap-3 px-3 text-[15px] text-ink-700 no-underline transition-colors hover:bg-ink-100 hover:text-ink"
                    >
                      <span class="admin-nav-bar absolute inset-y-0 left-0 w-0.5 bg-esper opacity-0" aria-hidden="true"></span>
                      <span class="flex h-5 w-5 shrink-0 items-center justify-center">
                        <lucide-icon [img]="item.icon" [size]="19" [strokeWidth]="1.5" aria-hidden="true" />
                      </span>
                      <span class="min-w-0 flex-1 truncate">{{ item.label }}</span>
                      @if (badgeOf(item); as count) {
                        <span class="flex h-[22px] min-w-[22px] shrink-0 items-center justify-center rounded-full bg-esper px-1.5 text-[11px] font-medium leading-none text-white">
                          <span aria-hidden="true">{{ count > 99 ? '99+' : count }}</span>
                          <span class="sr-only">{{ count }} {{ item.badgeLabel }}</span>
                        </span>
                      } @else if (item.badge && statsPending()) {
                        <span class="skeleton h-[22px] w-[22px] shrink-0 !rounded-full" aria-hidden="true"></span>
                      }
                    </a>
                  </li>
                }
              </ul>
            }
          </nav>

          <div class="shrink-0 border-t border-line px-3 py-2">
            <a
              href="/"
              target="_blank"
              rel="noopener"
              class="flex min-h-[46px] items-center gap-3 px-3 text-[15px] text-ink-700 no-underline transition-colors hover:bg-ink-100 hover:text-ink"
            >
              <span class="flex h-5 w-5 shrink-0 items-center justify-center">
                <lucide-icon [img]="icExternal" [size]="19" [strokeWidth]="1.5" aria-hidden="true" />
              </span>
              Voir le site
            </a>
            <button
              type="button"
              class="flex min-h-[46px] w-full items-center gap-3 px-3 text-left text-[15px] text-ink-700 transition-colors hover:bg-ink-100 hover:text-ink"
              (click)="logout()"
            >
              <span class="flex h-5 w-5 shrink-0 items-center justify-center">
                <lucide-icon [img]="icLogout" [size]="19" [strokeWidth]="1.5" aria-hidden="true" />
              </span>
              Déconnexion
            </button>
          </div>
        </div>
      </div>

      <app-tour-overlay />
    </div>
  `,
})
export class AdminShellComponent {
  readonly auth = inject(AdminAuthService);
  readonly tour = inject(TourService);
  private readonly api = inject(AdminApiService);
  private readonly router = inject(Router);
  private readonly document = inject(DOCUMENT);
  private readonly destroyRef = inject(DestroyRef);

  private readonly burger = viewChild.required<ElementRef<HTMLButtonElement>>('burger');
  private readonly panel = viewChild.required<ElementRef<HTMLElement>>('panel');
  private readonly closeButton = viewChild.required<ElementRef<HTMLButtonElement>>('closeButton');

  readonly icMenu = Menu;
  readonly icClose = X;
  readonly icLogout = LogOut;
  readonly icExternal = ExternalLink;
  readonly icFormation = GraduationCap;
  readonly icHelp = CircleQuestionMark;
  readonly sections = NAV_SECTIONS;

  readonly open = signal(false);
  /** Compteurs des pastilles ; `null` tant que (ou si) les statistiques ne sont pas disponibles. */
  private readonly stats = signal<AdminStats | null>(null);
  /** Vrai tant que les compteurs sont demandés : une pastille squelette tient leur place. */
  readonly statsPending = signal(true);

  readonly url = toSignal(
    this.router.events.pipe(
      filter((e): e is NavigationEnd => e instanceof NavigationEnd),
      map((e) => e.urlAfterRedirects),
    ),
    { initialValue: this.router.url },
  );

  /** Titre de la page courante : entrée de navigation dont le chemin préfixe l'URL (la plus précise). */
  readonly pageTitle = computed(() => {
    const path = this.url().split(/[?#]/)[0];
    let best: AdminNavItem | null = null;
    for (const section of NAV_SECTIONS) {
      for (const item of section.items) {
        const match = item.exact ? path === item.path : path === item.path || path.startsWith(item.path + '/');
        if (match && (!best || item.path.length > best.path.length)) {
          best = item;
        }
      }
    }
    return best?.label ?? 'Administration';
  });

  /** Module de formation de l'écran courant (bouton « Aide sur cette page ») ; aucun sur le centre de formation. */
  readonly helpModule = computed(() => (this.url().split(/[?#]/)[0].startsWith('/admin/formation') ? null : this.tour.moduleForUrl(this.url())));

  constructor() {
    // La formation ouvre et referme le tiroir pour ses étapes (ne réagit qu'à ses propres demandes).
    effect(
      () => {
        const wanted = this.tour.drawerWanted();
        untracked(() => this.open.set(wanted));
      },
      { allowSignalWrites: true },
    );

    let wasOpen = false;
    effect(() => {
      const open = this.open();
      // Pas de défilement de la page derrière le tiroir.
      this.document.body.style.overflow = open ? 'hidden' : '';
      if (open) {
        this.loadStats();
        // Après la levée de `inert` par le rendu.
        setTimeout(() => this.tour.active() || this.closeButton().nativeElement.focus(), 50);
      } else if (wasOpen) {
        // Après la levée de `inert` sur la barre supérieure.
        setTimeout(() => this.tour.active() || this.burger().nativeElement.focus(), 0);
      }
      wasOpen = open;
    });

    this.router.events
      .pipe(
        filter((e) => e instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe(() => this.close());

    this.destroyRef.onDestroy(() => (this.document.body.style.overflow = ''));
    this.loadStats();
  }

  badgeOf(item: AdminNavItem): number {
    return item.badge ? (this.stats()?.[item.badge] ?? 0) : 0;
  }

  close(): void {
    this.open.set(false);
  }

  logout(): void {
    this.close();
    this.auth.logout();
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.open()) {
      this.close();
    }
  }

  /** Un clic sur une entrée ferme le tiroir, même si la navigation ne change pas d'URL. */
  onPanelClick(event: MouseEvent): void {
    if ((event.target as HTMLElement | null)?.closest('a[href]')) {
      this.close();
    }
  }

  trapFocus(event: KeyboardEvent): void {
    if (event.key !== 'Tab') {
      return;
    }
    const focusable = Array.from(this.panel().nativeElement.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
      (el) => el.offsetParent !== null,
    );
    if (!focusable.length) {
      return;
    }
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    const current = this.document.activeElement;
    if (event.shiftKey && current === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && current === last) {
      event.preventDefault();
      first.focus();
    }
  }

  /** Pastilles facultatives : une erreur (réseau, session) laisse simplement le menu sans compteur. */
  private loadStats(): void {
    this.api
      .stats()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (stats) => {
          this.stats.set(stats);
          this.statsPending.set(false);
        },
        error: () => this.statsPending.set(false),
      });
  }

}
