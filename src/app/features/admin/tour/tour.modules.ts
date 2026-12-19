import { TourModule, TourStep } from './tour.model';

/** Étapes d'un même écran : la route (et les options communes) sont posées sur chacune. */
function on(route: string, steps: TourStep[], common: Partial<TourStep> = {}): TourStep[] {
  return steps.map((step) => ({ route, ...common, ...step }));
}

/** Fiche d'un produit existant : ouverte depuis la première ligne de la liste. */
const EXISTING_PRODUCT: Partial<TourStep> = { openFrom: { route: '/admin/produits', link: ['products-link'] } };
/** Détail d'une commande : de préférence une commande payée à expédier, pour montrer expédition et remboursement. */
const EXISTING_ORDER: Partial<TourStep> = {
  openFrom: { route: '/admin/commandes', link: ['orders-link-toship', 'orders-link-shipped', 'orders-link'] },
};
const ANY_ORDER_LINK = ['orders-link-toship', 'orders-link-shipped', 'orders-link'];

/* ========================================================================
   1. Découverte
   ======================================================================== */

const DECOUVERTE: TourModule = {
  id: 'decouverte',
  title: 'Découverte',
  summary: 'La barre du haut, le menu et le tableau de bord : savoir où l’on est et où tout se trouve.',
  minutes: 4,
  routes: ['/admin'],
  memo: [
    'Le bouton à trois traits, en haut à gauche, ouvre le menu. Toutes les rubriques y sont rangées par thème.',
    'Une pastille verte dans le menu indique du travail en attente : commandes à expédier, messages non traités.',
    'Le tableau de bord résume l’activité : chiffre d’affaires, commandes payées, panier moyen, montant reversé aux associations.',
    'Les encadrés « commandes à expédier » et « messages à traiter » sont des raccourcis : un clic ouvre la bonne liste.',
    '« Voir le site » ouvre la boutique dans un nouvel onglet. « Déconnexion » ferme votre session.',
    'Sur chaque écran, « Aide sur cette page » relance la formation de cet écran.',
  ],
  steps: on('/admin', [
    {
      id: 'bienvenue',
      title: 'Bienvenue dans l’administration ESPER',
      body:
        'C’est ici que l’on gère la boutique : les produits, le stock, les commandes, les promotions et les textes du site.\n' +
        'Cette visite vous montre chaque élément, un par un. Cliquez sur « Suivant » pour avancer, « Précédent » pour revenir, « Quitter » pour arrêter. Au clavier : les flèches gauche et droite, Entrée, et Échap pour quitter.\n' +
        'Pendant la visite, rien n’est modifié. La formation montre et explique, elle n’enregistre rien.',
    },
    {
      id: 'burger',
      target: 'shell-burger',
      title: 'Le bouton du menu',
      body: 'Ces trois traits ouvrent le menu de l’administration. C’est le point de départ pour changer de rubrique, sur ordinateur comme sur téléphone.',
    },
    {
      id: 'menu',
      target: 'nav-list',
      drawer: true,
      title: 'Le menu et ses rubriques',
      body:
        'Le menu est rangé par thème. « Catalogue » : produits, catégories, stock. « Ventes » : commandes et promotions. « Concours » : le jeu-concours. « Contenus et apparence » : les pages, les textes du site, les messages reçus et les réglages.\n' +
        'La rubrique où vous êtes est surlignée en vert. Un clic sur une ligne ouvre l’écran et referme le menu.',
    },
    {
      id: 'pastilles',
      target: 'nav:/admin/commandes',
      drawer: true,
      title: 'Les pastilles : le travail en attente',
      body:
        'Une pastille verte avec un chiffre apparaît à droite de « Commandes » quand des commandes payées attendent d’être expédiées. Même principe sur « Messages » pour les messages non traités.\n' +
        'Pas de pastille : rien à faire dans cette rubrique.',
      avoid: 'Ignorer une pastille : derrière chaque chiffre, il y a un client qui attend son colis ou une réponse.',
    },
    {
      id: 'fermer-menu',
      target: 'nav-close',
      drawer: true,
      title: 'Refermer le menu',
      body: 'La croix referme le menu sans changer d’écran. Vous pouvez aussi cliquer en dehors du menu ou appuyer sur la touche Échap.',
    },
    {
      id: 'titre',
      target: 'shell-title',
      title: 'Où suis-je ?',
      body: 'Le nom de l’écran ouvert est toujours écrit ici, dans la barre du haut. Le logo, à gauche, ramène au tableau de bord.',
    },
    {
      id: 'voir-site',
      target: 'shell-site',
      title: 'Voir le site',
      body:
        'Ouvre la boutique dans un nouvel onglet, telle que vos clients la voient. Utilisez-le après chaque modification pour vérifier le résultat.\n' +
        'L’administration reste ouverte dans son onglet.',
    },
    {
      id: 'deconnexion',
      target: 'shell-logout',
      title: 'Déconnexion',
      body: 'Ferme votre session et ramène à l’écran de connexion. La session se ferme aussi toute seule au bout de quelques heures : il suffit alors de ressaisir le mot de passe.',
      avoid: 'Quitter un ordinateur partagé sans se déconnecter : la personne suivante aurait accès aux commandes et aux coordonnées des clients.',
    },
    {
      id: 'chiffres',
      target: 'dash-kpis',
      title: 'Les quatre chiffres clés',
      body:
        '« Chiffre d’affaires » : le total encaissé, avec la part de livraison en dessous. « Commandes payées » : leur nombre, avec celles en attente de paiement et celles remboursées. « Panier moyen » : le montant moyen d’une commande, avec le total des remises accordées.\n' +
        'Ces chiffres se lisent, ils ne se modifient pas.',
    },
    {
      id: 'associations',
      target: 'dash-kpi-association',
      title: 'Le montant reversé aux associations',
      body:
        'C’est l’engagement de la marque : un pourcentage des ventes, calculé hors frais de livraison. La ligne du dessous rappelle le pourcentage appliqué et le montant sur lequel il porte.\n' +
        'Le pourcentage se change dans « Réglages ».',
    },
    {
      id: 'raccourcis',
      target: 'dash-alerts',
      title: 'Les raccourcis du jour',
      body:
        'Ces encadrés n’apparaissent que s’il y a du travail : des commandes à expédier, des messages à traiter. Un clic ouvre directement la liste concernée, déjà filtrée.\n' +
        'C’est le meilleur point de départ de la journée.',
    },
    {
      id: 'graphique',
      target: 'dash-chart',
      title: 'Le chiffre d’affaires par jour',
      body:
        'Chaque barre représente un jour. Passez la souris sur une barre pour lire le montant et le nombre de commandes.\n' +
        '« Voir le tableau » affiche les mêmes chiffres sous forme de liste, plus pratique sur téléphone.',
    },
    {
      id: 'stocks-bas',
      target: 'dash-lowstock',
      title: 'Les stocks bas',
      body:
        'La liste des tailles et couleurs presque épuisées ou épuisées. Un clic sur un nom ouvre la fiche du produit. « Gérer le stock » ouvre l’écran Stock, filtré sur les stocks bas.\n' +
        'Le seuil à partir duquel un stock est dit « bas » se règle dans « Réglages ».',
      avoid: 'Attendre la mention « Épuisé » pour commander : à ce moment-là, la vente est déjà perdue.',
    },
    {
      id: 'actualiser',
      target: 'dash-refresh',
      title: 'Actualiser',
      body: 'Recharge les chiffres sans quitter la page. Utile si l’écran est resté ouvert un moment : les chiffres ne se mettent pas à jour tout seuls.',
    },
    {
      id: 'formation',
      target: 'shell-formation',
      title: 'Retrouver la formation',
      body:
        'Ce bouton ouvre le centre de formation : tous les modules, votre progression, et un aide-mémoire à lire pour chaque sujet.\n' +
        'Sur chaque écran, le lien « Aide sur cette page » lance directement la formation de l’écran où vous êtes.',
    },
    {
      id: 'fin',
      title: 'Vous connaissez les lieux',
      body:
        'Vous savez ouvrir le menu, lire le tableau de bord et retrouver la formation.\n' +
        'Suite conseillée : le module « Catalogue », pour créer un produit de A à Z.',
    },
  ]),
};

/* ========================================================================
   2. Catalogue
   ======================================================================== */

const CATALOGUE: TourModule = {
  id: 'catalogue',
  title: 'Catalogue',
  summary: 'Créer un produit de A à Z : informations, prix, images, tailles et couleurs, mise en avant, catégories.',
  minutes: 12,
  routes: ['/admin/produits', '/admin/categories'],
  cleanup: ['categories-cancel'],
  memo: [
    'Avant le premier produit, créez au moins une catégorie : sans catégorie, un produit ne peut pas être enregistré.',
    'Un produit = un nom, un univers (Homme, Femme, Enfant), une catégorie, un prix, des images et des variantes.',
    'Une variante = une taille dans une couleur, avec son propre stock. Sans variante, le produit ne peut pas être acheté.',
    'La grille « tailles × couleurs » crée toutes les variantes d’un coup. Rien n’est enregistré tant que vous n’avez pas cliqué sur « Créer le produit » ou « Enregistrer ».',
    'La première image est l’image principale, la deuxième s’affiche au survol. Format portrait 3:4, 5 Mo maximum, 20 images au plus.',
    '« Actif » met le produit en vente. « Mis en avant » le place dans la sélection de l’accueil. « Nouveauté » ajoute la pastille « Nouveau ».',
    'Pour retirer un produit de la vente sans le perdre, décochez « Actif » au lieu de le supprimer.',
    'L’ordre des catégories dans la liste est l’ordre du menu de la boutique.',
  ],
  steps: [
    ...on('/admin/produits', [
      {
        id: 'liste',
        target: 'products-table',
        title: 'La liste des produits',
        body:
          'Chaque ligne est un produit : sa photo, son nom, le nombre de variantes (tailles et couleurs), son prix et son stock total.\n' +
          'Un clic sur le nom ouvre la fiche du produit pour la modifier.',
      },
      {
        id: 'etiquettes',
        target: ['products-badges', 'products-table'],
        title: 'Les étiquettes d’état',
        body:
          '« Actif » : le produit est visible et achetable en boutique. « Inactif » : il est caché aux clients. « Épuisé » : plus aucun stock. « En avant » : il figure dans la sélection de la page d’accueil. « Nouveau » : il porte la pastille « Nouveau ».\n' +
          'Sur téléphone, ces informations sont résumées sous le nom du produit.',
      },
      {
        id: 'filtres',
        target: 'products-filters',
        title: 'Rechercher et filtrer',
        body:
          'La recherche accepte un nom, une adresse de fiche ou une référence d’article (SKU). Les trois listes à côté limitent l’affichage à un univers, une catégorie, ou aux produits actifs ou inactifs.\n' +
          'À utiliser dès que le catalogue dépasse une page.',
        avoid: 'Croire qu’un produit a disparu alors qu’un filtre est resté actif. Remettez les listes sur « Tous » avant de vous inquiéter.',
      },
      {
        id: 'actions-ligne',
        target: ['products-row-actions', 'products-table'],
        title: 'Modifier ou supprimer un produit',
        body:
          'Le crayon ouvre la fiche. La corbeille supprime le produit, après une demande de confirmation.\n' +
          'Si le produit a déjà été commandé, il n’est pas effacé : il est seulement désactivé, pour garder l’historique des commandes.',
        avoid: 'Supprimer un produit pour le retirer quelques jours de la vente. Ouvrez plutôt sa fiche et décochez « Actif » : vous le remettrez en vente en un clic.',
      },
      {
        id: 'pagination',
        target: ['pager', 'products-table'],
        title: 'Changer de page',
        body: 'La liste affiche 25 produits à la fois. « Précédent » et « Suivant », sous le tableau, passent d’une page à l’autre. Le compteur indique où vous en êtes.',
      },
      {
        id: 'nouveau',
        target: 'products-new',
        title: 'Créer un produit',
        body:
          'Ce bouton ouvre une fiche vide. L’étape suivante vous y emmène pour vous montrer chaque champ.\n' +
          'Rassurez-vous : la formation ne crée rien. Un produit n’existe qu’après un clic sur « Créer le produit », tout en bas de la fiche.',
      },
    ]),
    ...on('/admin/produits/nouveau', [
      {
        id: 'nom',
        target: 'product-name',
        title: 'Le nom du produit',
        body: 'C’est le nom affiché en boutique, sur la carte du produit et sur sa fiche. Il est obligatoire. Soyez précis et régulier d’un produit à l’autre : « T-shirt Trèfle », « Sweat Trèfle ».',
      },
      {
        id: 'slug',
        target: 'product-slug',
        title: 'L’adresse de la fiche',
        body:
          'C’est la fin de l’adresse internet de la fiche. Laissez ce champ vide : il sera rempli tout seul à partir du nom.\n' +
          'Si vous le saisissez, utilisez seulement des minuscules, des chiffres et des tirets, par exemple « t-shirt-trefle ».',
        avoid: 'Modifier l’adresse d’un produit déjà en ligne : les liens déjà partagés (réseaux sociaux, e-mails) ne fonctionneraient plus.',
      },
      {
        id: 'univers',
        target: 'product-universe',
        title: 'L’univers',
        body: 'Homme, Femme ou Enfant : c’est le rayon de la boutique où le produit apparaît. Le choix est obligatoire, et un produit n’appartient qu’à un seul univers.',
      },
      {
        id: 'categorie',
        target: 'product-category',
        title: 'La catégorie',
        body:
          'Le type de vêtement : t-shirts, vestes, accessoires… Le choix est obligatoire. Une catégorie marquée « (inactive) » est cachée de la boutique.\n' +
          'Si la liste est vide, un message bleu vous invite à créer d’abord une catégorie. Nous verrons cet écran à la fin de ce module.',
      },
      {
        id: 'description',
        target: 'product-description',
        title: 'La description',
        body: 'Le texte de présentation lu par le client sur la fiche : matière, coupe, entretien, lieu de fabrication. Allez à la ligne entre deux idées, les retours à la ligne sont conservés.',
      },
      {
        id: 'guide-tailles',
        target: 'product-sizeguide',
        title: 'Le guide des tailles',
        body:
          'Facultatif. Un conseil propre à ce produit, par exemple « Taille normalement. Le mannequin mesure 1,82 m et porte un M. »\n' +
          'Si vous laissez ce champ vide, la boutique affiche le guide des tailles général, réglé dans « Apparence et textes ».',
      },
      {
        id: 'prix',
        target: 'product-price',
        title: 'Le prix de vente',
        body: 'Le prix payé par le client, en euros, toutes taxes comprises. Écrivez-le avec une virgule : 49,90. Il est obligatoire.',
        avoid: 'Saisir un prix hors taxes : le montant affiché en boutique est exactement celui écrit ici.',
      },
      {
        id: 'prix-barre',
        target: 'product-compare',
        title: 'Le prix barré',
        body:
          'Facultatif. C’est l’ancien prix, affiché barré à côté du prix de vente pour montrer une réduction.\n' +
          'Il doit être plus élevé que le prix de vente, sinon la fiche refuse l’enregistrement.',
        avoid: 'Inventer un ancien prix qui n’a jamais été pratiqué : afficher une fausse réduction est interdit.',
      },
      {
        id: 'actif',
        target: 'product-active',
        title: '« Actif » : mettre en vente',
        body:
          'Case cochée : le produit est visible et achetable en boutique dès l’enregistrement. Case décochée : il reste dans l’administration, invisible pour les clients.\n' +
          'Décochez-la pour préparer un produit tranquillement, ou pour le retirer de la vente sans le supprimer.',
      },
      {
        id: 'mise-en-avant',
        target: 'product-featured',
        title: '« Mis en avant » : la sélection de l’accueil',
        body:
          'Case cochée : le produit apparaît dans la sélection de la page d’accueil.\n' +
          'Tant qu’aucun produit n’est mis en avant, ce bloc de l’accueil reste masqué.',
        avoid: 'Cocher la case sur tout le catalogue : une sélection n’a de sens que si elle est courte. Pensez aussi à la décocher quand le produit est épuisé.',
      },
      {
        id: 'nouveaute',
        target: 'product-isnew',
        title: '« Nouveauté »',
        body: 'Case cochée : la carte du produit porte la pastille « Nouveau ». La pastille ne s’enlève pas toute seule : décochez la case quand le produit n’est plus récent.',
      },
      {
        id: 'images',
        target: 'product-images-add',
        title: 'Ajouter des images',
        body:
          'Ce bouton ouvre vos fichiers ; vous pouvez en choisir plusieurs d’un coup. Formats acceptés : JPEG, PNG, WebP ou GIF, 5 Mo maximum par image, 20 images au plus. Préférez le format portrait 3:4.\n' +
          'La première image est l’image principale. La deuxième s’affiche quand le client passe la souris sur la carte du produit.\n' +
          'Sans image, la boutique affiche un bloc provisoire à la place.',
        avoid: 'Oublier d’enregistrer la fiche après l’ajout : les images ne sont rattachées au produit qu’à l’enregistrement.',
      },
      {
        id: 'variantes',
        target: 'product-variants-intro',
        title: 'Les variantes : tailles et couleurs',
        body:
          'Une variante, c’est une taille dans une couleur, avec son propre stock. Un t-shirt en 2 couleurs et 4 tailles a donc 8 variantes.\n' +
          'La référence d’article (SKU) de chaque variante est créée automatiquement si vous ne la saisissez pas.',
        avoid: 'Enregistrer un produit sans variante : il serait visible en boutique mais impossible à acheter.',
      },
      {
        id: 'grille',
        target: 'product-grid',
        title: 'L’ajout rapide : la grille tailles × couleurs',
        body: 'C’est le moyen le plus rapide de créer les variantes. Vous indiquez les tailles, les couleurs et un stock de départ : la grille fabrique toutes les combinaisons. Voyons ses trois parties.',
      },
      {
        id: 'grille-tailles',
        target: 'product-grid-sizes',
        title: 'Grille : les tailles',
        body:
          'Écrivez les tailles séparées par des virgules : S, M, L, XL.\n' +
          'Les boutons du dessous remplissent le champ à votre place : « Adulte XS–XXL », « Enfant », « Pantalons », « Pointures », « Taille unique ».',
      },
      {
        id: 'grille-couleurs',
        target: 'product-grid-colors',
        title: 'Grille : les couleurs',
        body:
          'Une ligne par couleur. Le carré coloré ouvre un nuancier pour choisir la teinte ; le champ du milieu reçoit le nom lu par le client (« Vert émeraude ») ; le dernier champ est le code de la teinte.\n' +
          '« + Ajouter une couleur » ajoute une ligne, la corbeille en retire une.',
        avoid: 'Changer le nom d’une couleur d’un produit à l’autre (« Noir », « noir profond », « Black ») : le filtre par couleur de la boutique afficherait trois couleurs différentes.',
      },
      {
        id: 'grille-generer',
        target: 'product-grid-generate',
        title: 'Grille : le stock de départ et « Générer »',
        body:
          'Indiquez la quantité de départ, la même pour toutes les variantes créées, puis cliquez sur « Générer les variantes ». Les lignes apparaissent sous la grille ; vous pourrez corriger le stock de chacune.\n' +
          'Les variantes qui existent déjà ne sont pas créées une seconde fois.',
        avoid: 'Croire que « Générer » enregistre. Les variantes ne sont gardées qu’après « Créer le produit » ou « Enregistrer ».',
      },
      {
        id: 'ajouter-variante',
        target: 'product-variant-add',
        title: 'Ajouter une variante à la main',
        body: 'Ajoute une seule ligne vide, à remplir vous-même : taille, couleur, teinte, stock. Pratique pour ajouter une taille oubliée sans repasser par la grille.',
      },
      {
        id: 'creer',
        target: 'product-save',
        title: '« Créer le produit »',
        body:
          'C’est ce bouton qui enregistre tout : informations, prix, images et variantes. Il reste visible en bas de l’écran, même quand vous faites défiler la fiche.\n' +
          'Si un champ obligatoire manque, il est signalé en rouge et rien n’est enregistré.',
      },
      {
        id: 'annuler',
        target: 'product-cancel',
        title: '« Annuler »',
        body: 'Revient à la liste des produits sans rien enregistrer. Si vous avez commencé à remplir la fiche, une confirmation vous est demandée avant de tout perdre.',
      },
    ]),
    ...on(
      '/admin/produits/:id',
      [
        {
          id: 'fiche-existante',
          target: 'product-title',
          title: 'La fiche d’un produit existant',
          body:
            'Voici la fiche d’un produit déjà enregistré. Elle contient les mêmes champs que la création, plus quelques boutons.\n' +
            'Les étapes suivantes montrent ce qui change.',
        },
        {
          id: 'voir-boutique',
          target: ['product-view-shop', 'product-title'],
          title: '« Voir en boutique »',
          body:
            'Ouvre la fiche publique du produit dans un nouvel onglet, pour vérifier ce que voit le client.\n' +
            'Si le produit est inactif, le bouton est remplacé par l’étiquette « Inactif » : la fiche n’est pas en ligne.',
        },
        {
          id: 'ordre-images',
          target: ['product-image-tile', 'product-images'],
          title: 'Ordonner et retirer les images',
          body:
            'Sous chaque image, les flèches la déplacent vers la gauche ou vers la droite. La corbeille la retire du produit.\n' +
            'L’image placée en premier porte l’étiquette « Principale » : c’est elle que l’on voit dans les listes de la boutique.',
          avoid: 'Mettre en premier une photo de détail : choisissez une vue d’ensemble du vêtement comme image principale.',
        },
        {
          id: 'ligne-variante',
          target: ['product-variant-row', 'product-variants-intro'],
          title: 'Une ligne de variante',
          body:
            'Chaque ligne se lit de gauche à droite : la référence (SKU), la taille, le nom de la couleur, sa teinte, le stock, la case « Active » et la corbeille.\n' +
            'Sur téléphone, les mêmes champs sont empilés les uns sous les autres.',
        },
        {
          id: 'sku',
          target: ['product-variant-sku', 'product-variants-intro'],
          title: 'La référence (SKU)',
          body: 'C’est l’identifiant unique de la variante. On la retrouve sur les commandes et dans l’écran Stock. Une fois la variante enregistrée, sa référence ne se modifie plus : le champ est grisé.',
        },
        {
          id: 'stock-variante',
          target: ['product-variant-stock', 'product-variants-intro'],
          title: 'Le stock d’une variante',
          body:
            'La quantité disponible à la vente. La mention « + 2 réservés », quand elle apparaît, compte les articles bloqués par des commandes en cours de paiement.\n' +
            'Seuls les stocks que vous modifiez ici sont remplacés à l’enregistrement.',
          avoid: 'Passer par la fiche pour un simple réassort : l’écran « Stock » est plus direct et évite d’écraser une vente arrivée entre-temps.',
        },
        {
          id: 'variante-active',
          target: ['product-variant-active', 'product-variants-intro'],
          title: 'Activer ou désactiver une variante',
          body: 'Case décochée : cette taille dans cette couleur n’est plus proposée en boutique, sans être supprimée. Utile pour une couleur que l’on ne refabrique pas pour l’instant.',
        },
        {
          id: 'supprimer-variante',
          target: ['product-variant-delete', 'product-variants-intro'],
          title: 'Supprimer une variante',
          body:
            'La corbeille retire la ligne, après confirmation. La suppression n’est effective qu’à l’enregistrement du produit.\n' +
            'Une variante déjà commandée n’est pas effacée, seulement désactivée.',
          avoid: 'Supprimer une variante en rupture temporaire : son stock et sa référence seraient perdus. Laissez-la à zéro, ou désactivez-la.',
        },
        {
          id: 'supprimer-produit',
          target: ['product-delete', 'product-save-bar'],
          title: '« Supprimer le produit »',
          body:
            'Supprime le produit, ses images et toutes ses variantes, après confirmation. C’est définitif.\n' +
            'Un produit déjà commandé n’est pas effacé : il est désactivé, pour garder l’historique des commandes.',
          avoid: 'Supprimer pour faire de la place : un produit inactif ne gêne personne et se remet en vente en un clic.',
        },
        {
          id: 'enregistrer',
          target: 'product-save',
          title: '« Enregistrer »',
          body:
            'Sur une fiche existante, le bouton s’appelle « Enregistrer ». Tant que vous n’avez pas cliqué dessus, aucune de vos modifications n’est en ligne.\n' +
            'Si vous quittez la fiche avec des modifications en cours, une confirmation vous est demandée.',
        },
      ],
      EXISTING_PRODUCT,
    ),
    ...on('/admin/categories', [
      {
        id: 'categories',
        target: 'categories-intro',
        title: 'Les catégories',
        body:
          'Les catégories rangent les produits par type : t-shirts, vestes, accessoires… Elles sont communes aux trois univers.\n' +
          'Une catégorie apparaît dans le menu de la boutique dès qu’elle contient au moins un produit actif.',
      },
      {
        id: 'categories-liste',
        target: 'categories-table',
        title: 'La liste des catégories',
        body: 'Chaque ligne indique le nom de la catégorie, le nombre de produits qu’elle contient et son état : « Active » ou « Inactive ».',
      },
      {
        id: 'categories-ordre',
        target: ['categories-order', 'categories-table'],
        title: 'L’ordre dans le menu',
        body:
          'Les flèches montent ou descendent la catégorie d’un cran. L’ordre de cette liste est celui du menu de la boutique.\n' +
          'Le nouvel ordre est enregistré tout de suite, sans bouton de validation.',
      },
      {
        id: 'categories-actions',
        target: ['categories-row-actions', 'categories-table'],
        title: 'Modifier ou supprimer une catégorie',
        body:
          'Le crayon ouvre le formulaire de la catégorie. La corbeille la supprime, après confirmation.\n' +
          'La corbeille est grisée tant que la catégorie contient des produits.',
        avoid: 'Chercher à supprimer une catégorie pleine. Déplacez d’abord ses produits vers une autre catégorie, ou désactivez-la.',
      },
      {
        id: 'categories-nouvelle',
        target: 'categories-name',
        open: 'categories-new',
        title: 'Nouvelle catégorie : le nom',
        body:
          'Le bouton « Nouvelle catégorie » ouvre ce formulaire (la formation vient de l’ouvrir pour vous, sans rien enregistrer).\n' +
          'Le nom est celui que le client lit dans le menu. Il est obligatoire.',
      },
      {
        id: 'categories-adresse',
        target: 'categories-slug',
        open: 'categories-new',
        title: 'Nouvelle catégorie : l’adresse',
        body: 'Facultatif. Laissé vide, ce champ est rempli tout seul à partir du nom. Il sert à former l’adresse internet des pages de la catégorie.',
        avoid: 'Le modifier sur une catégorie déjà en ligne : l’adresse de ses pages changerait.',
      },
      {
        id: 'categories-active',
        target: 'categories-active',
        open: 'categories-new',
        title: 'Nouvelle catégorie : « Active »',
        body: 'Case décochée : la catégorie disparaît du menu et de la boutique. Pratique pour préparer une collection avant son lancement.',
      },
      {
        id: 'categories-enregistrer',
        target: 'categories-save',
        open: 'categories-new',
        title: 'Enregistrer ou annuler',
        body: '« Enregistrer » crée la catégorie : elle apparaît alors dans la liste et dans la fiche des produits. « Annuler » referme le formulaire sans rien garder.',
      },
      {
        id: 'fin',
        shut: 'categories-cancel',
        title: 'Votre catalogue est entre de bonnes mains',
        body:
          'L’ordre à retenir : une catégorie, puis le produit, ses images, ses variantes, et enfin « Créer le produit ».\n' +
          'Suite conseillée : le module « Stock », pour tenir les quantités à jour.',
      },
    ]),
  ],
};

/* ========================================================================
   3. Stock
   ======================================================================== */

const STOCK: TourModule = {
  id: 'stock',
  title: 'Stock',
  summary: 'Lire les quantités, repérer les stocks bas et corriger une quantité en quelques secondes.',
  minutes: 3,
  routes: ['/admin/stock'],
  memo: [
    '« Disponible » : ce qui peut être vendu. « Réservé » : ce qui est bloqué par une commande en cours de paiement.',
    'Un article réservé revient dans le stock disponible si le paiement n’aboutit pas.',
    'Pour corriger un stock : saisissez la nouvelle quantité totale disponible, puis « OK » ou la touche Entrée. Chaque ligne s’enregistre séparément.',
    'Un champ dont le cadre change de couleur contient une saisie pas encore enregistrée.',
    '« Stock bas uniquement » n’affiche que les variantes à réapprovisionner. Le seuil se règle dans « Réglages ».',
  ],
  steps: on('/admin/stock', [
    {
      id: 'principe',
      target: 'stock-legend',
      title: 'Disponible et réservé',
      body:
        '« Disponible » : la quantité que l’on peut encore vendre. « Réservé » : les articles mis de côté pour des commandes dont le paiement est en cours.\n' +
        'Si le paiement n’aboutit pas, les articles réservés reviennent tout seuls dans le stock disponible.',
    },
    {
      id: 'filtre',
      target: 'stock-search',
      title: 'Retrouver une variante',
      body: 'Tapez un nom de produit, une taille, une couleur ou une référence (SKU) : la liste se réduit au fur et à mesure. Effacez le champ pour tout revoir.',
    },
    {
      id: 'stock-bas',
      target: 'stock-low',
      title: '« Stock bas uniquement »',
      body:
        'Case cochée : la liste ne garde que les variantes épuisées ou presque. C’est la liste de ce qu’il faut réapprovisionner.\n' +
        'Le seuil du « stock bas » se règle dans « Réglages ».',
    },
    {
      id: 'ligne',
      target: ['stock-row', 'stock-table'],
      title: 'Lire une ligne',
      body:
        'Une ligne par variante : le nom du produit (un clic ouvre sa fiche), la taille et la couleur.\n' +
        'Les étiquettes préviennent : « Épuisé », « Stock bas », « Produit inactif » ou « Variante inactive » (dans ces deux derniers cas, l’article n’est pas proposé en boutique, quel que soit son stock).',
    },
    {
      id: 'saisie',
      target: ['stock-input', 'stock-table'],
      title: 'Corriger une quantité',
      body:
        'Saisissez la nouvelle quantité disponible, puis cliquez sur « OK » ou appuyez sur Entrée. Seule cette ligne est enregistrée.\n' +
        'Dès que vous modifiez la valeur, le cadre du champ change de couleur : la saisie n’est pas encore enregistrée. Le bouton « OK » ne s’active que si la valeur a changé.',
      avoid: 'Saisir seulement la quantité reçue. Le champ attend le total disponible : s’il reste 3 pièces et que vous en recevez 10, écrivez 13.',
    },
    {
      id: 'actualiser',
      target: 'stock-refresh',
      title: 'Actualiser',
      body: 'Recharge les quantités. Des ventes peuvent arriver pendant que l’écran est ouvert : actualisez avant de corriger un stock, surtout pendant un inventaire.',
      avoid: 'Corriger un stock à partir d’un écran ouvert depuis longtemps : vous pourriez effacer les ventes arrivées entre-temps.',
    },
    {
      id: 'fin',
      target: ['stock-count', 'stock-table'],
      title: 'Le compteur',
      body:
        'Sous le tableau, le compteur rappelle combien de variantes sont affichées sur le total.\n' +
        'Suite conseillée : le module « Commandes ».',
    },
  ]),
};

/* ========================================================================
   4. Commandes
   ======================================================================== */

const COMMANDES: TourModule = {
  id: 'commandes',
  title: 'Commandes',
  summary: 'Lire une commande, l’expédier, la rembourser et exporter la liste pour préparer les colis.',
  minutes: 6,
  routes: ['/admin/commandes'],
  memo: [
    'Seules les commandes « Payée » sont à préparer. « En attente » : le client n’a pas fini de payer. « Expirée » ou « Annulée » : rien à faire.',
    'Le filtre « À expédier » donne la liste de travail du jour. Le bouton d’export fournit le même contenu en fichier CSV.',
    'Pour expédier : ouvrez la commande, indiquez le transporteur et le numéro de suivi, puis « Marquer comme expédiée ». Le client reçoit un e-mail.',
    'Chaque enregistrement du suivi renvoie un e-mail au client : vérifiez le numéro avant de valider.',
    'Le remboursement est total et irréversible. Les articles reviennent en stock seulement si la commande n’était pas expédiée.',
  ],
  steps: [
    ...on('/admin/commandes', [
      {
        id: 'liste',
        target: 'orders-table',
        title: 'La liste des commandes',
        body:
          'Une ligne par commande : sa référence, la date, le client, le nombre d’articles, le total et le statut.\n' +
          'Un clic sur la référence ouvre le détail de la commande.',
      },
      {
        id: 'statuts',
        target: ['orders-badges', 'orders-table'],
        title: 'Comprendre les statuts',
        body:
          '« En attente » : le client n’a pas terminé son paiement. « Payée » : la commande est à préparer. « Expirée » : le paiement n’est jamais arrivé. « Annulée » : la commande a été abandonnée. « Remboursée » : l’argent a été rendu au client.\n' +
          'Une commande payée porte une seconde étiquette : « À expédier » ou « Expédiée ».',
        avoid: 'Préparer un colis pour une commande « En attente » : elle n’est pas payée.',
      },
      {
        id: 'recherche',
        target: 'orders-search',
        title: 'Retrouver une commande',
        body: 'Cherchez par référence, par nom ou par adresse e-mail. C’est le plus rapide quand un client vous écrit au sujet de sa commande.',
      },
      {
        id: 'filtre-statut',
        target: 'orders-filter-status',
        title: 'Filtrer par statut',
        body: 'N’affiche que les commandes d’un statut : payées, en attente, remboursées… Remettez « Tous les statuts » pour revoir toute la liste.',
      },
      {
        id: 'filtre-expedition',
        target: 'orders-filter-shipping',
        title: 'Filtrer par expédition',
        body: '« À expédier » donne votre liste de travail : les commandes payées qui ne sont pas encore parties. « Expédiées » montre celles déjà envoyées.',
      },
      {
        id: 'export',
        target: 'orders-export',
        title: 'Exporter pour préparer les colis',
        body:
          'Télécharge un fichier CSV des commandes payées, à ouvrir dans un tableur : pratique pour imprimer les adresses ou préparer les étiquettes.\n' +
          'Le libellé du bouton suit le filtre d’expédition : choisissez « À expédier » pour n’exporter que ces commandes.',
        avoid: 'Laisser traîner ce fichier : il contient les noms et adresses des clients. Supprimez-le une fois les colis préparés.',
      },
      {
        id: 'ouvrir',
        target: [...ANY_ORDER_LINK, 'orders-table'],
        title: 'Ouvrir une commande',
        body: 'Un clic sur la référence ouvre le détail. L’étape suivante vous y emmène ; la formation ne fait qu’afficher la commande, elle ne la modifie pas.',
      },
    ]),
    ...on(
      '/admin/commandes/:id',
      [
        {
          id: 'entete',
          target: 'order-header',
          title: 'La référence et l’état',
          body: 'En haut du détail : la référence de la commande (à citer dans vos échanges avec le client) et ses étiquettes d’état, les mêmes que dans la liste.',
        },
        {
          id: 'articles',
          target: 'order-lines',
          title: 'Les articles à préparer',
          body:
            'La liste de ce qu’il faut mettre dans le colis : pour chaque article, sa taille, sa couleur, sa référence (SKU), la quantité et le prix.\n' +
            'En dessous, le calcul du total : sous-total, remise éventuelle avec le code promo utilisé, livraison, total payé.',
          avoid: 'Se fier à la photo seule : vérifiez toujours la taille, la couleur et la quantité.',
        },
        {
          id: 'historique',
          target: 'order-history',
          title: 'L’historique',
          body: 'Les grandes dates de la commande : création, paiement confirmé, expédition, remboursement. L’identifiant de paiement, en bas, sert à retrouver l’opération chez le prestataire de paiement en cas de litige.',
        },
        {
          id: 'client',
          target: 'order-customer',
          title: 'Le client et l’adresse de livraison',
          body:
            'Le nom du client, son e-mail et son téléphone : un clic dessus ouvre votre messagerie ou lance l’appel.\n' +
            'L’adresse de livraison est celle à recopier sur le colis.',
        },
        {
          id: 'expedition',
          target: 'order-ship',
          title: 'Expédition : transporteur et suivi',
          body:
            'Ce bloc n’apparaît que sur une commande payée. Indiquez le transporteur (des suggestions s’affichent) et le numéro de suivi.\n' +
            'Les deux champs sont facultatifs, par exemple pour une remise en main propre.',
        },
        {
          id: 'expedier',
          target: ['order-ship-submit', 'order-ship'],
          title: '« Marquer comme expédiée »',
          body:
            'Après une confirmation, la commande passe à « Expédiée » et le client reçoit un e-mail « commande expédiée », avec le numéro de suivi si vous l’avez saisi.\n' +
            'Sur une commande déjà expédiée, le bouton devient « Mettre à jour le suivi ».',
          avoid: 'Valider avant que le colis soit réellement remis au transporteur, ou avec un numéro approximatif : chaque enregistrement envoie un nouvel e-mail au client.',
        },
        {
          id: 'remboursement',
          target: 'order-refund',
          title: 'Rembourser la commande',
          body:
            'Rembourse la totalité de la commande sur le moyen de paiement du client, après une confirmation. Il n’y a pas de remboursement partiel ici.\n' +
            'Si la commande n’était pas expédiée, les articles reviennent en stock. Si elle l’était, le stock n’est pas modifié.\n' +
            'Le statut passe à « Remboursée » quand le prestataire de paiement confirme ; un bouton « Actualiser le statut » permet de vérifier.',
          avoid: 'Rembourser sans être sûr : l’opération est irréversible. Pour un retour, attendez d’avoir reçu le colis, puis corrigez le stock à la main.',
        },
        {
          id: 'retour',
          target: 'order-back',
          title: 'Revenir à la liste',
          body: 'Ce lien ramène à la liste des commandes.',
        },
        {
          id: 'fin',
          title: 'La routine d’une journée',
          body:
            'Filtrer sur « À expédier », ouvrir chaque commande, préparer le colis, saisir le suivi, marquer comme expédiée.\n' +
            'Suite conseillée : le module « Promotions ».',
        },
      ],
      EXISTING_ORDER,
    ),
  ],
};

/* ========================================================================
   5. Promotions
   ======================================================================== */

const PROMO_FORM: Partial<TourStep> = { open: 'promos-new' };

const PROMOTIONS: TourModule = {
  id: 'promotions',
  title: 'Promotions',
  summary: 'Créer un code promo, fixer ses conditions et le suspendre sans perdre son historique.',
  minutes: 4,
  routes: ['/admin/promotions'],
  cleanup: ['promos-cancel'],
  memo: [
    'Un code promo est saisi par le client dans son panier. Il donne un pourcentage ou un montant fixe de réduction.',
    'Conditions possibles : un minimum de commande, un nombre maximal d’utilisations, une date de début et une date de fin (heure de Paris).',
    'Un champ de condition laissé vide veut dire « pas de limite ».',
    'États : « En cours », « À venir », « Expiré », « Épuisé » (quota atteint), « Inactif ».',
    'Pour arrêter un code déjà utilisé, décochez « Actif » plutôt que de le supprimer : vous gardez le compte de ses utilisations.',
  ],
  steps: on('/admin/promotions', [
    {
      id: 'liste',
      target: 'promos-table',
      title: 'La liste des codes promo',
      body:
        'Chaque ligne est un code : son nom, la réduction accordée, ses conditions (minimum de commande, dates) et le nombre de fois où il a servi.\n' +
        'Le client saisit le code dans son panier pour obtenir la réduction.',
    },
    {
      id: 'etat',
      target: ['promos-state', 'promos-table'],
      title: 'L’état d’un code',
      body:
        '« En cours » : le code fonctionne. « À venir » : sa date de début n’est pas arrivée. « Expiré » : sa date de fin est passée. « Épuisé » : il a atteint son nombre maximal d’utilisations. « Inactif » : il a été désactivé à la main.\n' +
        'Seul un code « En cours » est accepté au panier.',
    },
    {
      id: 'actions',
      target: ['promos-row-actions', 'promos-table'],
      title: 'Modifier ou supprimer un code',
      body: 'Le crayon ouvre le code pour le modifier. La corbeille le supprime, après confirmation : il ne pourra plus être utilisé.',
      avoid: 'Supprimer un code qui a déjà servi : vous perdez son historique. Pour l’arrêter, ouvrez-le et décochez « Actif ».',
    },
    {
      id: 'code',
      target: 'promo-code',
      ...PROMO_FORM,
      title: 'Nouveau code : le code',
      body:
        'Le bouton « Nouveau code promo » ouvre ce formulaire (ouvert ici par la formation, sans rien enregistrer).\n' +
        'Le code est le mot que le client tape : lettres, chiffres, tirets et tirets bas, sans espace ni accent. Il est mis en majuscules. Exemple : BIENVENUE10.',
      avoid: 'Choisir un code facile à deviner pour une grosse réduction : il circulera vite au-delà des personnes visées.',
    },
    {
      id: 'libelle',
      target: 'promo-label',
      ...PROMO_FORM,
      title: 'Le libellé',
      body: 'La phrase affichée au client quand son code est accepté, par exemple « 10 % de bienvenue ». Elle est obligatoire.',
    },
    {
      id: 'type',
      target: 'promo-type',
      ...PROMO_FORM,
      title: 'Le type de réduction',
      body: '« Pourcentage » : la réduction est proportionnelle au panier. « Montant fixe » : la réduction est une somme en euros, quel que soit le panier.',
    },
    {
      id: 'valeur',
      target: 'promo-value',
      ...PROMO_FORM,
      title: 'La valeur',
      body:
        'Pour un pourcentage : un nombre entier entre 1 et 100, sans le signe %. Pour un montant fixe : une somme en euros, avec une virgule, par exemple 5,00.\n' +
        'L’intitulé du champ change selon le type choisi.',
      avoid: 'Changer de type sans relire la valeur : « 10 » veut dire 10 % dans un cas, 10 € dans l’autre.',
    },
    {
      id: 'minimum',
      target: 'promo-min',
      ...PROMO_FORM,
      title: 'Le minimum de commande',
      body: 'Facultatif. Le code n’est accepté que si le panier atteint ce montant. Laissé vide : aucun minimum.',
      avoid: 'Un montant fixe sans minimum de commande : une réduction de 10 € sur un panier de 12 € vous coûte presque tout l’article.',
    },
    {
      id: 'quota',
      target: 'promo-max',
      ...PROMO_FORM,
      title: 'Le quota d’utilisations',
      body: 'Facultatif. Le nombre total de fois où le code peut servir, tous clients confondus. Une fois ce nombre atteint, le code passe à « Épuisé ». Laissé vide : illimité.',
    },
    {
      id: 'debut',
      target: 'promo-start',
      ...PROMO_FORM,
      title: 'Le début de validité',
      body: 'Facultatif. La date et l’heure, à l’heure de Paris, à partir desquelles le code fonctionne. Laissé vide : il est valable tout de suite.',
    },
    {
      id: 'fin-validite',
      target: 'promo-end',
      ...PROMO_FORM,
      title: 'La fin de validité',
      body: 'Facultatif. Après cette date, le code est refusé et passe à « Expiré ». Laissé vide : pas de date de fin. La fin doit être postérieure au début.',
      avoid: 'Oublier la date de fin d’une opération ponctuelle : le code resterait valable indéfiniment.',
    },
    {
      id: 'actif',
      target: 'promo-active',
      ...PROMO_FORM,
      title: '« Actif »',
      body: 'Case décochée : le code est refusé au panier, quelles que soient ses dates. C’est l’interrupteur pour suspendre un code sans le supprimer.',
    },
    {
      id: 'enregistrer',
      target: 'promo-save',
      ...PROMO_FORM,
      title: 'Enregistrer ou annuler',
      body: '« Enregistrer » crée le code : il apparaît dans la liste et fonctionne selon ses dates. « Annuler » referme le formulaire sans rien garder.',
    },
    {
      id: 'fin',
      shut: 'promos-cancel',
      title: 'À vous de jouer',
      body:
        'Après avoir créé un code, testez-le vous-même dans le panier de la boutique avant de le communiquer.\n' +
        'Suite conseillée : le module « Jeu-concours ».',
    },
  ]),
};

/* ========================================================================
   6. Jeu-concours
   ======================================================================== */

const CONCOURS: TourModule = {
  id: 'concours',
  title: 'Jeu-concours',
  summary: 'Régler le concours, ses lots et son tirage. Avec une règle absolue : ne rien activer avant la validation juridique.',
  minutes: 8,
  routes: ['/admin/concours'],
  cleanup: ['prizes-cancel'],
  memo: [
    'RÈGLE ABSOLUE : ne jamais activer le jeu-concours avant la validation juridique du règlement et des lots.',
    'Tant que le concours est désactivé, rien n’est visible sur la boutique et aucune commande ne donne de participation.',
    'Le barème fixe le nombre de participations : une par tranche de X euros, sur le sous-total après remises, livraison exclue.',
    'Seules les commandes payées entre la date de début et la date de fin donnent des participations.',
    'Déroulé de fin : clôturer le concours, générer l’export, le remettre au commissaire de justice avec son empreinte, saisir les numéros gagnants dans « Lots », puis publier les gagnants.',
    'L’annulation d’une participation est définitive et demande un motif écrit.',
  ],
  steps: [
    ...on('/admin/concours', [
      {
        id: 'principe',
        target: 'contest-tabs',
        title: 'Le jeu-concours en quatre onglets',
        body:
          'Pendant le concours, chaque commande payée donne des participations au client, selon un barème. Un tirage au sort désigne ensuite les gagnants des lots.\n' +
          'Quatre onglets : « Réglages » (activation, textes, dates, barème), « Lots », « Participations » et « Tirage ».',
      },
      {
        id: 'mise-en-garde',
        target: 'contest-warning',
        title: 'Mise en garde juridique',
        body:
          'Un jeu-concours avec obligation d’achat est strictement encadré par la loi. Son règlement et ses lots doivent être validés par un juriste avant toute mise en ligne.\n' +
          'Tant que le concours est désactivé, rien n’est visible sur la boutique : ni les lots, ni le règlement, ni le barème. Et aucune commande ne donne de participation. Vous pouvez donc tout préparer ici sans risque.',
        avoid: 'Activer le concours « pour voir » ou pour gagner du temps. Sans validation juridique, la marque s’expose à des sanctions. En cas de doute, n’activez pas et demandez à votre responsable.',
      },
      {
        id: 'activer',
        target: 'contest-enable',
        title: 'La case « Activer le jeu-concours »',
        body:
          'Cocher cette case ouvre une fenêtre de confirmation qui rappelle la mise en garde. L’activation n’est effective qu’après « Enregistrer le concours », en bas de page.\n' +
          'Dès cet instant, le concours, ses lots et son règlement sont visibles sur la boutique, et les commandes payées donnent des participations.',
        avoid: 'Cocher cette case sans avoir reçu, par écrit, la validation juridique du règlement et des lots.',
      },
      {
        id: 'compteurs',
        target: 'contest-stats',
        title: 'Les compteurs',
        body: 'Trois chiffres à lire : le nombre de participations actives, le nombre de participations annulées, et le nombre de participants (un client peut avoir plusieurs participations).',
      },
      {
        id: 'presentation',
        target: ['contest-title', 'contest-presentation'],
        title: 'La présentation',
        body:
          'Le titre du concours, obligatoire. Juste en dessous, une accroche courte, reprise sur la page d’accueil et dans les rappels du panier.\n' +
          'Plus bas, deux grands textes : la description et le règlement.',
      },
      {
        id: 'reglement',
        target: ['contest-rulesBody', 'contest-presentation'],
        title: 'Le règlement',
        body:
          'Le texte intégral du règlement, tel qu’il a été validé juridiquement. Les boutons « Texte » et « Aperçu » basculent entre la saisie et le rendu final.\n' +
          'Une mise en forme simple est possible : « ## Titre » pour un titre, « **gras** », « - » en début de ligne pour une liste.',
        avoid: 'Retoucher le règlement après sa validation, même pour une virgule : toute modification doit repasser par le juriste.',
      },
      {
        id: 'calendrier',
        target: 'contest-calendar',
        title: 'Le calendrier',
        body:
          'Trois dates, à l’heure de Paris : le début, la fin et le tirage. Seules les commandes payées entre le début et la fin donnent des participations.\n' +
          'La fin doit venir après le début, et le tirage ne peut pas précéder la fin.',
        avoid: 'Saisir des dates différentes de celles écrites dans le règlement : les deux doivent être identiques.',
      },
      {
        id: 'bareme',
        target: 'contest-scale',
        title: 'Le barème',
        body:
          'Il fixe combien de participations donne une commande : une participation par tranche du montant indiqué. Le calcul se fait sur le sous-total après remises, sans les frais de livraison.\n' +
          'L’encadré « Exemple » montre le résultat pour une commande de 85 €.',
        avoid: 'Changer le barème en cours de concours : les clients ne seraient plus traités de la même façon, et le règlement ne serait plus respecté.',
      },
      {
        id: 'organisation',
        target: 'contest-organizer',
        title: 'Organisateur et commissaire de justice',
        body: 'Le nom de l’organisateur du concours, et celui du commissaire de justice (anciennement huissier) : c’est lui qui conserve le règlement et procède au tirage.',
      },
      {
        id: 'publier-gagnants',
        target: 'contest-publish',
        title: '« Publier les numéros gagnants »',
        body: 'Case cochée : la page du concours affiche, pour chaque lot, le numéro gagnant saisi dans l’onglet « Lots ». À cocher seulement après le tirage, quand tous les numéros sont saisis et vérifiés.',
      },
      {
        id: 'enregistrer',
        target: 'contest-save',
        title: '« Enregistrer le concours »',
        body: 'Rien de ce que vous modifiez dans cet onglet n’est pris en compte avant ce clic. La mention « Modifications non enregistrées » s’affiche à côté du bouton tant qu’il reste des changements en attente.',
      },
    ]),
    ...on('/admin/concours/lots', [
      {
        id: 'lots',
        target: ['prizes-list', 'prizes-empty'],
        title: 'Les lots',
        body: 'La liste des lots à gagner, dans l’ordre de leur rang : le lot n° 1 est le premier lot. Chaque lot affiche son visuel, son intitulé, sa valeur et sa description.',
        avoid: 'Ajouter, retirer ou modifier un lot après la validation juridique : la liste des lots fait partie du règlement.',
      },
      {
        id: 'nouveau-lot',
        target: 'prizes-form',
        open: 'prizes-new',
        title: 'Nouveau lot',
        body:
          'Le bouton « Nouveau lot » ouvre ce formulaire (ouvert ici par la formation, sans rien enregistrer).\n' +
          'Le rang donne l’ordre du lot : 1 pour le premier lot. L’intitulé est obligatoire. La valeur en euros et la description sont facultatives, mais doivent correspondre au règlement.',
      },
      {
        id: 'visuel-lot',
        target: ['prize-image', 'prizes-form'],
        open: 'prizes-new',
        title: 'Le visuel du lot',
        body: '« Choisir une image » envoie une photo du lot : JPEG, PNG ou WebP, 5 Mo maximum. « Enregistrer » crée le lot ; « Annuler » referme le formulaire sans rien garder.',
      },
      {
        id: 'numero-gagnant',
        shut: 'prizes-cancel',
        target: ['prizes-winner', 'prizes-list', 'prizes-empty'],
        title: 'Le numéro gagnant',
        body:
          'Après le tirage, saisissez ici le numéro de participation désigné pour ce lot, de la forme ESP-T-000001, puis « Enregistrer le numéro ». Le nom et les coordonnées du gagnant s’affichent alors sous le champ.\n' +
          'Le numéro doit être celui d’une participation active, sinon il est refusé. « Effacer » retire un numéro saisi par erreur.',
        avoid: 'Saisir un numéro avant le tirage officiel, ou le recopier de mémoire : reprenez-le du procès-verbal du commissaire de justice.',
      },
    ]),
    ...on('/admin/concours/participations', [
      {
        id: 'participations',
        target: 'entries-table',
        title: 'Les participations',
        body:
          'Chaque ligne est une participation : son numéro, la commande qui l’a donnée, le client, la date et le statut, « Active » ou « Annulée ».\n' +
          'Une même commande peut donner plusieurs participations, selon le barème.',
      },
      {
        id: 'recherche',
        target: 'entries-filters',
        title: 'Rechercher une participation',
        body: 'Cherchez par numéro de participation, par référence de commande ou par e-mail. La liste à droite limite l’affichage aux participations actives ou annulées.',
      },
      {
        id: 'annuler',
        target: ['entries-cancel', 'entries-table'],
        title: 'Annuler une participation',
        body:
          'Le bouton « Annuler » n’existe que sur une participation active. Il ouvre une fenêtre où un motif écrit est obligatoire.\n' +
          'Une participation annulée ne figure plus dans les exports du tirage.',
        avoid: 'Annuler sans motif précis et vérifié : l’annulation est définitive, et le motif peut vous être demandé en cas de réclamation.',
      },
    ]),
    ...on('/admin/concours/tirage', [
      {
        id: 'cloture',
        target: 'draw-close',
        title: 'La clôture du concours',
        body:
          'Cet encadré indique si le concours est « Ouvert » ou « Clos », avec le rappel des compteurs.\n' +
          '« Clôturer le concours » fige la liste : plus aucune commande ne donne de participation. À faire une fois le concours terminé, avant de générer l’export du tirage. Une confirmation est demandée.',
        avoid: 'Rouvrir un concours dont l’export a déjà été remis pour le tirage : les exports déjà générés ne seraient plus à jour.',
      },
      {
        id: 'export',
        target: 'draw-generate',
        title: '« Générer un export »',
        body:
          'Crée le fichier CSV de toutes les participations actives : c’est la liste remise au commissaire de justice pour le tirage.\n' +
          'Si le concours n’est pas clos, un avertissement s’affiche : la liste pourrait encore changer.',
        avoid: 'Générer l’export du tirage avant la clôture : il serait incomplet.',
      },
      {
        id: 'empreinte',
        target: ['draw-export', 'draw-empty'],
        title: 'Télécharger et vérifier un export',
        body:
          'Chaque export garde sa date, son nombre de participations et un bouton « Télécharger ».\n' +
          'L’« empreinte », cette longue suite de lettres et de chiffres, est comme le sceau du fichier. « Copier » la copie pour la transmettre au commissaire de justice, à part du fichier : il pourra vérifier que le fichier reçu n’a pas été modifié.',
        avoid: 'Ouvrir puis réenregistrer le fichier dans un tableur avant de l’envoyer : son empreinte changerait. Transmettez le fichier tel qu’il a été téléchargé.',
      },
      {
        id: 'fin',
        title: 'L’ordre des opérations',
        body:
          '1. Préparer règlement, lots, dates et barème. 2. Obtenir la validation juridique. 3. Activer et enregistrer. 4. À la fin : clôturer, générer l’export, le remettre au commissaire de justice. 5. Après le tirage : saisir les numéros gagnants, puis publier.\n' +
          'Suite conseillée : le module « Contenus et pages légales ».',
      },
    ]),
  ],
};

/* ========================================================================
   7. Contenus et pages légales
   ======================================================================== */

const CONTENUS: TourModule = {
  id: 'contenus',
  title: 'Contenus et pages légales',
  summary: 'Modifier les pages du site (CGV, mentions légales, FAQ…) et créer vos propres pages.',
  minutes: 4,
  routes: ['/admin/contenus'],
  cleanup: ['pages-cancel-create'],
  memo: [
    'Les « pages du site » (Notre histoire, CGV, CGU, FAQ…) ont une adresse fixe et ne peuvent pas être supprimées.',
    'Les « pages libres » sont les vôtres : vous choisissez leur titre et leur adresse, et vous pouvez les supprimer.',
    'Le texte s’écrit avec une mise en forme simple : « ## Titre », « **gras** », « - » pour une liste, une ligne vide entre deux paragraphes.',
    'L’aperçu montre le rendu avant d’enregistrer. Rien n’est en ligne avant « Enregistrer la page ».',
    '« Afficher dans le pied de page » ajoute ou retire le lien en bas du site ; la page reste accessible par son adresse.',
    'Un texte juridique (CGV, CGU, mentions légales, confidentialité) se fait valider avant publication.',
  ],
  steps: on('/admin/contenus', [
    {
      id: 'pages',
      target: 'pages-nav',
      title: 'La liste des pages',
      body:
        'Toutes les pages de texte du site sont ici. Un clic sur un nom ouvre la page pour la modifier ; la page ouverte est surlignée en vert.\n' +
        'Les pages marquées « page libre » sont celles que vous avez créées. Les autres sont les pages du site : Notre histoire, CGV, CGU, FAQ…',
    },
    {
      id: 'infos',
      target: 'pages-meta',
      title: 'L’adresse et la dernière modification',
      body:
        'Cette ligne rappelle l’adresse de la page sur le site et la date de sa dernière modification. « Voir la page » l’ouvre dans un nouvel onglet.\n' +
        'Une « page du site » a une adresse fixe et ne peut pas être supprimée.',
    },
    {
      id: 'titre',
      target: 'pages-title',
      title: 'Le titre',
      body: 'Le titre affiché en haut de la page, et repris dans le pied de page si la page y figure. Il est obligatoire.',
    },
    {
      id: 'pied-de-page',
      target: 'pages-footer',
      title: '« Afficher dans le pied de page »',
      body: 'Case cochée : un lien vers la page apparaît en bas de toutes les pages du site. Case décochée : le lien disparaît, mais la page reste accessible à qui connaît son adresse.',
      avoid: 'Décocher les CGV, les mentions légales ou la page Confidentialité : ces liens doivent rester visibles sur une boutique en ligne.',
    },
    {
      id: 'texte',
      target: ['pages-body', 'pages-tabs'],
      title: 'Le texte de la page',
      body:
        'Le contenu s’écrit ici, avec une mise en forme simple rappelée sous le champ : « ## Titre », « ### Sous-titre », « **gras** », « *italique* », « - » en début de ligne pour une liste, « [texte du lien](https://…) » pour un lien.\n' +
        'Laissez une ligne vide entre deux paragraphes.',
      avoid: 'Coller un texte depuis un traitement de texte sans le relire dans l’aperçu : titres et listes ne sont pas repris automatiquement.',
    },
    {
      id: 'apercu',
      target: ['pages-preview', 'pages-tabs'],
      title: 'L’aperçu',
      body:
        'L’aperçu montre la page telle que le client la verra, au fur et à mesure de la saisie.\n' +
        'Sur grand écran, il est à côté du texte. Sur un écran plus petit, les boutons « Texte » et « Aperçu » passent de l’un à l’autre.',
    },
    {
      id: 'enregistrer',
      target: ['pages-save', 'pages-save-bar'],
      title: '« Enregistrer la page »',
      body:
        'Met la page en ligne immédiatement. Le bouton reste grisé tant que rien n’a changé.\n' +
        'Dès qu’une modification est en cours, « Annuler les modifications » permet de revenir au texte enregistré, et la mention « Modifications non enregistrées » s’affiche.',
      avoid: 'Publier un texte juridique (CGV, CGU, mentions légales, confidentialité) qui n’a pas été validé.',
    },
    {
      id: 'nouvelle-page',
      target: 'pages-slug',
      open: 'pages-new',
      title: 'Nouvelle page : son adresse',
      body:
        'Le bouton « Nouvelle page » crée une page libre (la formation vient d’ouvrir le formulaire, sans rien enregistrer).\n' +
        'L’adresse se remplit toute seule à partir du titre. Vous pouvez la corriger : minuscules, chiffres et tirets, par exemple « guide-des-tailles ». La page n’existe qu’après « Créer la page ».',
      avoid: 'Changer l’adresse d’une page déjà partagée : les liens existants ne fonctionneraient plus.',
    },
    {
      id: 'supprimer',
      shut: 'pages-cancel-create',
      target: ['pages-delete', 'pages-save-bar'],
      title: 'Supprimer une page libre',
      body:
        'Le bouton « Supprimer la page » n’existe que sur une page libre, à droite de la barre du bas. Après confirmation, la page est retirée du site et son adresse ne répond plus. C’est définitif.\n' +
        'Les pages du site, elles, ne se suppriment pas : on peut seulement vider leur texte ou les retirer du pied de page.',
    },
    {
      id: 'fin',
      title: 'Pages légales : la bonne habitude',
      body:
        'Avant de modifier une page légale, gardez une copie de l’ancien texte. Après l’enregistrement, ouvrez « Voir la page » pour vérifier le résultat.\n' +
        'Suite conseillée : le module « Apparence et textes ».',
    },
  ]),
};

/* ========================================================================
   8. Apparence et textes
   ======================================================================== */

const group = (name: string) => `appearance-group:${name}`;

const APPARENCE: TourModule = {
  id: 'apparence',
  title: 'Apparence et textes',
  summary: 'Le bandeau d’annonce, les blocs de l’accueil, le pied de page et tous les petits textes du site.',
  minutes: 6,
  routes: ['/admin/apparence'],
  cleanup: [group('Bandeau d’annonce')],
  memo: [
    'Les textes sont rangés par rubrique : Bandeau d’annonce, Accueil, Notre histoire, Pied de page, Contact, Fiche produit et achat, Cookies, Référencement, E-mails.',
    'Rien ne change en ligne tant que vous n’avez pas cliqué sur « Enregistrer ». Un seul clic enregistre toutes les rubriques modifiées.',
    'La pastille à côté d’une rubrique compte vos modifications pas encore enregistrées.',
    '« Rétablir la valeur par défaut » remet le texte d’origine d’un champ.',
    'Un champ de texte vidé n’affiche rien à cet endroit du site.',
    'Le bandeau d’annonce n’apparaît que si sa case est cochée et son texte rempli.',
    'Les mots entre accolades, comme {boutique} ou {pourcentage}, sont remplacés automatiquement par les valeurs des Réglages.',
  ],
  steps: on('/admin/apparence', [
    {
      id: 'principe',
      target: 'appearance-intro',
      title: 'Tous les textes du site, au même endroit',
      body:
        'Cet écran rassemble ce que vos clients lisent sur le site : titres, phrases, libellés de boutons, quelques visuels et des cases pour afficher ou masquer un bloc.\n' +
        'Vous pouvez tout préparer tranquillement : rien ne change en ligne avant l’enregistrement.',
    },
    {
      id: 'rubriques',
      target: 'appearance-nav',
      title: 'Les rubriques',
      body:
        'Chaque rubrique correspond à une partie du site. Un clic affiche ses champs à droite (en dessous sur téléphone).\n' +
        'Une pastille avec un chiffre apparaît à côté d’une rubrique dès que vous y avez des modifications non enregistrées.',
    },
    {
      id: 'bandeau',
      click: group('Bandeau d’annonce'),
      target: ['text:banner.enabled', 'appearance-section'],
      title: 'Bandeau d’annonce : l’afficher',
      body: 'Le bandeau est la fine bande tout en haut du site, pour une annonce courte : livraison offerte, nouvelle collection, fermeture exceptionnelle. Cette case l’affiche ou le masque.',
    },
    {
      id: 'bandeau-texte',
      click: group('Bandeau d’annonce'),
      target: ['text:banner.text', 'appearance-section'],
      title: 'Bandeau d’annonce : le texte',
      body: 'La phrase affichée dans le bandeau. Restez bref : une seule ligne sur téléphone. Tant que ce champ est vide, le bandeau reste masqué, même si la case est cochée.',
      avoid: 'Laisser en ligne une annonce périmée (« Livraison offerte jusqu’à dimanche »). Notez-vous la date de retrait.',
    },
    {
      id: 'bandeau-lien',
      click: group('Bandeau d’annonce'),
      target: ['text:banner.link', 'appearance-section'],
      title: 'Bandeau d’annonce : le lien',
      body:
        'Facultatif. L’adresse ouverte quand le client clique sur le bandeau : une adresse complète (https://…) ou un chemin du site commençant par « / », par exemple /collection.\n' +
        'La case suivante décide si le visiteur peut refermer le bandeau. Un bandeau refermé réapparaît quand son texte change.',
      avoid: 'Saisir une adresse incomplète, comme « esper.fr/collection » : le champ est refusé et l’enregistrement bloqué.',
    },
    {
      id: 'defaut',
      click: group('Bandeau d’annonce'),
      target: ['appearance-reset', 'text:banner.dismissible', 'appearance-section'],
      title: 'L’aide et la valeur par défaut',
      body:
        'Sous chaque champ, une ligne d’aide précise son rôle. Dès qu’un champ diffère de sa valeur d’origine, le bouton « Rétablir la valeur par défaut » apparaît à droite : il remet le texte d’origine.\n' +
        'La mention « Champ vide : rien n’est affiché à cet endroit » vous prévient quand un texte vidé fait disparaître un élément du site.',
    },
    {
      id: 'accueil',
      click: group('Accueil'),
      target: ['appearance-note', 'appearance-section'],
      title: 'Accueil : les blocs de la page',
      body:
        'La page d’accueil est faite de blocs : le bloc de campagne (le grand visuel), les trois univers, la sélection de produits, le bandeau d’engagement et le bloc jeu-concours.\n' +
        'Chaque bloc a une case « Afficher… » pour le montrer ou le masquer, puis ses textes. La note en tête de rubrique rappelle ce qui se règle ailleurs : ici, le titre et le visuel de campagne sont dans « Réglages ».',
    },
    {
      id: 'accueil-selection',
      click: group('Accueil'),
      target: ['text:home.selection.visible', 'appearance-section'],
      title: 'Accueil : la sélection de produits',
      body: 'Cette case affiche la sélection sur l’accueil. Les produits montrés sont ceux dont la case « Mis en avant » est cochée dans leur fiche. Sans aucun produit mis en avant, le bloc reste masqué.',
    },
    {
      id: 'histoire',
      click: group('Notre histoire'),
      target: ['appearance-note', 'appearance-section'],
      title: 'Notre histoire',
      body:
        'Les éléments de la page « Notre histoire » : le grand visuel, le bloc de l’emblème, les quatre valeurs, le bloc d’engagement et la phrase de conclusion.\n' +
        'Le titre et le texte principal de cette page se modifient, eux, dans « Contenus ».',
    },
    {
      id: 'pied-de-page',
      click: group('Pied de page'),
      target: ['appearance-note', 'appearance-section'],
      title: 'Pied de page',
      body:
        'Le bas de toutes les pages du site : le texte de présentation, les titres des trois colonnes, le libellé de chaque lien, la mention de copyright et les réseaux sociaux supplémentaires.\n' +
        'Un libellé de lien vidé masque le lien.',
      avoid: 'Vider le libellé des liens légaux (CGV, mentions légales, confidentialité) : ils doivent rester visibles.',
    },
    {
      id: 'liens-supplementaires',
      click: group('Pied de page'),
      target: ['text:footer.links', 'appearance-section'],
      title: 'Pied de page : les liens supplémentaires',
      body: 'Pour ajouter vos propres liens : un lien par ligne, écrit « Libellé | adresse ». Par exemple « Guide des tailles | /pages/guide-des-tailles ». Ils s’ajoutent à la première colonne.',
    },
    {
      id: 'contact',
      click: group('Contact'),
      target: ['appearance-note', 'appearance-section'],
      title: 'Contact',
      body:
        'Les textes de la page Contact : titre, texte d’introduction, horaires, message de confirmation après l’envoi du formulaire.\n' +
        'L’e-mail, le téléphone et l’adresse postale se modifient dans « Réglages ».',
    },
    {
      id: 'fiche-produit',
      click: group('Fiche produit et achat'),
      target: ['appearance-note', 'appearance-section'],
      title: 'Fiche produit et achat',
      body:
        'Les phrases communes à toutes les fiches produit et au parcours d’achat : livraison, retours et échanges, mention d’engagement, messages de disponibilité (« En stock », « Plus que quelques pièces »), mentions du panier et de la commande.',
    },
    {
      id: 'guide-tailles',
      click: group('Fiche produit et achat'),
      target: ['text:product.sizeguide.default', 'appearance-section'],
      title: 'Le guide des tailles par défaut',
      body:
        'Ce guide s’affiche sur tous les produits qui n’ont pas leur propre guide. Il accepte une mise en forme simple (« ## Titre », « - » pour une liste) et l’aperçu, à côté, montre le rendu.\n' +
        'Vide : la boutique affiche le message d’attente du champ suivant.',
    },
    {
      id: 'cookies',
      click: group('Cookies'),
      target: ['appearance-note', 'appearance-section'],
      title: 'Cookies',
      body: 'Le titre, le texte et le bouton de la fenêtre d’information sur les cookies, ainsi que le lien vers la politique de confidentialité.',
      avoid: 'Modifier ce texte sans avis juridique : il décrit ce que le site enregistre réellement.',
    },
    {
      id: 'referencement',
      click: group('Référencement'),
      target: ['appearance-note', 'appearance-section'],
      title: 'Référencement',
      body:
        'Ce que les moteurs de recherche et les réseaux sociaux affichent quand le site est cité : son titre, sa description (150 à 160 caractères conseillés) et l’image de partage, au format paysage.\n' +
        'Ces textes ne se voient pas sur le site lui-même.',
    },
    {
      id: 'emails',
      click: group('E-mails'),
      target: ['appearance-note', 'appearance-section'],
      title: 'E-mails',
      body: 'Le nom d’expéditeur affiché dans la boîte de réception des clients, et la phrase placée en bas des e-mails envoyés par la boutique (confirmation de commande, expédition…).',
    },
    {
      id: 'variables',
      target: 'appearance-vars',
      title: 'Les mots entre accolades',
      body:
        'Dans un texte, {boutique} est remplacé par le nom de la boutique, {slogan} par le slogan, {pourcentage} par la part reversée aux associations et {annee} par l’année en cours.\n' +
        'Ces valeurs se règlent une seule fois, dans « Réglages » : tous les textes suivent.',
      avoid: 'Remplacer {pourcentage} par un chiffre écrit en dur : le jour où le pourcentage change, le texte deviendrait faux.',
    },
    {
      id: 'enregistrer',
      target: ['appearance-save', 'appearance-save-bar'],
      title: '« Enregistrer »',
      body:
        'Un seul bouton pour toutes les rubriques : il enregistre l’ensemble de vos modifications et les met en ligne. Il reste grisé tant que rien n’a changé, ou si un lien est mal écrit.\n' +
        'À côté, « Annuler les modifications » efface tout ce qui n’est pas enregistré, et un compteur rappelle le nombre de changements en attente.',
      avoid: 'Enregistrer sans vérifier : ouvrez ensuite « Voir le site » et regardez la page modifiée, sur ordinateur et sur téléphone.',
    },
    {
      id: 'fin',
      click: group('Bandeau d’annonce'),
      title: 'Le site parle avec vos mots',
      body:
        'À retenir : choisir la rubrique, modifier, enregistrer, puis vérifier sur le site.\n' +
        'Suite conseillée : le module « Messages ».',
    },
  ]),
};

/* ========================================================================
   9. Messages
   ======================================================================== */

const MESSAGES: TourModule = {
  id: 'messages',
  title: 'Messages',
  summary: 'Lire les messages envoyés depuis la page Contact, y répondre et les classer.',
  minutes: 2,
  routes: ['/admin/messages'],
  memo: [
    'Les messages viennent du formulaire de la page Contact de la boutique.',
    '« Répondre par e-mail » ouvre votre messagerie habituelle : la réponse part de votre boîte, pas de l’administration.',
    '« Marquer comme traité » classe le message. Faites-le seulement après avoir répondu.',
    'La liste s’ouvre sur les messages « À traiter ». La pastille du menu indique combien il en reste.',
  ],
  steps: on('/admin/messages', [
    {
      id: 'filtre',
      target: 'messages-filter',
      title: 'À traiter, traités, tous',
      body: 'Cette liste choisit les messages affichés. L’écran s’ouvre sur « À traiter » : votre travail en attente. « Traités » sert à retrouver un ancien échange.',
    },
    {
      id: 'message',
      target: ['messages-item', 'messages-list'],
      title: 'Lire un message',
      body:
        'Chaque encadré est un message envoyé depuis la page Contact : son objet, le nom et l’e-mail de l’expéditeur, la date et le texte.\n' +
        'Un message à traiter porte un trait vert à gauche et l’étiquette « À traiter ».',
    },
    {
      id: 'repondre',
      target: ['messages-reply', 'messages-list'],
      title: '« Répondre par e-mail »',
      body: 'Ouvre votre messagerie habituelle avec l’adresse du client et l’objet déjà remplis. Vous écrivez et envoyez la réponse depuis votre propre boîte e-mail.',
      avoid: 'Penser que la réponse est partie parce que vous avez cliqué : rien n’est envoyé tant que vous n’avez pas appuyé sur « Envoyer » dans votre messagerie.',
    },
    {
      id: 'traite',
      target: ['messages-handle', 'messages-list'],
      title: '« Marquer comme traité »',
      body: 'Classe le message : il quitte la liste « À traiter » et la pastille du menu diminue. Le message reste consultable dans « Traités ».',
      avoid: 'Marquer comme traité avant d’avoir répondu : le message sort de votre liste de travail, et il n’y a pas de bouton pour le remettre « à traiter ».',
    },
    {
      id: 'fin',
      title: 'Un passage par jour',
      body:
        'Un client qui écrit attend une réponse rapide : ouvrez cet écran au moins une fois par jour.\n' +
        'Suite conseillée : le module « Réglages ».',
    },
  ]),
};

/* ========================================================================
   10. Réglages
   ======================================================================== */

const REGLAGES: TourModule = {
  id: 'reglages',
  title: 'Réglages',
  summary: 'Le nom de la boutique, la part reversée, les frais de livraison, les coordonnées et le seuil de stock bas.',
  minutes: 4,
  routes: ['/admin/reglages'],
  memo: [
    'Les réglages alimentent la boutique, le pied de page et les e-mails : une modification se voit partout.',
    'Les frais de livraison sont un forfait unique par commande. Un seuil permet d’offrir la livraison à partir d’un certain montant.',
    'La part reversée aux associations sert au calcul affiché sur le tableau de bord et dans les textes du site.',
    'Un réseau social laissé vide masque son icône sur la boutique.',
    'Le seuil de stock bas décide à partir de quelle quantité une variante est signalée.',
    'Rien n’est pris en compte avant « Enregistrer les réglages ».',
  ],
  steps: on('/admin/reglages', [
    {
      id: 'boutique',
      target: 'settings-shop',
      title: 'La boutique',
      body: 'Le nom de la boutique et son slogan. Ils sont repris un peu partout : pied de page, e-mails, et dans les textes qui utilisent {boutique} et {slogan}.',
    },
    {
      id: 'part-reversee',
      target: 'settings-association',
      title: 'La part reversée aux associations',
      body: 'Le pourcentage des ventes reversé aux associations, entre 0 et 100. Il sert à calculer le montant affiché sur le tableau de bord, et il est repris dans les textes du site qui utilisent {pourcentage}.',
      avoid: 'Modifier ce chiffre sans décision de la direction : c’est un engagement public de la marque.',
    },
    {
      id: 'accueil',
      target: 'settings-home',
      title: 'La page d’accueil',
      body:
        'Le titre principal, le sous-titre et le grand visuel du bloc de campagne, tout en haut de la page d’accueil.\n' +
        'Les autres textes de l’accueil se règlent dans « Apparence et textes ».',
    },
    {
      id: 'visuel',
      target: ['settings-hero-image', 'settings-home'],
      title: 'Changer un visuel',
      body:
        '« Choisir une image » (ou « Remplacer ») envoie une nouvelle image : JPEG, PNG ou WebP, 5 Mo maximum. Pour le visuel principal, préférez un format paysage. « Retirer » enlève l’image actuelle.\n' +
        'Le changement n’est en ligne qu’après « Enregistrer les réglages ».',
      avoid: 'Envoyer une photo trop petite : elle serait floue sur un grand écran.',
    },
    {
      id: 'univers',
      target: 'settings-universes',
      title: 'Les visuels des univers',
      body: 'Une image pour Homme, une pour Femme, une pour Enfant. Elles s’affichent sur l’accueil et en tête des pages de chaque univers. Sans image, la boutique montre un bloc neutre.',
    },
    {
      id: 'frais',
      target: 'settings-fee',
      title: 'Les frais de livraison',
      body: 'Le montant ajouté à chaque commande, quel que soit le nombre d’articles : c’est un forfait unique, pour la France métropolitaine. Écrivez 0 pour une livraison toujours gratuite.',
    },
    {
      id: 'franco',
      target: 'settings-free',
      title: 'La livraison offerte',
      body: 'À partir de ce montant de commande, les frais de livraison sont offerts. Laissez le champ vide pour ne jamais offrir la livraison.',
      avoid: 'Fixer un seuil plus bas que le prix de vos produits les moins chers : la livraison serait offerte à toutes les commandes.',
    },
    {
      id: 'contact',
      target: 'settings-contact',
      title: 'Les coordonnées',
      body: 'L’e-mail, le téléphone et l’adresse postale de la marque. Ils sont affichés sur la boutique, notamment sur la page Contact.',
      avoid: 'Indiquer une adresse e-mail que personne ne relève : c’est celle que les clients utiliseront.',
    },
    {
      id: 'reseaux',
      target: 'settings-social',
      title: 'Les réseaux sociaux',
      body: 'L’adresse complète de vos pages Instagram, TikTok et Facebook. Un champ laissé vide masque l’icône correspondante sur la boutique. Les autres réseaux se règlent dans « Apparence et textes », rubrique « Pied de page ».',
    },
    {
      id: 'seuil-stock',
      target: 'settings-low',
      title: 'Le seuil de stock bas',
      body:
        'Une variante est signalée « stock bas » quand sa quantité disponible est égale ou inférieure à ce nombre. Cela alimente le tableau de bord et le filtre de l’écran Stock.\n' +
        'Avec 0, seules les ruptures sont signalées.',
    },
    {
      id: 'enregistrer',
      target: 'settings-save',
      title: '« Enregistrer les réglages »',
      body: 'Un seul bouton pour tout l’écran. La mention « Modifications non enregistrées » s’affiche à côté tant que des changements sont en attente. Si vous quittez la page sans enregistrer, une confirmation vous est demandée.',
    },
    {
      id: 'fin',
      title: 'Formation terminée',
      body:
        'Vous avez fait le tour de l’administration. Chaque module reste disponible dans le centre de formation, avec son aide-mémoire.\n' +
        'Un doute devant un écran ? Le lien « Aide sur cette page » relance l’explication.',
    },
  ]),
};

/** Modules dans l'ordre conseillé. */
export const TOUR_MODULES: readonly TourModule[] = [
  DECOUVERTE,
  CATALOGUE,
  STOCK,
  COMMANDES,
  PROMOTIONS,
  CONCOURS,
  CONTENUS,
  APPARENCE,
  MESSAGES,
  REGLAGES,
];
