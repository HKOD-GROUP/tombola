import { DOCUMENT } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, NgZone, computed, effect, inject, viewChild } from '@angular/core';
import { ArrowLeft, ArrowRight, LucideAngularModule, TriangleAlert, X } from 'lucide-angular';

import { TourService } from './tour.service';

const GAP = 12;
const EDGE = 8;
/** Hauteur de la barre supérieure fixe, à laisser dégagée au-dessus d'une cible. */
const TOP_BAR = 64;

/**
 * Superposition de la formation : assombrit l'écran, découpe un halo autour de
 * l'élément expliqué et place la bulle à côté (dessous, dessus, à droite, à
 * gauche, sinon en bord d'écran), sans jamais sortir de la fenêtre. La position
 * est recalculée au défilement, au redimensionnement et tant que la mise en
 * page bouge. Le voile bloque les clics : rien ne peut être déclenché par
 * mégarde pendant une visite.
 *
 * Clavier : flèches droite / gauche et Entrée pour avancer ou reculer, Échap
 * pour quitter, Tab piégé dans la bulle. Chaque étape est annoncée aux lecteurs
 * d'écran, et le focus revient à son point de départ à la fermeture.
 */
@Component({
  selector: 'app-tour-overlay',
  standalone: true,
  imports: [LucideAngularModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    .tour-veil { position: fixed; inset: 0; z-index: 70; cursor: default; }
    .tour-hole {
      position: fixed; z-index: 71; pointer-events: none; border-radius: 3px;
      box-shadow: 0 0 0 2px #fff, 0 0 0 4px #025532, 0 0 0 200vmax rgba(23, 23, 23, 0.58);
    }
    .tour-hole.is-empty { box-shadow: 0 0 0 200vmax rgba(23, 23, 23, 0.58); }
    .tour-bubble {
      position: fixed; z-index: 72; display: flex; flex-direction: column;
      width: min(384px, calc(100vw - 16px)); max-height: min(72vh, 520px);
      background: #fff; color: #171717; border: 1px solid #d9d9d5; border-top: 3px solid #025532;
      box-shadow: 0 18px 48px rgba(23, 23, 23, 0.28); outline: none;
    }
    .tour-anim.tour-hole { transition: top 0.22s ease, left 0.22s ease, width 0.22s ease, height 0.22s ease; }
    .tour-anim.tour-bubble { transition: top 0.22s ease, left 0.22s ease; }
    .tour-body { overflow-y: auto; overscroll-behavior: contain; }
    .tour-title { font-size: 17px; line-height: 24px; font-weight: 500; letter-spacing: 0; }
    .tour-bar { height: 2px; background: #e6e6e3; }
    .tour-bar > span { display: block; height: 100%; background: #025532; transition: width 0.2s ease; }
    @media (prefers-reduced-motion: reduce) {
      .tour-anim.tour-hole, .tour-anim.tour-bubble, .tour-bar > span { transition: none; }
    }
  `,
  template: `
    @if (tour.view(); as v) {
      <div class="tour-veil" aria-hidden="true" (click)="$event.stopPropagation()"></div>
      <div #hole class="tour-hole" aria-hidden="true"></div>
      <div
        #bubble
        class="tour-bubble"
        role="dialog"
        aria-modal="true"
        aria-labelledby="tour-title"
        aria-describedby="tour-text"
        tabindex="-1"
        [attr.aria-busy]="tour.busy()"
        [attr.data-tour-step]="v.module.id + '/' + v.step.id"
        [attr.data-tour-missing]="v.missing"
        (keydown)="trapFocus($event)"
      >
        <div class="flex items-center justify-between gap-3 pl-4 pr-1 pt-1">
          <p class="min-w-0 truncate text-[10px] font-medium uppercase tracking-[0.14em] text-ink-500">Formation · {{ v.module.title }}</p>
          <button type="button" class="flex h-10 shrink-0 items-center gap-1.5 px-3 text-xs text-ink-700 transition-colors hover:bg-ink-100 hover:text-esper" (click)="tour.quit()">
            Quitter
            <span class="flex"><lucide-icon [img]="icClose" [size]="15" [strokeWidth]="1.5" aria-hidden="true" /></span>
          </button>
        </div>

        <div class="tour-body px-4 pb-4">
          <h2 id="tour-title" class="tour-title">{{ v.step.title }}</h2>
          <div id="tour-text" class="mt-2 space-y-2 text-sm leading-relaxed text-ink-800">
            @for (line of lines(); track $index) {
              <p>{{ line }}</p>
            }
          </div>
          @if (v.step.avoid) {
            <div class="mt-3 flex gap-2.5 border border-flame-100 bg-flame-50 px-3 py-2.5 text-sm leading-relaxed text-flame-700">
              <span class="mt-0.5 flex shrink-0"><lucide-icon [img]="icWarn" [size]="16" [strokeWidth]="1.5" aria-hidden="true" /></span>
              <p><strong class="font-medium">À éviter.</strong> {{ v.step.avoid }}</p>
            </div>
          }
          @if (v.missing) {
            <p class="mt-3 border border-line bg-ink-50 px-3 py-2 text-xs leading-relaxed text-ink-600">
              L’élément décrit n’est pas affiché en ce moment (liste vide, donnée absente ou écran indisponible). L’explication reste valable : vous le retrouverez à cet endroit dès qu’il existera.
            </p>
          }
        </div>

        <div class="tour-bar shrink-0" aria-hidden="true"><span [style.width.%]="((v.index + 1) / v.module.steps.length) * 100"></span></div>
        <div class="flex shrink-0 flex-wrap items-center justify-between gap-2 px-4 py-3">
          <p class="text-xs tabular-nums text-ink-600">
            <span aria-hidden="true">{{ v.index + 1 }} / {{ v.module.steps.length }}</span>
            <span class="sr-only">Étape {{ v.index + 1 }} sur {{ v.module.steps.length }}</span>
          </p>
          <div class="flex flex-wrap justify-end gap-2">
            <button type="button" class="btn-secondary btn-sm" [disabled]="v.index === 0 || tour.busy()" (click)="tour.prev()">
              <span class="flex"><lucide-icon [img]="icPrev" [size]="15" aria-hidden="true" /></span> Précédent
            </button>
            @if (v.index < v.module.steps.length - 1) {
              <button type="button" class="btn-primary btn-sm" [disabled]="tour.busy()" (click)="tour.next()">
                Suivant <span class="flex"><lucide-icon [img]="icNext" [size]="15" aria-hidden="true" /></span>
              </button>
            } @else {
              @if (tour.following(v.module); as following) {
                <button type="button" class="btn-secondary btn-sm" [disabled]="tour.busy()" (click)="tour.startFollowing()">Module suivant : {{ following.title }}</button>
              }
              <button type="button" class="btn-primary btn-sm" [disabled]="tour.busy()" (click)="tour.next()">Terminer</button>
            }
          </div>
        </div>
      </div>
      <p class="sr-only" role="status" aria-live="polite">{{ announcement() }}</p>
    }
  `,
})
export class TourOverlayComponent {
  readonly tour = inject(TourService);
  private readonly document = inject(DOCUMENT);
  private readonly zone = inject(NgZone);

  private readonly hole = viewChild<ElementRef<HTMLElement>>('hole');
  private readonly bubble = viewChild<ElementRef<HTMLElement>>('bubble');

  readonly icClose = X;
  readonly icPrev = ArrowLeft;
  readonly icNext = ArrowRight;
  readonly icWarn = TriangleAlert;

  readonly lines = computed(() => (this.tour.view()?.step.body ?? '').split('\n').filter((l) => l.trim()));
  readonly announcement = computed(() => {
    const v = this.tour.view();
    return v ? `Étape ${v.index + 1} sur ${v.module.steps.length}. ${v.step.title}. ${v.step.body} ${v.step.avoid ? 'À éviter : ' + v.step.avoid : ''}` : '';
  });

  /** Élément qui avait le focus avant la visite, pour le lui rendre. */
  private opener: HTMLElement | null = null;
  private frame = 0;

  constructor() {
    const window = this.document.defaultView;
    const schedule = () => {
      if (!this.frame && window) {
        this.frame = window.requestAnimationFrame(() => {
          this.frame = 0;
          this.layout();
        });
      }
    };
    const onKey = (event: KeyboardEvent) => this.onKey(event);
    // Piège de focus : un focus posé ailleurs pendant la visite revient dans la bulle.
    const onFocus = (event: FocusEvent) => {
      const bubble = this.bubble()?.nativeElement;
      if (bubble && this.tour.view() && event.target instanceof Node && !bubble.contains(event.target)) {
        bubble.focus({ preventScroll: true });
      }
    };

    // Écoutes hors zone : le placement écrit directement les styles, sans détection de changements.
    this.zone.runOutsideAngular(() => {
      window?.addEventListener('scroll', schedule, { capture: true, passive: true });
      window?.addEventListener('resize', schedule, { passive: true });
      this.document.addEventListener('keydown', onKey, true);
      this.document.addEventListener('focusin', onFocus, true);
    });
    // La mise en page peut bouger sans défilement (tiroir qui glisse, images, données qui arrivent).
    const timer = window?.setInterval(schedule, 250);
    inject(DestroyRef).onDestroy(() => {
      window?.removeEventListener('scroll', schedule, { capture: true });
      window?.removeEventListener('resize', schedule);
      this.document.removeEventListener('keydown', onKey, true);
      this.document.removeEventListener('focusin', onFocus, true);
      window?.clearInterval(timer);
      this.tour.quit();
    });

    let wasActive = false;
    effect(() => {
      const view = this.tour.view();
      if (view && !wasActive) {
        this.opener = this.document.activeElement as HTMLElement | null;
      }
      if (!view && wasActive) {
        const opener = this.opener;
        this.opener = null;
        // Point de départ disparu (invitation, autre écran) : le focus va au bouton « Formation » de la barre.
        const usable = !!opener && opener.isConnected && opener !== this.document.body;
        setTimeout(() => (usable ? opener : this.document.querySelector<HTMLElement>('[data-tour="shell-formation"]'))?.focus(), 80);
      }
      wasActive = !!view;
      if (view) {
        // Après le rendu du nouveau texte : la bulle a sa taille définitive.
        setTimeout(() => this.present(), 40);
      }
    });
  }

  /** Nouvelle étape : amène la cible dans la vue, place halo et bulle, garde le focus dans la bulle. */
  private present(): void {
    const view = this.tour.view();
    const bubble = this.bubble()?.nativeElement;
    const hole = this.hole()?.nativeElement;
    if (!view || !bubble || !hole) {
      return;
    }
    if (view.element?.isConnected) {
      this.bringIntoView(view.element, bubble);
    }
    bubble.classList.add('tour-anim');
    hole.classList.add('tour-anim');
    this.layout();
    setTimeout(() => {
      bubble.classList.remove('tour-anim');
      hole.classList.remove('tour-anim');
    }, 260);
    const active = this.document.activeElement as HTMLElement | null;
    if (!active || !bubble.contains(active) || (active as HTMLButtonElement).disabled) {
      bubble.focus({ preventScroll: true });
    }
  }

  private bringIntoView(el: HTMLElement, bubble: HTMLElement): void {
    const window = this.document.defaultView;
    if (!window) {
      return;
    }
    // « instant » : la feuille de style du site demande un défilement doux, qui fausserait la mesure qui suit.
    el.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' });
    if (this.pinned(el)) {
      return;
    }
    // Dans la page : la cible et sa bulle (dessous) sont centrées ensemble sous la barre supérieure.
    const rect = el.getBoundingClientRect();
    const room = window.innerHeight - TOP_BAR - EDGE;
    const needed = rect.height + GAP + bubble.offsetHeight;
    const top = needed <= room ? TOP_BAR + (room - needed) / 2 : TOP_BAR;
    window.scrollBy({ top: rect.top - top, behavior: 'instant' });
  }

  /** Cible dans un conteneur fixe ou collant (barre, tiroir, barre d'enregistrement) : la page n'a pas à défiler. */
  private pinned(el: HTMLElement): boolean {
    const window = this.document.defaultView;
    for (let node: HTMLElement | null = el; node && node !== this.document.body; node = node.parentElement) {
      const position = window?.getComputedStyle(node).position;
      if (position === 'fixed' || position === 'sticky') {
        return true;
      }
    }
    return false;
  }

  /** Place le halo sur la cible et la bulle au meilleur endroit libre, toujours dans la fenêtre. */
  private layout(): void {
    const view = this.tour.view();
    const hole = this.hole()?.nativeElement;
    const bubble = this.bubble()?.nativeElement;
    const window = this.document.defaultView;
    if (!view || !hole || !bubble || !window) {
      return;
    }
    const vw = this.document.documentElement.clientWidth || window.innerWidth;
    const vh = window.innerHeight;
    bubble.style.maxHeight = '';
    const bw = bubble.offsetWidth;
    let bh = bubble.offsetHeight;
    const clampX = (x: number) => Math.round(Math.min(Math.max(x, EDGE), Math.max(EDGE, vw - bw - EDGE)));
    const clampY = (y: number) => Math.round(Math.min(Math.max(y, EDGE), Math.max(EDGE, vh - bh - EDGE)));

    let box: { left: number; top: number; right: number; bottom: number } | null = null;
    const el = view.element;
    if (el?.isConnected) {
      const r = el.getBoundingClientRect();
      const b = { left: Math.max(4, r.left - 6), top: Math.max(4, r.top - 6), right: Math.min(vw - 4, r.right + 6), bottom: Math.min(vh - 4, r.bottom + 6) };
      if (r.width > 0 && r.height > 0 && b.right - b.left > 8 && b.bottom - b.top > 8) {
        box = b;
      }
    }

    if (!box) {
      // Pas de cible (ou cible hors écran) : voile uni, bulle centrée.
      hole.classList.add('is-empty');
      setBox(hole, vw / 2, vh / 2, 0, 0);
      bubble.style.left = `${clampX((vw - bw) / 2)}px`;
      bubble.style.top = `${clampY((vh - bh) / 2)}px`;
      return;
    }
    hole.classList.remove('is-empty');
    setBox(hole, box.left, box.top, box.right - box.left, box.bottom - box.top);

    const centerX = (box.left + box.right) / 2;
    const centerY = (box.top + box.bottom) / 2;
    const below = box.bottom + GAP;
    const above = box.top - GAP - bh;
    const right = box.right + GAP;
    const left = box.left - GAP - bw;
    let x: number;
    let y: number;
    if (below + bh <= vh - EDGE) {
      [x, y] = [clampX(centerX - bw / 2), below];
    } else if (above >= EDGE) {
      [x, y] = [clampX(centerX - bw / 2), above];
    } else if (right + bw <= vw - EDGE) {
      [x, y] = [right, clampY(centerY - bh / 2)];
    } else if (left >= EDGE) {
      [x, y] = [left, clampY(centerY - bh / 2)];
    } else if (box.bottom - box.top <= vh * 0.4 && Math.max(vh - EDGE - below, box.top - GAP - EDGE) >= 200) {
      // Petite cible, mais bulle trop haute pour tenir d'un côté : elle prend la place du côté le plus dégagé
      // (son texte défile à l'intérieur) plutôt que de recouvrir la cible.
      const roomBelow = vh - EDGE - below;
      const roomAbove = box.top - GAP - EDGE;
      bh = Math.floor(Math.max(roomBelow, roomAbove));
      bubble.style.maxHeight = `${bh}px`;
      [x, y] = [clampX(centerX - bw / 2), roomBelow >= roomAbove ? below : box.top - GAP - bh];
    } else {
      // Cible plus grande que la place libre : la bulle se pose en bas de l'écran (l'en-tête de la cible
      // reste lisible), ou en haut si la cible n'occupe que le bas.
      [x, y] = [clampX(centerX - bw / 2), box.top > vh / 2 ? EDGE : vh - bh - EDGE];
    }
    bubble.style.left = `${Math.round(x)}px`;
    bubble.style.top = `${clampY(y)}px`;
  }

  private onKey(event: KeyboardEvent): void {
    if (!this.tour.view() || event.altKey || event.ctrlKey || event.metaKey) {
      return;
    }
    const onButton = (event.target as HTMLElement | null)?.closest?.('button, a');
    let handled = true;
    if (event.key === 'Escape') {
      this.zone.run(() => this.tour.quit());
    } else if (event.key === 'ArrowRight' || (event.key === 'Enter' && !onButton)) {
      this.zone.run(() => this.tour.next());
    } else if (event.key === 'ArrowLeft') {
      this.zone.run(() => this.tour.prev());
    } else {
      handled = false;
    }
    if (handled) {
      // La visite a la main : ni le tiroir ni l'écran dessous ne réagissent à la touche.
      event.preventDefault();
      event.stopPropagation();
    }
  }

  trapFocus(event: KeyboardEvent): void {
    const bubble = this.bubble()?.nativeElement;
    if (event.key !== 'Tab' || !bubble) {
      return;
    }
    const focusable = Array.from(bubble.querySelectorAll<HTMLElement>('button:not([disabled])'));
    if (!focusable.length) {
      event.preventDefault();
      return;
    }
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    const current = this.document.activeElement;
    if (event.shiftKey && (current === first || current === bubble)) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && current === last) {
      event.preventDefault();
      first.focus();
    }
  }
}

function setBox(el: HTMLElement, left: number, top: number, width: number, height: number): void {
  el.style.left = `${Math.round(left)}px`;
  el.style.top = `${Math.round(top)}px`;
  el.style.width = `${Math.round(width)}px`;
  el.style.height = `${Math.round(height)}px`;
}
