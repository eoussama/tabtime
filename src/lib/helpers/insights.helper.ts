import type { TNullable } from "@eoussama/core";

import type { TDayCounts, TDayKey, TDays, TSite, TTimeline } from "../types/activity.type.ts";

import { HOUR } from "../constants/time.constant.ts";
import { addDays, fromDayKey, toDayKey } from "./date.helper.ts";



/**
 * @description
 * What happened over a stretch of days
 */
export type TTotals = {
  time: number;
  opened: number;
  visits: number;
  activeDays: number;
};

/**
 * @description
 * This week so far next to the same days of the week before
 */
export type TWeekRecap = {
  current: TTotals;
  previous: TTotals;

  /**
   * @description
   * The site with the most time this week, or the most visits when no time was counted
   */
  topSite: TNullable<{ host: string; time: number; visits: number }>;

  /**
   * @description
   * The day with the most time this week, or the most opens and visits when no time was counted
   */
  busiestDay: TNullable<{ day: TDayKey; counts: TDayCounts }>;
};

/**
 * @description
 * A site's share of a day
 */
export type TDaySite = {
  host: string;
  favicon: TNullable<string>;
  time: number;
  opened: number;
  visits: number;
};

/**
 * @description
 * A day in detail
 */
export type TDaySummary = {
  counts: TDayCounts;
  sites: Array<TDaySite>;
};

/**
 * @description
 * A block of the day's timeline strip, as a share of the strip
 */
export type TStripBlock = {
  host: string;
  start: number;
  end: number;

  /**
   * @description
   * Where the block starts, from 0 to 100
   */
  left: number;

  /**
   * @description
   * How wide the block is, from 0 to 100
   */
  width: number;
};

/**
 * @description
 * A day's timeline strip: the hours it spans, and its blocks
 */
export type TStrip = {
  from: number;
  to: number;
  hours: Array<number>;
  blocks: Array<TStripBlock>;
};

/**
 * @description
 * Get the first day of the week a date falls in
 *
 * @param date - The date
 * @param weekStart - The day weeks start on, 0 being Sunday
 * @returns The first day of its week, at local midnight
 */
export function startOfWeek(date: Date, weekStart: number): Date {
  return addDays(date, -((date.getDay() - weekStart + 7) % 7));
}

/**
 * @description
 * Add up the counts of a run of days
 *
 * @param days - The daily counts
 * @param from - The first day
 * @param count - How many days
 * @returns The totals
 */
export function sumDays(days: TDays, from: Date, count: number): TTotals {
  const totals: TTotals = { time: 0, opened: 0, visits: 0, activeDays: 0 };

  for (let offset = 0; offset < count; offset++) {
    const day = days[toDayKey(addDays(from, offset))];

    if (day) {
      totals.time += day.time ?? 0;
      totals.opened += day.opened;
      totals.visits += day.visits;
      totals.activeDays += day.opened + day.visits + (day.time ?? 0) > 0 ? 1 : 0;
    }
  }

  return totals;
}

/**
 * @description
 * Sum up this week so far next to the same days of the week before
 *
 * @param days - The overall daily counts
 * @param sites - The sites, with their own daily counts
 * @param today - Today
 * @param weekStart - The day weeks start on, 0 being Sunday
 * @returns The recap
 */
export function summarizeWeek(days: TDays, sites: ReadonlyArray<TSite>, today: Date, weekStart: number): TWeekRecap {
  const start = startOfWeek(today, weekStart);
  const elapsed = Math.round((today.getTime() - start.getTime()) / (24 * HOUR)) + 1;
  const keys = Array.from({ length: elapsed }, (_, offset) => toDayKey(addDays(start, offset)));

  const scoreOf = (counts: TDayCounts): [number, number] => [counts.time ?? 0, counts.opened + counts.visits];
  const better = (a: [number, number], b: [number, number]): boolean => a[0] > b[0] || (a[0] === b[0] && a[1] > b[1]);

  let topSite: TWeekRecap["topSite"] = null;
  let topScore: [number, number] = [0, 0];

  for (const site of sites) {
    const week = keys.reduce((sum, key) => {
      const counts = site.days[key];

      return counts ? { time: sum.time + (counts.time ?? 0), visits: sum.visits + counts.visits, opened: sum.opened + counts.opened } : sum;
    }, { time: 0, visits: 0, opened: 0 });
    const score: [number, number] = [week.time, week.visits + week.opened];

    if (better(score, topScore)) {
      topScore = score;
      topSite = { host: site.host, time: week.time, visits: week.visits };
    }
  }

  let busiestDay: TWeekRecap["busiestDay"] = null;

  for (const key of keys) {
    const counts = days[key];

    if (counts && better(scoreOf(counts), busiestDay ? scoreOf(busiestDay.counts) : [0, 0])) {
      busiestDay = { day: key, counts };
    }
  }

  return {
    current: sumDays(days, start, elapsed),
    // The same days of last week, so a week in progress is not measured against a full one.
    previous: sumDays(days, addDays(start, -7), elapsed),
    topSite,
    busiestDay,
  };
}

/**
 * @description
 * Get the change from one number to another, in percent, or null when there is nothing to compare with
 *
 * @param previous - The earlier number
 * @param current - The later number
 * @returns The change in percent, rounded
 */
export function changeOf(previous: number, current: number): TNullable<number> {
  return previous === 0 ? null : Math.round(((current - previous) / previous) * 100);
}

/**
 * @description
 * Detail a day: its counts, and each site's share, the most time first
 *
 * @param day - The day
 * @param days - The overall daily counts
 * @param sites - The sites
 * @returns The day in detail
 */
export function summarizeDay(day: TDayKey, days: TDays, sites: ReadonlyArray<TSite>): TDaySummary {
  const list = sites
    .map((site): TNullable<TDaySite> => {
      const counts = site.days[day];

      return counts ? { host: site.host, favicon: site.favicon, time: counts.time ?? 0, opened: counts.opened, visits: counts.visits } : null;
    })
    .filter((site): site is TDaySite => site !== null && site.time + site.opened + site.visits > 0)
    .sort((a, b) => b.time - a.time || b.visits + b.opened - (a.visits + a.opened) || a.host.localeCompare(b.host));

  return { counts: days[day] ?? { opened: 0, visits: 0 }, sites: list };
}

/**
 * @description
 * Lay out a day's timeline as a strip, from the hour it starts to the hour it ends
 *
 * @param timeline - The day's stretches
 * @param day - The day
 * @returns The strip, or null when the day has no stretches
 */
export function layoutStrip(timeline: TTimeline, day: TDayKey): TNullable<TStrip> {
  if (timeline.length === 0) {
    return null;
  }

  const midnight = fromDayKey(day).getTime();
  const first = Math.min(...timeline.map(stretch => stretch[1]));
  const last = Math.max(...timeline.map(stretch => stretch[2]));
  const fromHour = Math.floor((first - midnight) / HOUR);
  const toHour = Math.max(fromHour + 1, Math.ceil((last - midnight) / HOUR));
  const from = midnight + fromHour * HOUR;
  const to = midnight + toHour * HOUR;
  const span = to - from;

  return {
    from,
    to,
    hours: Array.from({ length: toHour - fromHour + 1 }, (_, index) => fromHour + index),
    blocks: timeline.map(([host, start, end]) => ({ host, start, end, left: ((start - from) / span) * 100, width: ((end - start) / span) * 100 })),
  };
}

/**
 * @description
 * Add up the time spent per weekday and hour, from the timelines, to show when the user browses.
 * Rows follow the week, starting on the given day; stretches are split at each hour they cross.
 *
 * @param timelines - The timelines, keyed by day
 * @param weekStart - The day weeks start on, 0 being Sunday
 * @returns Seven rows of 24 hours, the time spent in milliseconds
 */
export function buildPunchCard(timelines: Readonly<Record<TDayKey, TTimeline>>, weekStart: number): Array<Array<number>> {
  const grid = Array.from({ length: 7 }, () => Array.from<number>({ length: 24 }).fill(0));

  for (const timeline of Object.values(timelines)) {
    for (const [, start, end] of timeline) {
      let from = start;

      while (from < end) {
        const date = new Date(from);
        const nextHour = new Date(date.getFullYear(), date.getMonth(), date.getDate(), date.getHours() + 1).getTime();
        const to = Math.min(end, nextHour);
        const row = (date.getDay() - weekStart + 7) % 7;

        // Both indexes are within the grid.
        const cells = grid[row] as Array<number>;

        cells[date.getHours()] = (cells[date.getHours()] as number) + to - from;
        from = to;
      }
    }
  }

  return grid;
}

/**
 * @description
 * Get the most tabs open at once on each of the last days
 *
 * @param days - The overall daily counts
 * @param today - Today
 * @param count - How many days, ending today
 * @returns The days, oldest first, with their peak, null when it was not noted
 */
export function peakSeries(days: TDays, today: Date, count: number): Array<{ day: TDayKey; peak: TNullable<number> }> {
  return Array.from({ length: count }, (_, index) => {
    const day = toDayKey(addDays(today, index - count + 1));

    return { day, peak: days[day]?.peak ?? null };
  });
}

/**
 * @description
 * Get a site's hue, the same every time, so a site keeps its color across the timeline and the lists
 *
 * @param host - The site
 * @returns The hue, from 0 to 359
 */
export function hueOf(host: string): number {
  return [...host].reduce((hash, char) => (hash * 31 + char.charCodeAt(0)) % 360, 7);
}
