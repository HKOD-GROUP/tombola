import { Route, Routes, UrlSegment } from '@angular/router';

import { Universe, universeBySlug, universeInfo } from './core/models/esper.models';
import { SeoConfig } from './core/services/seo.service';
import { contestEnabledGuard } from './features/contest/contest.guard';

const seo = (config: SeoConfig) => ({ seo: config });

/** Page de contenu Markdown servie par `GET /public/pages/{slug}` (voir `ContentPageComponent`). */
const contentPage = (slug: string, title: string, description: string) => ({
  path: slug,
  loadComponent: () => import('./features/content/content-page.component').then((m) => m.ContentPageComponent),
  data: { ...seo({ title: `${title} | ESPER`, description }), contentSlug: slug, contentTitle: title },
});

/** Page d'univers (`/homme`, `/femme`, `/enfant`) : `data.universe` est lié à l'entrée du composant. */
const universePage = (universe: Universe, label: string): Route => ({
  path: universeInfo(universe).slug,
  loadComponent: () => import('./features/catalog/universe.component').then((m) => m.UniverseComponent),
  data: {
    ...seo({
      title: `Collection ${label} | ESPER`,
      description: `La collection ${label} ESPER : des pièces premium, modernes et intemporelles. 10 % du chiffre d’affaires reversés à des associations.`,
    }),
    universe,
  },
});

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    loadComponent: () => import('./features/home/home.component').then((m) => m.HomeComponent),
    data: seo({
      siteDefault: true,
      title: 'ESPER — Vêtements de créateur pour homme, femme et enfant',
      description:
        'ESPER, marque de créateur premium et engagée : vêtements pour homme, femme et enfant. 10 % du chiffre d’affaires reversés à des associations.',
    }),
  },

  /* ======================================================================
     ROUTES BOUTIQUE (contrat, section 8)

     Ordre significatif : les chemins fixes d'abord, la route paramétrée
     `:universe/:categorySlug` en dernier, protégée par un `canMatch` qui ne
     laisse passer que `homme`, `femme` et `enfant` (sinon elle avalerait
     `paiement/succes`, `mes-commandes/:token`…).

     Fiche produit et liste de catégorie n'ont pas de `data.seo` : leur titre
     dépend de l'API, le composant appelle `SeoService` lui-même.
     `server.ts` sert /panier, /commande, /paiement, /mes-commandes en CSR seul.
     ====================================================================== */
  {
    path: 'collection',
    loadComponent: () => import('./features/catalog/collection.component').then((m) => m.CollectionComponent),
    data: seo({
      title: 'Toute la collection | ESPER',
      description:
        'Toute la collection ESPER pour homme, femme et enfant : des pièces premium, modernes et intemporelles. 10 % du chiffre d’affaires reversés à des associations.',
    }),
  },
  universePage('MEN', 'Homme'),
  universePage('WOMEN', 'Femme'),
  universePage('KIDS', 'Enfant'),
  {
    path: 'produit/:slug',
    loadComponent: () => import('./features/product/product.component').then((m) => m.ProductComponent),
  },
  {
    path: 'recherche',
    loadComponent: () => import('./features/catalog/search.component').then((m) => m.SearchComponent),
    data: seo({ title: 'Rechercher | ESPER', description: 'Rechercher un article dans la collection ESPER.', noindex: true }),
  },
  {
    path: 'panier',
    loadComponent: () => import('./features/cart/cart.component').then((m) => m.CartComponent),
    data: seo({ title: 'Panier | ESPER', description: 'Votre panier ESPER.', noindex: true }),
  },
  {
    path: 'commande',
    loadComponent: () => import('./features/checkout/checkout.component').then((m) => m.CheckoutComponent),
    data: seo({ title: 'Commande | ESPER', description: 'Vos coordonnées et votre adresse de livraison.', noindex: true }),
  },
  {
    path: 'commande/paiement/:reference',
    loadComponent: () => import('./features/payment/payment.component').then((m) => m.PaymentComponent),
    data: seo({ title: 'Paiement sécurisé | ESPER', description: 'Réglez votre commande.', noindex: true }),
  },
  {
    path: 'paiement/succes',
    loadComponent: () => import('./features/payment-result/payment-success.component').then((m) => m.PaymentSuccessComponent),
    data: seo({ title: 'Merci pour votre commande | ESPER', description: 'Confirmation de commande.', noindex: true }),
  },
  {
    path: 'paiement/annule',
    loadComponent: () => import('./features/payment-result/payment-cancel.component').then((m) => m.PaymentCancelComponent),
    data: seo({ title: 'Paiement interrompu | ESPER', description: 'Votre paiement n’a pas été finalisé.', noindex: true }),
  },
  {
    path: 'mes-commandes',
    loadComponent: () => import('./features/orders/request-link.component').then((m) => m.RequestLinkComponent),
    data: seo({ title: 'Suivre ma commande | ESPER', description: 'Recevez un lien pour consulter vos commandes.', noindex: true }),
  },
  {
    path: 'mes-commandes/:token',
    loadComponent: () => import('./features/orders/my-orders.component').then((m) => m.MyOrdersComponent),
    data: seo({ title: 'Mes commandes | ESPER', description: 'Vos commandes ESPER et leur suivi.', noindex: true }),
  },
  {
    path: ':universe/:categorySlug',
    canMatch: [(_route: Route, segments: UrlSegment[]) => !!universeBySlug(segments[0]?.path)],
    loadComponent: () => import('./features/catalog/category.component').then((m) => m.CategoryComponent),
  },
  /* ===================== fin des routes boutique ===================== */

  {
    path: 'notre-histoire',
    loadComponent: () => import('./features/story/story.component').then((m) => m.StoryComponent),
    data: seo({
      title: 'Notre histoire | ESPER',
      description:
        'ESPER est née d’une conviction : la réussite prend une autre dimension lorsqu’elle profite aussi aux autres. L’origine du nom, l’emblème et notre engagement.',
    }),
  },
  {
    path: 'contact',
    loadComponent: () => import('./features/contact/contact.component').then((m) => m.ContactComponent),
    data: seo({ title: 'Nous contacter | ESPER', description: 'Une question sur une commande, une taille ou la livraison ? Écrivez-nous.' }),
  },
  contentPage('livraison-retours', 'Livraison et retours', 'Modes et délais de livraison, conditions de retour et d’échange.'),
  contentPage('faq', 'Questions fréquentes', 'Les réponses aux questions les plus fréquentes sur les commandes, les tailles et la livraison.'),
  contentPage('mentions-legales', 'Mentions légales', 'Éditeur, hébergeur et contact du site.'),
  contentPage('cgv', 'Conditions générales de vente', 'Conditions générales de vente de la boutique ESPER.'),
  contentPage('cgu', 'Conditions générales d’utilisation', 'Conditions générales d’utilisation du site ESPER.'),
  contentPage('confidentialite', 'Politique de confidentialité', 'Comment vos données personnelles sont utilisées et protégées.'),
  {
    // Pages libres créées dans le back-office (Contenus) : titre et description posés par le composant.
    path: 'pages/:slug',
    loadComponent: () => import('./features/content/content-page.component').then((m) => m.ContentPageComponent),
  },

  {
    // Jeu concours (contrat, section 12) : seulement si activé, sinon retour à l'accueil (302 en SSR).
    // Pas de `data.seo` : titre et description dépendent de l'API, les composants appellent `SeoService`.
    path: 'jeu-concours',
    canActivate: [contestEnabledGuard],
    loadComponent: () => import('./features/contest/contest-page.component').then((m) => m.ContestPageComponent),
  },
  {
    path: 'jeu-concours/reglement',
    canActivate: [contestEnabledGuard],
    loadComponent: () => import('./features/contest/contest-rules.component').then((m) => m.ContestRulesComponent),
  },
  {
    path: 'admin',
    loadChildren: () => import('./features/admin/admin.routes').then((m) => m.ADMIN_ROUTES),
    data: seo({ title: 'Back-office | ESPER', description: 'Administration.', noindex: true }),
  },
  {
    path: '**',
    loadComponent: () => import('./features/not-found/not-found.component').then((m) => m.NotFoundComponent),
    data: seo({ title: 'Page introuvable | ESPER', description: 'Cette page n’existe pas.', noindex: true }),
  },
];
