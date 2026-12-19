import { ChangeDetectionStrategy, Component, ViewEncapsulation, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import {
  BadgePercent,
  Boxes,
  ExternalLink,
  FileText,
  LayoutDashboard,
  LogOut,
  LucideAngularModule,
  Mail,
  Settings,
  Shirt,
  ShoppingCart,
  Tags,
  Trophy,
} from 'lucide-angular';

import { AdminAuthService } from '../../core/services/admin-auth.service';
import { BrandMarkComponent } from '../../shared/components/brand-mark.component';

/**
 * Cadre du back-office : navigation latérale (défilante sur mobile) et styles
 * resserrés propres à l'admin, limités à `.admin` (le design system public
 * garde ses champs et titres plus aérés).
 */
@Component({
  selector: 'app-admin-shell',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, LucideAngularModule, BrandMarkComponent],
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
    @media (min-width: 640px) {
      /* 16 px conservés sur mobile : en dessous, iOS zoome à la saisie. */
      .admin .input { min-height: 40px; font-size: 14px; line-height: 22px; }
    }
  `,
  template: `
    <div class="admin min-h-screen bg-ink-100 lg:flex">
      <aside class="border-b border-line bg-white lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-56 lg:shrink-0 lg:flex-col lg:border-b-0 lg:border-r">
        <div class="flex items-center justify-between gap-2 px-4 py-3 lg:py-5">
          <a routerLink="/admin" class="flex items-center gap-2.5 text-ink no-underline">
            <app-brand-mark [size]="26" />
            <span class="whitespace-nowrap text-[10px] font-medium uppercase tracking-[0.12em] text-ink-500">Back-office</span>
          </a>
          <button type="button" class="btn-ghost btn-sm lg:hidden" (click)="auth.logout()">
            <lucide-icon [img]="icLogout" [size]="16" aria-hidden="true" /> Quitter
          </button>
        </div>
        <nav class="flex gap-1 overflow-x-auto px-3 pb-3 lg:flex-1 lg:flex-col lg:overflow-y-auto lg:pb-0" aria-label="Back-office">
          @for (item of nav; track item.path) {
            <a
              [routerLink]="item.path"
              routerLinkActive="!bg-esper !text-white"
              [routerLinkActiveOptions]="{ exact: item.exact }"
              ariaCurrentWhenActive="page"
              class="flex shrink-0 items-center gap-2.5 px-3 py-2 text-sm text-ink-700 no-underline hover:bg-ink-100 hover:text-ink"
            >
              <lucide-icon [img]="item.icon" [size]="17" aria-hidden="true" />
              {{ item.label }}
            </a>
          }
        </nav>
        <div class="hidden border-t border-line px-3 py-3 lg:block">
          <a href="/" target="_blank" rel="noopener" class="flex items-center gap-2.5 px-3 py-2 text-sm text-ink-500 no-underline hover:text-ink">
            <lucide-icon [img]="icExternal" [size]="16" aria-hidden="true" /> Voir la boutique
          </a>
          <button type="button" class="flex w-full items-center gap-2.5 px-3 py-2 text-left text-sm text-ink-500 hover:bg-ink-100 hover:text-ink" (click)="auth.logout()">
            <lucide-icon [img]="icLogout" [size]="16" aria-hidden="true" /> Se déconnecter
          </button>
        </div>
      </aside>
      <main class="min-w-0 flex-1 px-4 py-5 sm:px-6 lg:px-8 lg:py-7">
        <div class="mx-auto max-w-6xl">
          <router-outlet />
        </div>
      </main>
    </div>
  `,
})
export class AdminShellComponent {
  readonly auth = inject(AdminAuthService);
  readonly icLogout = LogOut;
  readonly icExternal = ExternalLink;
  readonly nav = [
    { path: '/admin', label: 'Tableau de bord', icon: LayoutDashboard, exact: true },
    { path: '/admin/commandes', label: 'Commandes', icon: ShoppingCart, exact: false },
    { path: '/admin/produits', label: 'Produits', icon: Shirt, exact: false },
    { path: '/admin/categories', label: 'Catégories', icon: Tags, exact: false },
    { path: '/admin/stock', label: 'Stock', icon: Boxes, exact: false },
    { path: '/admin/promotions', label: 'Promotions', icon: BadgePercent, exact: false },
    { path: '/admin/concours', label: 'Concours', icon: Trophy, exact: false },
    { path: '/admin/contenus', label: 'Contenus', icon: FileText, exact: false },
    { path: '/admin/messages', label: 'Messages', icon: Mail, exact: false },
    { path: '/admin/reglages', label: 'Réglages', icon: Settings, exact: false },
  ];
}
