import { Routes } from '@angular/router';

import { adminGuard } from '../../core/guards/admin.guard';
import { unsavedChangesGuard } from './unsaved-changes.guard';

/** Back-office de la boutique (CSR uniquement, cf. `server.ts`), chargé à la demande. */
export const ADMIN_ROUTES: Routes = [
  {
    path: 'connexion',
    loadComponent: () => import('./login.component').then((m) => m.AdminLoginComponent),
  },
  {
    path: '',
    canActivate: [adminGuard],
    loadComponent: () => import('./admin-shell.component').then((m) => m.AdminShellComponent),
    children: [
      { path: '', pathMatch: 'full', loadComponent: () => import('./dashboard.component').then((m) => m.AdminDashboardComponent) },
      { path: 'produits', loadComponent: () => import('./products.component').then((m) => m.AdminProductsComponent) },
      {
        path: 'produits/nouveau',
        canDeactivate: [unsavedChangesGuard],
        loadComponent: () => import('./product-edit.component').then((m) => m.AdminProductEditComponent),
      },
      {
        path: 'produits/:id',
        canDeactivate: [unsavedChangesGuard],
        loadComponent: () => import('./product-edit.component').then((m) => m.AdminProductEditComponent),
      },
      { path: 'categories', loadComponent: () => import('./categories.component').then((m) => m.AdminCategoriesComponent) },
      { path: 'stock', loadComponent: () => import('./stock.component').then((m) => m.AdminStockComponent) },
      { path: 'commandes', loadComponent: () => import('./orders.component').then((m) => m.AdminOrdersComponent) },
      { path: 'commandes/:id', loadComponent: () => import('./order-detail.component').then((m) => m.AdminOrderDetailComponent) },
      { path: 'promotions', loadComponent: () => import('./promotions.component').then((m) => m.AdminPromotionsComponent) },
      {
        path: 'concours',
        loadComponent: () => import('./contest-shell.component').then((m) => m.AdminContestShellComponent),
        children: [
          {
            path: '',
            pathMatch: 'full',
            canDeactivate: [unsavedChangesGuard],
            loadComponent: () => import('./contest-settings.component').then((m) => m.AdminContestSettingsComponent),
          },
          { path: 'lots', loadComponent: () => import('./contest-prizes.component').then((m) => m.AdminContestPrizesComponent) },
          { path: 'participations', loadComponent: () => import('./contest-entries.component').then((m) => m.AdminContestEntriesComponent) },
          { path: 'tirage', loadComponent: () => import('./contest-draw.component').then((m) => m.AdminContestDrawComponent) },
          { path: '**', redirectTo: '' },
        ],
      },
      {
        path: 'contenus',
        canDeactivate: [unsavedChangesGuard],
        loadComponent: () => import('./pages.component').then((m) => m.AdminPagesComponent),
      },
      {
        path: 'apparence',
        canDeactivate: [unsavedChangesGuard],
        loadComponent: () => import('./appearance.component').then((m) => m.AdminAppearanceComponent),
      },
      { path: 'messages', loadComponent: () => import('./messages.component').then((m) => m.AdminMessagesComponent) },
      {
        path: 'reglages',
        canDeactivate: [unsavedChangesGuard],
        loadComponent: () => import('./settings.component').then((m) => m.AdminSettingsComponent),
      },
      { path: 'formation', loadComponent: () => import('./formation.component').then((m) => m.AdminFormationComponent) },
      { path: '**', redirectTo: '' },
    ],
  },
];
