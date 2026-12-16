import type { TBackupData } from "../helpers/backup.helper.ts";
import type { TWrites } from "./storage.service.ts";

import { HISTORY_DAYS, STORAGE_KEYS } from "../constants/tracking.constant.ts";
import { pruneDays, pruneSite } from "../helpers/activity.helper.ts";
import { getOldestDayKey, toDayKey } from "../helpers/date.helper.ts";
import { getSettings } from "./settings.service.ts";
import { claimDaily, readAll, remove, siteKey, timelineKey, write } from "./storage.service.ts";



/**
 * @description
 * Drop activity older than a year and timelines older than the settings keep, writing only what changed
 *
 * @param now - The current time in milliseconds since the epoch
 * @returns A promise that resolves once old history is dropped
 */
export async function pruneHistory(now: number): Promise<void> {
  const [data, settings] = await Promise.all([readAll(), getSettings()]);
  const oldest = getOldestDayKey(now, HISTORY_DAYS);
  const oldestTimeline = getOldestDayKey(now, settings.timelineDays);
  const activity = pruneDays(data.activity, oldest);
  const writes: TWrites = {};
  const removals = Object.keys(data.timelines).filter(day => day < oldestTimeline).map(timelineKey);

  if (Object.keys(activity).length !== Object.keys(data.activity).length) {
    writes[STORAGE_KEYS.activity] = activity;
  }

  for (const site of data.sites) {
    const pruned = pruneSite(site, oldest);

    if (!pruned) {
      removals.push(siteKey(site.host));
    }
    else if (Object.keys(pruned.days).length !== Object.keys(site.days).length) {
      writes[siteKey(site.host)] = pruned;
    }
  }

  await Promise.all([write(writes), remove(removals)]);
}

/**
 * @description
 * Drop old history once a day: the background can run for weeks without the browser restarting
 *
 * @param now - The current time in milliseconds since the epoch
 * @returns A promise that resolves once old history is dropped, or right away when it already was today
 */
export async function pruneDaily(now: number): Promise<void> {
  if (await claimDaily("prune", toDayKey(now))) {
    await pruneHistory(now);
  }
}

/**
 * @description
 * Delete the activity history, the timelines and the records of closed tabs.
 * Open tab records are kept, since they describe tabs that are still open.
 *
 * @returns A promise that resolves once the history is deleted
 */
export async function clearActivity(): Promise<void> {
  const data = await readAll();

  await remove([
    STORAGE_KEYS.activity,
    STORAGE_KEYS.closed,
    STORAGE_KEYS.limitsReached,
    // The stretch running now would write the time before the clear back when it ends.
    STORAGE_KEYS.focus,
    ...data.sites.map(site => siteKey(site.host)),
    ...Object.keys(data.timelines).map(timelineKey),
  ]);
}

/**
 * @description
 * Replace the history and the settings with a backup's. Open tab records are kept.
 *
 * @param data - The backup data, already checked
 * @returns A promise that resolves once the backup is in place
 */
export async function importData(data: TBackupData): Promise<void> {
  await clearActivity();
  await write({
    [STORAGE_KEYS.settings]: data.settings,
    [STORAGE_KEYS.limits]: data.limits,
    [STORAGE_KEYS.activity]: data.activity,
    ...Object.fromEntries(data.sites.map(site => [siteKey(site.host), site])),
    ...Object.fromEntries(Object.entries(data.timelines).map(([day, timeline]) => [timelineKey(day), timeline])),
  });
}
