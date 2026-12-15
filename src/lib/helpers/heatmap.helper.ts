import type { TDayCounts, TDayKey, TDays } from "../types/activity.type.ts";

import { getTotal } from "./activity.helper.ts";
import { addDays, toDayKey } from "./date.helper.ts";



/**
 * @description
 * Intensity of a heatmap cell, 0 for no activity
 */
export type THeatLevel = 0 | 1 | 2 | 3 | 4;

/**
 * @description
 * A day in the heatmap
 */
export type THeatmapCell = {
  key: TDayKey;
  date: Date;
  counts: TDayCounts;
  total: number;
  level: THeatLevel;
  future: boolean;
};

/**
 * @description
 * A month label, placed above the first week of the month
 */
export type THeatmapMonth = {
  label: string;
  column: number;
};

/**
 * @description
 * A calendar heatmap, one column per week
 */
export type THeatmap = {
  weeks: Array<Array<THeatmapCell>>;
  months: Array<THeatmapMonth>;

  /**
   * @description
   * Opens and visits over the whole heatmap
   */
  counts: TDayCounts;

  total: number;
  activeDays: number;
};

/**
 * @description
 * Get the lower value at a given quantile of a sorted list,
 * so the busiest days always rank above the last threshold
 *
 * @param sorted - The values, sorted in ascending order
 * @param quantile - The quantile, between 0 and 1
 * @returns The value at the quantile
 */
function quantileOf(sorted: Array<number>, quantile: number): number {
  return sorted[Math.max(0, Math.ceil(quantile * sorted.length) - 1)] ?? 0;
}

/**
 * @description
 * Build a calendar heatmap ending with the current week.
 * Weeks start on Sunday, and levels follow the quartiles of the active days,
 * so one busy day does not wash out the rest.
 *
 * @param days - The daily counts
 * @param today - The current date
 * @param weekCount - The number of weeks to show
 * @param locale - The locale used for month labels, the browser's by default
 * @param minGap - The fewest weeks between two month labels; longer month names need more room
 * @returns The heatmap
 */
export function buildHeatmap(days: TDays, today: Date, weekCount: number, locale?: string, minGap = 4): THeatmap {
  const todayKey = toDayKey(today);
  const start = addDays(today, -today.getDay() - (weekCount - 1) * 7);
  const monthFormat = new Intl.DateTimeFormat(locale, { month: "short" });

  const values = Array.from({ length: weekCount * 7 }, (_, offset) => {
    const date = addDays(start, offset);
    const key = toDayKey(date);
    const counts = days[key] ?? { opened: 0, visits: 0 };

    return { key, date, counts, total: getTotal(counts), future: key > todayKey };
  });

  const active = values.filter(value => value.total > 0 && !value.future).map(value => value.total).sort((a, b) => a - b);
  const thresholds = [quantileOf(active, 0.25), quantileOf(active, 0.5), quantileOf(active, 0.75)];

  const levelOf = (total: number): THeatLevel => {
    if (total <= 0) {
      return 0;
    }

    return (1 + thresholds.filter(threshold => total > threshold).length) as THeatLevel;
  };

  const weeks = Array.from({ length: weekCount }, (_, column) => values
    .slice(column * 7, column * 7 + 7)
    .map(value => ({ ...value, level: value.future ? 0 : levelOf(value.total) })));

  const months: Array<THeatmapMonth> = [];

  weeks.forEach((week, column) => {
    const first = week[0];
    const previous = weeks[column - 1]?.[0];

    if (!first || (previous && previous.date.getMonth() === first.date.getMonth())) {
      return;
    }

    const last = months.at(-1);

    // Too close to the previous label: a cut-off first month at the edge gives way to the next one,
    // otherwise the new label is skipped, so labels never overlap whatever the gap.
    if (last && column - last.column < minGap) {
      if (last.column !== 0) {
        return;
      }

      months.pop();
    }

    months.push({ label: monthFormat.format(first.date), column });
  });

  const counts = values
    .filter(value => !value.future)
    .reduce((sum, value) => ({ opened: sum.opened + value.counts.opened, visits: sum.visits + value.counts.visits }), { opened: 0, visits: 0 });

  return {
    weeks,
    months,
    counts,
    total: active.reduce((sum, value) => sum + value, 0),
    activeDays: active.length,
  };
}
