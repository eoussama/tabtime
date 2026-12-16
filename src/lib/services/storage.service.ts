import type { TNullable } from "@eoussama/core";
import type { TDayKey, TDays, TFocus, TSite, TTimeline } from "../types/activity.type.ts";
import type { TClosedRecord, TOrphan, TTabRecords } from "../types/tab.type.ts";

import { isObject } from "@eoussama/core";
import { browser } from "wxt/browser";

import { STORAGE_KEYS } from "../constants/tracking.constant.ts";
import { parseFocus, parseTimeline } from "../helpers/focus.helper.ts";



/**
 * @description
 * Storage writes collected by a task, applied in one call
 */
export type TWrites = Record<string, unknown>;

/**
 * @description
 * Tracking state kept in local storage
 */
export type TTrackerState = {
  tabs: TTabRecords;
  orphans: Array<TOrphan>;
};

/**
 * @description
 * Everything in local storage, split by kind
 */
export type TStoredData = TTrackerState & {
  activity: TDays;
  sites: Array<TSite>;

  /**
   * @description
   * The timelines kept, keyed by day
   */
  timelines: Record<TDayKey, TTimeline>;
};

/**
 * @description
 * What recording a stretch of time needs: the overall activity, the site, and the timelines of the days it covers
 */
export type TStretchData = {
  activity: TDays;
  site: TNullable<TSite>;
  timelines: Record<TDayKey, TTimeline>;
};

/**
 * @description
 * Storage key of a day's timeline
 *
 * @param day - The day
 * @returns The storage key
 */
export function timelineKey(day: TDayKey): string {
  return `${STORAGE_KEYS.timelinePrefix}${day}`;
}

/**
 * @description
 * Storage key of a site
 *
 * @param host - The site host
 * @returns The storage key
 */
export function siteKey(host: string): string {
  return `${STORAGE_KEYS.sitePrefix}${host}`;
}

/**
 * @description
 * Read a stored object, falling back when it is missing or malformed.
 * A list is expected where the fallback is a list, and a plain object everywhere else.
 *
 * @param data - The raw storage data
 * @param key - The key to read
 * @param fallback - The value used when the key is missing or has the wrong shape
 * @returns The stored value, or the fallback
 */
function readObject<T>(data: Record<string, unknown>, key: string, fallback: T): T {
  const value = data[key];
  const valid = Array.isArray(fallback) ? Array.isArray(value) : isObject(value);

  return valid ? (value as T) : fallback;
}

/**
 * @description
 * Read the tab records and orphans
 *
 * @returns The tracker state
 */
export async function readTrackerState(): Promise<TTrackerState> {
  const data = await browser.storage.local.get([STORAGE_KEYS.tabs, STORAGE_KEYS.orphans]);

  return {
    tabs: readObject<TTabRecords>(data, STORAGE_KEYS.tabs, {}),
    orphans: readObject<Array<TOrphan>>(data, STORAGE_KEYS.orphans, []),
  };
}

/**
 * @description
 * Read the tab records only
 *
 * @returns The tab records
 */
export async function readTabs(): Promise<TTabRecords> {
  const data = await browser.storage.local.get(STORAGE_KEYS.tabs);

  return readObject<TTabRecords>(data, STORAGE_KEYS.tabs, {});
}

/**
 * @description
 * Read the global activity and a site, in one storage call
 *
 * @param host - The site host
 * @returns The global activity and the site, if stored
 */
export async function readActivity(host: string): Promise<{ activity: TDays; site: TNullable<TSite> }> {
  const key = siteKey(host);
  const data = await browser.storage.local.get([STORAGE_KEYS.activity, key]);

  return {
    activity: readObject<TDays>(data, STORAGE_KEYS.activity, {}),
    site: readObject<TNullable<TSite>>(data, key, null),
  };
}

/**
 * @description
 * Read the records of recently closed tabs
 *
 * @returns The records, newest first
 */
export async function readClosed(): Promise<Array<TClosedRecord>> {
  const data = await browser.storage.local.get(STORAGE_KEYS.closed);

  return readObject<Array<TClosedRecord>>(data, STORAGE_KEYS.closed, []);
}

/**
 * @description
 * Read a single site
 *
 * @param host - The site host
 * @returns The site, or null when it is not stored
 */
export async function readSite(host: string): Promise<TNullable<TSite>> {
  const key = siteKey(host);
  const data = await browser.storage.local.get(key);

  return readObject<TNullable<TSite>>(data, key, null);
}

/**
 * @description
 * Read everything in local storage
 *
 * @returns The stored data, split by kind
 */
export async function readAll(): Promise<TStoredData> {
  const data = await browser.storage.local.get(null);

  const sites = Object.entries(data)
    .filter(([key, value]) => key.startsWith(STORAGE_KEYS.sitePrefix) && isObject(value))
    .map(([, value]) => value as TSite);

  const timelines = Object.fromEntries(Object.entries(data)
    .filter(([key]) => key.startsWith(STORAGE_KEYS.timelinePrefix))
    .map(([key, value]) => [key.slice(STORAGE_KEYS.timelinePrefix.length), parseTimeline(value)]));

  return {
    tabs: readObject<TTabRecords>(data, STORAGE_KEYS.tabs, {}),
    orphans: readObject<Array<TOrphan>>(data, STORAGE_KEYS.orphans, []),
    activity: readObject<TDays>(data, STORAGE_KEYS.activity, {}),
    sites,
    timelines,
  };
}

/**
 * @description
 * Write values to local storage in one call
 *
 * @param values - The values to write, keyed by storage key
 * @returns A promise that resolves once the values are written
 */
export async function write(values: Record<string, unknown>): Promise<void> {
  if (Object.keys(values).length > 0) {
    await browser.storage.local.set(values);
  }
}

/**
 * @description
 * Remove keys from local storage
 *
 * @param keys - The keys to remove
 * @returns A promise that resolves once the keys are removed
 */
export async function remove(keys: Array<string>): Promise<void> {
  if (keys.length > 0) {
    await browser.storage.local.remove(keys);
  }
}

/**
 * @description
 * Get when the current browser session started, recording it on the first call of the session.
 * Session storage is cleared when the browser quits, which is how a new session is detected.
 * Browsers without session storage count every background start as a new session.
 *
 * @param now - The current time in milliseconds since the epoch
 * @returns When the session started, and whether it just started
 */
export async function readSession(now: number): Promise<{ startedAt: number; isNew: boolean }> {
  const area = (browser.storage as Partial<typeof browser.storage>).session;

  if (!area) {
    return { startedAt: now, isNew: true };
  }

  const data = await area.get(STORAGE_KEYS.sessionStartedAt);
  const startedAt = data[STORAGE_KEYS.sessionStartedAt];

  if (typeof startedAt === "number") {
    return { startedAt, isNew: false };
  }

  await area.set({ [STORAGE_KEYS.sessionStartedAt]: now });

  return { startedAt: now, isNew: true };
}

/**
 * @description
 * Read what recording a stretch of time on a site needs
 *
 * @param host - The site
 * @param days - The days the stretch covers
 * @returns The activity, the site, and the timelines of those days
 */
export async function readStretchData(host: string, days: ReadonlyArray<TDayKey>): Promise<TStretchData> {
  const key = siteKey(host);
  const data = await browser.storage.local.get([STORAGE_KEYS.activity, key, ...days.map(timelineKey)]);

  return {
    activity: readObject<TDays>(data, STORAGE_KEYS.activity, {}),
    site: readObject<TNullable<TSite>>(data, key, null),
    timelines: Object.fromEntries(days.map(day => [day, parseTimeline(data[timelineKey(day)])])),
  };
}

/**
 * @description
 * Read the timeline of a day
 *
 * @param day - The day
 * @returns The day's stretches, in order
 */
export async function readTimeline(day: TDayKey): Promise<TTimeline> {
  const key = timelineKey(day);
  const data = await browser.storage.local.get(key);

  return parseTimeline(data[key]);
}

/**
 * @description
 * Read the site in front, as last recorded
 *
 * @returns The site in front, or null when none is
 */
export async function readFocus(): Promise<TNullable<TFocus>> {
  const data = await browser.storage.local.get(STORAGE_KEYS.focus);

  return parseFocus(data[STORAGE_KEYS.focus]);
}

/**
 * @description
 * Check whether a daily task already ran today in this browser session, and mark it as run.
 * Browsers without session storage run it every time.
 *
 * @param name - The task name
 * @param day - Today
 * @returns True if the task should run now, false if it already ran today
 */
export async function claimDaily(name: string, day: TDayKey): Promise<boolean> {
  const area = (browser.storage as Partial<typeof browser.storage>).session;
  const key = `daily:${name}`;

  if (!area) {
    return true;
  }

  const data = await area.get(key);

  if (data[key] === day) {
    return false;
  }

  await area.set({ [key]: day });

  return true;
}

/**
 * @description
 * Read the overall activity, day by day
 *
 * @returns The daily counts
 */
export async function readDays(): Promise<TDays> {
  const data = await browser.storage.local.get(STORAGE_KEYS.activity);

  return readObject<TDays>(data, STORAGE_KEYS.activity, {});
}
