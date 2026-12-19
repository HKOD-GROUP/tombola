import { DOCUMENT } from '@angular/common';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';

import { TourModule, TourStep, TourView } from './tour.model';
import { TOUR_MODULES } from './tour.modules';

const STORAGE_KEY = 'esper_admin_formation_v1';

interface StoredProgress {
  /** Étapes vues, par module. */
  seen: Record<string, string[]>;
  /** Invitation de première connexion refusée définitivement. */
  inviteRefused?: boolean;
}

export type ModuleStatus = 'new' | 'started' | 'done';

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * Moteur de la formation interactive : enchaîne les étapes d'un module, navigue
 * vers l'écran de l'étape, attend que la cible existe, et mémorise les étapes vues
 * dans le navigateur. Il ne fait aucun appel à l'API et ne clique que sur les
 * éléments désignés par `open` / `click` / `shut` (affichages locaux).
 */
@Injectable({ providedIn: 'root' })
export class TourService {
  private readonly router = inject(Router);
  private readonly document = inject(DOCUMENT);

  readonly modules: readonly TourModule[] = TOUR_MODULES;

  /** Étape affichée ; `null` hors visite. */
  readonly view = signal<TourView | null>(null);
  /** Changement d'étape en cours (navigation, attente de la cible). */
  readonly busy = signal(false);
  readonly active = computed(() => this.view() !== null || this.busy());
  /** Demande d'ouverture du tiroir du menu, suivie par le cadre de l'admin. */
  readonly drawerWanted = signal(false);

  private readonly progress = signal<StoredProgress>(this.read());
  private readonly invitePostponed = signal(false);
  /** Invitation de première connexion : aucune progression, jamais refusée. */
  readonly inviteVisible = computed(
    () => !this.active() && !this.invitePostponed() && !this.progress().inviteRefused && !Object.keys(this.progress().seen).length,
  );

  /** Invalide les changements d'étape en cours quand un autre est demandé. */
  private sequence = 0;

  /* ---------- Progression ---------- */

  seenCount(moduleId: string): number {
    const module = this.find(moduleId);
    const seen = this.progress().seen[moduleId] ?? [];
    return module ? module.steps.filter((s) => seen.includes(s.id)).length : 0;
  }

  status(moduleId: string): ModuleStatus {
    const seen = this.seenCount(moduleId);
    const total = this.find(moduleId)?.steps.length ?? 0;
    return seen === 0 ? 'new' : seen >= total ? 'done' : 'started';
  }

  /** Module couvrant une adresse de l'admin (préfixe le plus précis), pour « Aide sur cette page ». */
  moduleForUrl(url: string): TourModule | null {
    const path = url.split(/[?#]/)[0];
    let best: { module: TourModule; length: number } | null = null;
    for (const module of this.modules) {
      for (const route of module.routes) {
        if ((path === route || path.startsWith(route + '/')) && (!best || route.length > best.length)) {
          best = { module, length: route.length };
        }
      }
    }
    return best?.module ?? null;
  }

  refuseInvite(): void {
    this.write({ ...this.progress(), inviteRefused: true });
  }

  postponeInvite(): void {
    this.invitePostponed.set(true);
  }

  /* ---------- Déroulement ---------- */

  start(moduleId: string, index = 0): void {
    const module = this.find(moduleId);
    if (module) {
      void this.go(module, Math.min(Math.max(index, 0), module.steps.length - 1));
    }
  }

  /** Reprend à la première étape non vue. */
  resume(moduleId: string): void {
    const module = this.find(moduleId);
    if (!module) {
      return;
    }
    const seen = this.progress().seen[moduleId] ?? [];
    const index = module.steps.findIndex((s) => !seen.includes(s.id));
    void this.go(module, index < 0 ? 0 : index);
  }

  restart(moduleId: string): void {
    const seen = { ...this.progress().seen };
    delete seen[moduleId];
    this.write({ ...this.progress(), seen });
    this.start(moduleId);
  }

  /** Lance le module de l'écran courant, à sa première étape sur cet écran. */
  startForUrl(url: string): void {
    const module = this.moduleForUrl(url);
    if (!module) {
      return;
    }
    const path = url.split(/[?#]/)[0];
    const index = module.steps.findIndex((s) => !!s.route && routeMatches(s.route, path));
    void this.go(module, index < 0 ? 0 : index);
  }

  next(): void {
    const view = this.view();
    if (!view || this.busy()) {
      return;
    }
    if (view.index >= view.module.steps.length - 1) {
      this.quit();
    } else {
      void this.go(view.module, view.index + 1);
    }
  }

  prev(): void {
    const view = this.view();
    if (view && !this.busy() && view.index > 0) {
      void this.go(view.module, view.index - 1);
    }
  }

  /** Module suivant dans l'ordre conseillé, s'il existe. */
  following(module: TourModule): TourModule | null {
    return this.modules[this.modules.indexOf(module) + 1] ?? null;
  }

  startFollowing(): void {
    const view = this.view();
    const following = view ? this.following(view.module) : null;
    if (view && following) {
      this.cleanup(view.module);
      void this.go(following, 0);
    }
  }

  quit(): void {
    this.sequence++;
    const view = this.view();
    if (view) {
      this.cleanup(view.module);
    }
    this.drawerWanted.set(false);
    this.busy.set(false);
    this.view.set(null);
  }

  private async go(module: TourModule, index: number): Promise<void> {
    const token = ++this.sequence;
    const step = module.steps[index];
    this.busy.set(true);
    try {
      if (!step.drawer) {
        this.drawerWanted.set(false);
      }
      const navigated = await this.ensureRoute(step);
      if (token !== this.sequence) {
        return;
      }
      if (step.shut) {
        this.locate(step.shut)?.click();
      }
      if (step.drawer) {
        this.drawerWanted.set(true);
        // Le tiroir glisse en 300 ms : la cible est mesurée une fois en place.
        await sleep(360);
      }
      if (step.click) {
        (await this.waitFor([step.click], navigated ? 3500 : 900))?.click();
        await sleep(60);
      }
      const targets = step.target ? ([] as string[]).concat(step.target) : [];
      let element = targets.length ? await this.waitFor(targets, navigated ? 3500 : 900) : null;
      if (!element && step.open && targets.length) {
        this.locate(step.open)?.click();
        element = await this.waitFor(targets, 1200);
      }
      if (token !== this.sequence) {
        return;
      }
      this.markSeen(module.id, step.id);
      this.view.set({ module, index, step, element, missing: targets.length > 0 && !element });
    } finally {
      if (token === this.sequence) {
        this.busy.set(false);
      }
    }
  }

  /** Amène l'écran de l'étape ; `true` si une navigation a eu lieu. */
  private async ensureRoute(step: TourStep): Promise<boolean> {
    if (!step.route || routeMatches(step.route, this.path())) {
      return false;
    }
    try {
      if (!step.route.includes(':id')) {
        await this.router.navigateByUrl(step.route);
        return true;
      }
      // Fiche existante : on suit l'adresse du premier lien de la liste, sans rien cliquer.
      const from = step.openFrom;
      if (!from) {
        return false;
      }
      if (!routeMatches(from.route, this.path())) {
        await this.router.navigateByUrl(from.route);
      }
      const href = (await this.waitFor(from.link, 3500))?.getAttribute('href');
      if (href) {
        await this.router.navigateByUrl(href);
      }
    } catch {
      // Navigation refusée ou en échec : l'étape s'affiche quand même, centrée.
    }
    return true;
  }

  private path(): string {
    return this.router.url.split(/[?#]/)[0];
  }

  /** Premier élément visible portant l'une des valeurs de `data-tour`, dans l'ordre des valeurs. */
  locate(target: string): HTMLElement | null {
    const all = Array.from(this.document.querySelectorAll<HTMLElement>('[data-tour]'));
    return all.find((el) => el.getAttribute('data-tour') === target && visible(el)) ?? null;
  }

  /**
   * Attend qu'une cible existe. S'arrête plus tôt quand l'écran a fini de charger
   * sans elle (liste vide, erreur) : l'étape s'affichera centrée.
   */
  private async waitFor(targets: string[], timeout: number): Promise<HTMLElement | null> {
    const started = Date.now();
    let settledChecks = 0;
    for (;;) {
      for (const target of targets) {
        const el = this.locate(target);
        if (el) {
          return el;
        }
      }
      const elapsed = Date.now() - started;
      if (elapsed >= timeout) {
        return null;
      }
      settledChecks = this.screenLoading() ? 0 : settledChecks + 1;
      if (elapsed >= 500 && settledChecks >= 4) {
        return null;
      }
      await sleep(90);
    }
  }

  /** L'écran affiche encore un état de chargement (squelette ou « Chargement… »). */
  private screenLoading(): boolean {
    const main = this.document.querySelector('main');
    return !!main && (!!main.querySelector('.skeleton, [aria-busy="true"]') || /Chargement/.test(main.textContent ?? ''));
  }

  private cleanup(module: TourModule): void {
    for (const target of module.cleanup ?? []) {
      this.locate(target)?.click();
    }
  }

  private find(moduleId: string): TourModule | undefined {
    return this.modules.find((m) => m.id === moduleId);
  }

  private markSeen(moduleId: string, stepId: string): void {
    const current = this.progress();
    const seen = current.seen[moduleId] ?? [];
    if (!seen.includes(stepId)) {
      this.write({ ...current, seen: { ...current.seen, [moduleId]: [...seen, stepId] } });
    }
  }

  private read(): StoredProgress {
    try {
      const raw = typeof localStorage === 'undefined' ? null : localStorage.getItem(STORAGE_KEY);
      const parsed = raw ? (JSON.parse(raw) as Partial<StoredProgress>) : null;
      if (parsed && typeof parsed.seen === 'object' && parsed.seen) {
        return { seen: parsed.seen, inviteRefused: !!parsed.inviteRefused };
      }
    } catch {
      // Stockage indisponible ou contenu illisible : on repart de zéro.
    }
    return { seen: {} };
  }

  private write(progress: StoredProgress): void {
    this.progress.set(progress);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
    } catch {
      // Navigation privée ou quota : la progression reste valable pour la session.
    }
  }
}

/** `route` exacte, ou motif `:id` (une fiche existante, jamais l'écran « nouveau »). */
export function routeMatches(route: string, path: string): boolean {
  const pattern = route
    .split('/')
    .map((segment) => (segment === ':id' ? '(?!nouveau$)[^/]+' : segment.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')))
    .join('/');
  return new RegExp(`^${pattern}$`).test(path);
}

function visible(el: HTMLElement): boolean {
  const rect = el.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0;
}
