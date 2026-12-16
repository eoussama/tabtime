import type { TDayCounts, TDayKey, TDays } from "../types/activity.type.ts";

import { getDateFormat } from "../i18n/format.ts";
import { getTotal } from "./activity.helper.ts";
import { addDays, toDayKey } from "./date.helper.ts";
import { startOfWeek } from "./insights.helper.ts";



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
 * What a heatmap shows
 */
export type THeatmapOptions = {
  /**
   * @description
   * A day of the last week shown
   */
  end: Date;

  today: Date;

  /**
   * @description
   * Number of weeks shown, one column each
   */
  weekCount: number;

  /**
   * @description
   * The language of the month labels
   */
  locale: string;

  /**
   * @description
   * The day weeks start on, 0 being Sunday
   */
  weekStart: number;

  /**
   * @description
   * How many week columns a month label needs, so labels never overlap
   */
  labelColumns: (label: string) => number;
};

/**
 * @description
 * Build a calendar heatmap, one column per week, ending with the week of a given day.
 * Levels follow the quartiles of the active days, so one busy day does not wash out the rest.
 *
 * @param days - The daily counts
 * @param options - What the heatmap shows
 * @returns The heatmap
 */
export function buildHeatmap(days: TDays, options: THeatmapOptions): THeatmap {
  const { end, today, weekCount, locale, weekStart, labelColumns } = options;
  const todayKey = toDayKey(today);
  const start = addDays(startOfWeek(end, weekStart), -(weekCount - 1) * 7);
  const monthFormat = getDateFormat(locale, { month: "short" });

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

    // When the next label would overlap this one, a cut-off first month at the edge gives way;
    // otherwise the next label is skipped.
    if (last && column - last.column < labelColumns(last.label)) {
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
