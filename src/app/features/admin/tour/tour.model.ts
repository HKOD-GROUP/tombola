/**
 * Formation interactive du back-office : modèle d'un parcours.
 *
 * Une étape désigne un élément réel de l'écran par son attribut `data-tour="…"`.
 * Elle ne déclenche jamais d'action réelle : les seuls clics simulés (`open`,
 * `click`, `shut`) ouvrent, changent ou referment un affichage local (formulaire
 * de création, rubrique), sans aucun enregistrement.
 */
export interface TourStep {
  /** Identifiant stable dans le module (mémorisation des étapes vues). */
  id: string;
  title: string;
  /** Explication ; un paragraphe par ligne. */
  body: string;
  /** L'erreur à éviter, affichée à part. */
  avoid?: string;
  /** Valeur(s) de `data-tour` : la première cible visible est retenue. Absente : bulle centrée. */
  target?: string | string[];
  /** Route de l'écran. `:id` désigne une fiche existante, ouverte via `openFrom`. */
  route?: string;
  /** Pour une route `:id` : liste d'où la fiche est ouverte, et lien(s) `data-tour` dont l'adresse est suivie. */
  openFrom?: { route: string; link: string[] };
  /** Étape montrée dans le tiroir du menu, ouvert par le moteur. */
  drawer?: boolean;
  /** `data-tour` cliqué avant de chercher la cible (changement de rubrique, affichage local). */
  click?: string;
  /** `data-tour` cliqué seulement si la cible est absente (ouvre un formulaire de création, sans enregistrer). */
  open?: string;
  /** `data-tour` cliqué s'il est présent (referme un formulaire ouvert par une étape précédente). */
  shut?: string;
}

export interface TourModule {
  id: string;
  title: string;
  /** Une phrase : ce que l'on apprend. */
  summary: string;
  /** Durée estimée, en minutes. */
  minutes: number;
  /** Préfixes de route couverts par le module (bouton « Aide sur cette page »). */
  routes: string[];
  /** Aide-mémoire écrit, pour ceux qui préfèrent lire. */
  memo: string[];
  /** `data-tour` cliqués en fin de visite s'ils sont présents (referment les formulaires ouverts). */
  cleanup?: string[];
  steps: TourStep[];
}

/** État affiché par la superposition. */
export interface TourView {
  module: TourModule;
  index: number;
  step: TourStep;
  /** Élément mis en évidence ; `null` : bulle centrée. */
  element: HTMLElement | null;
  /** L'étape désignait une cible qui n'a pas été trouvée (liste vide, écran en erreur…). */
  missing: boolean;
}
