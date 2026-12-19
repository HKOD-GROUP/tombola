import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';

import { AdminDailyStat } from '../../core/models/esper.models';
import { formatEuros } from '../../core/utils/format';

const W = 720;
const H = 230;
const M = { top: 12, right: 8, bottom: 26, left: 56 };
/** Nombre maximal de jours affichés (les plus récents). */
const MAX_DAYS = 90;
const DAY_MS = 86_400_000;

function parseDay(date: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(date);
  return m ? Date.UTC(+m[1], +m[2] - 1, +m[3]) : null;
}

/**
 * Chiffre d'affaires par jour : une série, barres fines, infobulle au survol
 * ou au focus clavier, vue tableau en alternative. L'API n'envoie que les jours
 * ayant au moins une commande payée : les jours sans vente sont remis à zéro
 * pour que l'axe du temps reste régulier.
 */
@Component({
  selector: 'app-daily-chart',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mb-3 flex items-center justify-between gap-3">
      <h2>Chiffre d’affaires par jour</h2>
      @if (series().length) {
        <button type="button" class="btn-ghost btn-sm" (click)="showTable.set(!showTable())" [attr.aria-pressed]="showTable()">
          {{ showTable() ? 'Voir le graphique' : 'Voir le tableau' }}
        </button>
      }
    </div>
    @if (!series().length) {
      <p class="py-10 text-center text-sm text-ink-500">Aucune vente pour le moment.</p>
    } @else if (showTable()) {
      <div class="max-h-72 overflow-auto">
        <table class="table-admin">
          <thead><tr><th>Jour</th><th class="text-right">Commandes</th><th class="text-right">CA</th></tr></thead>
          <tbody>
            @for (d of series(); track d.date) {
              <tr>
                <td>{{ label(d.date) }}</td>
                <td class="text-right tabular-nums">{{ d.orders }}</td>
                <td class="text-right tabular-nums">{{ euros(d.revenueCents) }}</td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    } @else {
      <div class="relative">
        <svg [attr.viewBox]="'0 0 ' + w + ' ' + h" class="h-auto w-full" role="group" [attr.aria-label]="summary()">
          @for (t of ticks(); track t.value) {
            <line [attr.x1]="m.left" [attr.x2]="w - m.right" [attr.y1]="t.y" [attr.y2]="t.y" stroke="#E6E6E3" stroke-width="1" />
            <text [attr.x]="m.left - 8" [attr.y]="t.y + 4" text-anchor="end" font-size="11" fill="#737370">{{ t.label }}</text>
          }
          @for (b of bars(); track b.day.date; let i = $index) {
            <path [attr.d]="b.path" [attr.fill]="hover() === i ? '#012616' : '#025532'" pointer-events="none" />
            <rect [attr.x]="b.hitX" [attr.y]="m.top" [attr.width]="b.hitW" [attr.height]="plotH" fill="transparent"
              tabindex="0" role="img" [attr.aria-label]="b.aria" class="outline-none focus-visible:stroke-ink"
              (mouseenter)="hover.set(i)" (mouseleave)="hover.set(null)" (focus)="hover.set(i)" (blur)="hover.set(null)" />
          }
          @for (x of xLabels(); track x.label) {
            <text [attr.x]="x.x" [attr.y]="h - 8" text-anchor="middle" font-size="11" fill="#737370">{{ x.label }}</text>
          }
          <line [attr.x1]="m.left" [attr.x2]="w - m.right" [attr.y1]="m.top + plotH" [attr.y2]="m.top + plotH" stroke="#A3A39E" stroke-width="1" />
        </svg>
        @if (tooltip(); as t) {
          <div class="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full whitespace-nowrap border border-line bg-white px-3 py-2 text-xs shadow-md"
            [style.left.%]="t.leftPct" [style.top.%]="t.topPct">
            <p class="font-medium text-ink">{{ t.label }}</p>
            <p class="text-ink-700">{{ t.revenue }} · {{ t.orders }} commande{{ t.orders > 1 ? 's' : '' }}</p>
          </div>
        }
      </div>
      @if (truncated()) {
        <p class="hint">{{ maxDays }} derniers jours affichés.</p>
      }
    }
  `,
})
export class DailyChartComponent {
  readonly days = input<AdminDailyStat[]>([]);
  readonly showTable = signal(false);
  readonly hover = signal<number | null>(null);

  readonly w = W;
  readonly h = H;
  readonly m = M;
  readonly maxDays = MAX_DAYS;
  readonly plotH = H - M.top - M.bottom;
  private readonly plotW = W - M.left - M.right;

  readonly euros = (c: number) => formatEuros(c);

  label(date: string): string {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(date);
    return m ? `${m[3]}/${m[2]}` : date;
  }

  /** Série continue (un point par jour) du premier au dernier jour reçu. */
  private readonly filled = computed<AdminDailyStat[]>(() => {
    const known = new Map<number, AdminDailyStat>();
    for (const d of this.days() ?? []) {
      const t = parseDay(d.date);
      if (t !== null) {
        known.set(t, d);
      }
    }
    if (!known.size) {
      return [];
    }
    const times = [...known.keys()];
    const first = Math.min(...times);
    const last = Math.max(...times);
    const out: AdminDailyStat[] = [];
    for (let t = first; t <= last; t += DAY_MS) {
      out.push(known.get(t) ?? { date: new Date(t).toISOString().slice(0, 10), orders: 0, revenueCents: 0 });
    }
    return out;
  });

  readonly truncated = computed(() => this.filled().length > MAX_DAYS);
  readonly series = computed(() => this.filled().slice(-MAX_DAYS));

  private readonly max = computed(() => {
    const raw = Math.max(0, ...this.series().map((d) => d.revenueCents));
    if (raw === 0) {
      return 10000;
    }
    // Arrondi « joli » au-dessus : 1, 2, 5 x 10^n euros.
    const euros = raw / 100;
    const pow = Math.pow(10, Math.floor(Math.log10(euros)));
    const step = [1, 2, 5, 10].find((s) => s * pow >= euros) ?? 10;
    return step * pow * 100;
  });

  readonly ticks = computed(() =>
    [0, 0.25, 0.5, 0.75, 1].map((f) => ({
      value: f,
      y: M.top + this.plotH * (1 - f),
      label: formatEuros(Math.round(this.max() * f), true),
    })),
  );

  readonly bars = computed(() => {
    const days = this.series();
    const band = this.plotW / Math.max(days.length, 1);
    const bw = Math.max(2, Math.min(22, band - 2));
    return days.map((day, i) => {
      const x = M.left + i * band + (band - bw) / 2;
      const hBar = (day.revenueCents / this.max()) * this.plotH;
      const y = M.top + this.plotH - hBar;
      const base = M.top + this.plotH;
      const path = hBar <= 0 ? '' : `M${x},${base} V${y} H${x + bw} V${base} Z`;
      const aria = `${this.label(day.date)} : ${formatEuros(day.revenueCents)}, ${day.orders} commande${day.orders > 1 ? 's' : ''}`;
      return { day, path, aria, hitX: M.left + i * band, hitW: band, cx: x + bw / 2, top: y };
    });
  });

  readonly xLabels = computed(() => {
    const bars = this.bars();
    if (!bars.length) {
      return [];
    }
    const idx = Array.from(new Set([0, Math.floor((bars.length - 1) / 2), bars.length - 1]));
    return idx.map((i) => ({ x: bars[i].cx, label: this.label(bars[i].day.date) }));
  });

  readonly tooltip = computed(() => {
    const i = this.hover();
    const b = i === null ? null : this.bars()[i];
    if (!b) {
      return null;
    }
    return {
      // Bornée pour que l'infobulle ne sorte pas du cadre aux extrémités.
      leftPct: Math.min(88, Math.max(12, (b.cx / W) * 100)),
      topPct: (Math.min(b.top, M.top + this.plotH - 4) / H) * 100,
      label: this.label(b.day.date),
      revenue: formatEuros(b.day.revenueCents),
      orders: b.day.orders,
    };
  });

  readonly summary = computed(() => {
    const days = this.series();
    const total = days.reduce((n, d) => n + d.revenueCents, 0);
    return `Chiffre d’affaires par jour sur ${days.length} jour${days.length > 1 ? 's' : ''}, total ${formatEuros(total)}.`;
  });
}
