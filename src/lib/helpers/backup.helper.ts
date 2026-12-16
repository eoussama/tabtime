import type { TNullable, TUnsafe } from "@eoussama/core";

import type { TDayCounts, TDayKey, TDays, TSite, TTimeline } from "../types/activity.type.ts";
import type { TLimits, TSettings } from "../types/settings.type.ts";

import { isObject, tryCatchSync } from "@eoussama/core";

import { parseTimeline } from "./focus.helper.ts";
import { parseLimits, parseSettings } from "./settings.helper.ts";
import { isStorableIcon } from "./url.helper.ts";



/**
 * @description
 * Version of the backup file layout, raised when it changes in a way older versions cannot read
 */
export const BACKUP_FORMAT = 1;

/**
 * @description
 * What a backup holds: the history and the settings, without the open tabs, which only make sense on this device
 */
export type TBackupData = {
  settings: TSettings;
  limits: TLimits;
  activity: TDays;
  sites: Array<TSite>;
  timelines: Record<TDayKey, TTimeline>;
};

/**
 * @description
 * A backup file
 */
export type TBackup = {
  app: "tabtime";
  format: typeof BACKUP_FORMAT;
  version: string;
  exportedAt: string;
  data: TBackupData;
};

const DAY_KEY = /^\d{4}-\d{2}-\d{2}$/;

// Host names: letters, digits, dots, dashes and the brackets and colons of IPv6 addresses.
const HOST = /^[\w.:[\]-]{1,253}$/;

/**
 * @description
 * Check if a value is a count: a whole number, zero or more
 *
 * @param value - The value to check
 * @returns True if the value is a count, false otherwise
 */
function isCount(value: unknown): value is number {
  return Number.isSafeInteger(value) && (value as number) >= 0;
}

/**
 * @description
 * Read the counts of a day, or null when they are malformed
 *
 * @param value - The stored counts
 * @returns The counts, or null
 */
function parseCounts(value: unknown): TNullable<TDayCounts> {
  if (!isObject(value) || !isCount(value.opened) || !isCount(value.visits)) {
    return null;
  }

  const counts: TDayCounts = { opened: value.opened, visits: value.visits };

  if (isCount(value.time)) {
    counts.time = value.time;
  }

  if (isCount(value.peak)) {
    counts.peak = value.peak;
  }

  return counts;
}

/**
 * @description
 * Read daily counts, dropping malformed days
 *
 * @param value - The stored days
 * @returns The daily counts
 */
export function parseDays(value: unknown): TDays {
  if (!isObject(value)) {
    return {};
  }

  return Object.fromEntries(Object.entries(value)
    .map(([day, counts]) => [day, parseCounts(counts)] as const)
    .filter((entry): entry is [string, TDayCounts] => DAY_KEY.test(entry[0]) && entry[1] !== null));
}

/**
 * @description
 * Read a site, or null when it is malformed. Only short web icon addresses are kept.
 *
 * @param value - The stored site
 * @returns The site, or null
 */
export function parseSite(value: unknown): TNullable<TSite> {
  if (!isObject(value) || typeof value.host !== "string" || !HOST.test(value.host) || !isCount(value.opened) || !isCount(value.visits) || !isCount(value.lastSeenAt)) {
    return null;
  }

  const icon = value.favicon as TUnsafe<string>;
  const site: TSite = {
    host: value.host,
    opened: value.opened,
    visits: value.visits,
    lastSeenAt: value.lastSeenAt,
    favicon: isStorableIcon(icon) ? icon : null,
    days: parseDays(value.days),
  };

  if (isCount(value.time)) {
    site.time = value.time;
  }

  return site;
}

/**
 * @description
 * Read the data of a backup, keeping only what is valid
 *
 * @param value - The data, from a file or a message
 * @returns The data, or null when it is not backup data at all
 */
export function parseBackupData(value: unknown): TNullable<TBackupData> {
  if (!isObject(value) || !Array.isArray(value.sites)) {
    return null;
  }

  const sites = value.sites.map(parseSite).filter((site): site is TSite => site !== null);
  const timelines = isObject(value.timelines)
    ? Object.fromEntries(Object.entries(value.timelines).filter(([day]) => DAY_KEY.test(day)).map(([day, timeline]) => [day, parseTimeline(timeline)]))
    : {};

  return {
    settings: parseSettings(value.settings),
    limits: parseLimits(value.limits),
    activity: parseDays(value.activity),
    // One record per site: a repeated one would overwrite the first.
    sites: [...new Map(sites.map(site => [site.host, site])).values()],
    timelines,
  };
}

/**
 * @description
 * Read a backup file
 *
 * @param text - The file's text
 * @returns The data, or null when the file is not a TabTime backup this version can read
 */
export function parseBackup(text: string): TNullable<TBackupData> {
  // A file that is not JSON leaves no value, so it fails the object check below.
  const [, value] = tryCatchSync<Error, unknown>(() => JSON.parse(text));

  if (!isObject(value) || value.app !== "tabtime" || value.format !== BACKUP_FORMAT) {
    return null;
  }

  return parseBackupData(value.data);
}

/**
 * @description
 * Make a backup of the history and the settings
 *
 * @param data - What to back up
 * @param version - The version of TabTime making it
 * @param now - The current time in milliseconds since the epoch
 * @returns The backup
 */
export function buildBackup(data: TBackupData, version: string, now: number): TBackup {
  return { app: "tabtime", format: BACKUP_FORMAT, version, exportedAt: new Date(now).toISOString(), data };
}

/**
 * @description
 * Write each site's days as rows of a spreadsheet: date, site, opens, visits and minutes, by date then site
 *
 * @param sites - The sites
 * @returns The CSV text
 */
export function toCsv(sites: ReadonlyArray<TSite>): string {
  const rows = sites
    .flatMap(site => Object.entries(site.days).map(([day, counts]) => ({ day, host: site.host, counts })))
    .sort((a, b) => a.day.localeCompare(b.day) || a.host.localeCompare(b.host))
    // A cell starting like a formula is written as text, so a spreadsheet never runs it.
    .map(({ day, host, counts }) => [day, /^[=+\-@]/.test(host) ? `'${host}` : host, counts.opened, counts.visits, Math.round((counts.time ?? 0) / 60_000)].join(","));

  return `${["date", "site", "opened", "visits", "minutes"].join(",")}\n${rows.join("\n")}\n`;
}
