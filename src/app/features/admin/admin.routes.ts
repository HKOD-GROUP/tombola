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
        path: 'contenus',
        canDeactivate: [unsavedChangesGuard],
        loadComponent: () => import('./pages.component').then((m) => m.AdminPagesComponent),
      },
      { path: 'messages', loadComponent: () => import('./messages.component').then((m) => m.AdminMessagesComponent) },
      {
        path: 'reglages',
        canDeactivate: [unsavedChangesGuard],
        loadComponent: () => import('./settings.component').then((m) => m.AdminSettingsComponent),
      },
      { path: '**', redirectTo: '' },
    ],
  },
];
