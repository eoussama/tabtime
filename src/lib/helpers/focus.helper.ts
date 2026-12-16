import type { TNullable, TUnsafe } from "@eoussama/core";

import type { TDayKey, TDays, TFocus, TSite, TStretch, TTimeline } from "../types/activity.type.ts";
import type { TActivityData } from "../types/view.type.ts";

import { isObject } from "@eoussama/core";

import { MAX_SILENCE, MIN_STRETCH, STRETCH_MERGE_GAP } from "../constants/tracking.constant.ts";
import { addDays, fromDayKey, toDayKey } from "./date.helper.ts";



/**
 * @description
 * The part of a stretch that falls on one day
 */
export type TDayPiece = {
  day: TDayKey;
  start: number;
  end: number;
};

/**
 * @description
 * Split a stretch at each local midnight it crosses, so each day gets its own share
 *
 * @param start - When the stretch started, in milliseconds since the epoch
 * @param end - When it ended
 * @returns The pieces, one per day, in order
 */
export function splitByDay(start: number, end: number): Array<TDayPiece> {
  const pieces: Array<TDayPiece> = [];
  let from = start;

  while (from < end) {
    const midnight = addDays(new Date(from), 1).getTime();
    const to = Math.min(end, midnight);

    pieces.push({ day: toDayKey(from), start: from, end: to });
    from = to;
  }

  return pieces;
}

/**
 * @description
 * Add a stretch to a day's timeline, merging it with the last one when it continues the same site
 *
 * @param timeline - The day's stretches
 * @param host - The site
 * @param start - When the stretch started
 * @param end - When it ended
 * @returns The updated timeline
 */
export function addStretch(timeline: TTimeline, host: string, start: number, end: number): TTimeline {
  const last = timeline.at(-1);

  if (last && last[0] === host && start - last[2] <= STRETCH_MERGE_GAP) {
    return [...timeline.slice(0, -1), [host, last[1], Math.max(last[2], end)]];
  }

  return [...timeline, [host, start, end]];
}

/**
 * @description
 * Add time spent to a day's counts. The counts are replaced rather than changed, as they may be shared.
 *
 * @param days - The daily counts, updated in place
 * @param day - The day
 * @param ms - The time to add, in milliseconds
 */
export function addDayTime(days: TDays, day: TDayKey, ms: number): void {
  const counts = days[day] ?? { opened: 0, visits: 0 };

  days[day] = { ...counts, time: (counts.time ?? 0) + ms };
}

/**
 * @description
 * Add time spent on a site, creating its record when the site was never opened before
 *
 * @param site - The site record, if any
 * @param host - The site
 * @param day - The day
 * @param ms - The time to add, in milliseconds
 * @param now - The current time in milliseconds since the epoch
 * @returns The updated site record
 */
export function addSiteTime(site: TUnsafe<TSite>, host: string, day: TDayKey, ms: number, now: number): TSite {
  const next: TSite = site
    ? { ...site, days: { ...site.days } }
    : { host, opened: 0, visits: 0, lastSeenAt: now, favicon: null, days: {} };

  next.time = (next.time ?? 0) + ms;
  next.lastSeenAt = now;
  addDayTime(next.days, day, ms);

  return next;
}

/**
 * @description
 * Get when the stretch of the site in front ends. When the background went silent for long,
 * the computer slept or the browser quit, so the stretch ends when the site was last seen.
 * When the computer went idle, it ends when the user stopped using it.
 *
 * @param focus - The site in front
 * @param now - The current time in milliseconds since the epoch
 * @param idleSince - When the computer went idle, if that is why the stretch ends
 * @returns When the stretch ends
 */
export function getStretchEnd(focus: TFocus, now: number, idleSince?: number): number {
  const end = now - focus.seenAt > MAX_SILENCE ? focus.seenAt : now;

  return Math.max(focus.startedAt, Math.min(end, idleSince ?? end));
}

/**
 * @description
 * Check if a stretch is long enough to record
 *
 * @param start - When the stretch started
 * @param end - When it ended
 * @returns True if the stretch counts, false otherwise
 */
export function isWorthRecording(start: number, end: number): boolean {
  return end - start >= MIN_STRETCH;
}

/**
 * @description
 * Read a stored stretch of the site in front, or null when there is none or it is malformed
 *
 * @param value - The stored value
 * @returns The site in front, or null
 */
export function parseFocus(value: unknown): TNullable<TFocus> {
  if (!isObject(value)) {
    return null;
  }

  const { tabId, windowId, host, startedAt, seenAt } = value;

  return typeof tabId === "number" && typeof windowId === "number" && typeof host === "string" && typeof startedAt === "number" && typeof seenAt === "number"
    ? { tabId, windowId, host, startedAt, seenAt }
    : null;
}

/**
 * @description
 * Read a stored timeline, dropping malformed stretches
 *
 * @param value - The stored value
 * @returns The timeline
 */
export function parseTimeline(value: unknown): TTimeline {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.filter((stretch): stretch is TStretch => Array.isArray(stretch)
    && stretch.length === 3
    && typeof stretch[0] === "string"
    && typeof stretch[1] === "number"
    && typeof stretch[2] === "number"
    && stretch[1] <= stretch[2]);
}

/**
 * @description
 * Get the time spent on a site today, including the stretch still running when it is in front
 *
 * @param host - The site
 * @param site - The site record, if any
 * @param focus - The site in front, if any
 * @param now - The current time in milliseconds since the epoch
 * @returns The time spent today, in milliseconds
 */
export function getTimeToday(host: string, site: TUnsafe<TSite>, focus: TNullable<TFocus>, now: number): number {
  const day = toDayKey(now);
  const stored = site?.days[day]?.time ?? 0;
  const running = focus?.host === host ? Math.max(0, now - Math.max(focus.startedAt, fromDayKey(day).getTime())) : 0;

  return stored + running;
}

/**
 * @description
 * Add the stretch still running to the activity, as the background will once it ends,
 * so the popup shows time on sites as it goes rather than when the site leaves the front
 *
 * @param data - The stored activity
 * @param focus - The site in front, if any
 * @param now - The current time in milliseconds since the epoch
 * @returns The activity with the running stretch, or the stored one when nothing is running
 */
export function withRunning(data: TActivityData, focus: TNullable<TFocus>, now: number): TActivityData {
  const end = focus ? getStretchEnd(focus, now) : 0;

  if (!focus || !isWorthRecording(focus.startedAt, end)) {
    return data;
  }

  const activity = { ...data.activity };
  const timelines = { ...data.timelines };
  const index = data.sites.findIndex(site => site.host === focus.host);
  let site: TUnsafe<TSite> = data.sites[index];

  for (const piece of splitByDay(focus.startedAt, end)) {
    addDayTime(activity, piece.day, piece.end - piece.start);
    site = addSiteTime(site, focus.host, piece.day, piece.end - piece.start, now);
    timelines[piece.day] = addStretch(timelines[piece.day] ?? [], focus.host, piece.start, piece.end);
  }

  const sites = index === -1 ? [...data.sites, site as TSite] : data.sites.map((entry, position) => (position === index ? site as TSite : entry));

  return { activity, sites, timelines };
}
