import type { Browser } from "wxt/browser";

import type { TSettings } from "../types/settings.type.ts";
import type { TTabRecords } from "../types/tab.type.ts";

import { isDefined, tryCatch } from "@eoussama/core";
import { browser } from "wxt/browser";

import { ALARMS, SLEEP_CHECK_MINUTES } from "../constants/tracking.constant.ts";
import { run } from "./background.service.ts";
import { getSettings, watchSettings } from "./settings.service.ts";
import { readTabs } from "./storage.service.ts";



/**
 * @description
 * Check if a tab has gone unvisited long enough to be put to sleep. The active tab, private tabs,
 * tabs playing sound and kept tabs never sleep, and pinned ones only when the settings allow it.
 *
 * @param tab - The browser tab
 * @param records - The tab records
 * @param settings - The settings
 * @param now - The current time in milliseconds since the epoch
 * @returns True if the tab should sleep, false otherwise
 */
export function shouldSleep(tab: Browser.tabs.Tab, records: TTabRecords, settings: TSettings, now: number): boolean {
  if (!isDefined(tab.id) || tab.active || tab.discarded || tab.incognito || tab.audible || (tab.pinned && !settings.sleepPinned)) {
    return false;
  }

  const record = records[String(tab.id)];
  const lastLooked = Math.max(record?.lastVisitedAt ?? 0, record?.openedAt ?? 0, tab.lastAccessed ?? 0);

  return record?.kept !== true && now - lastLooked >= settings.sleepAfter;
}

/**
 * @description
 * Put to sleep the tabs that went unvisited for longer than the settings allow.
 * The browser unloads them to free memory, and reloads them when they are switched to.
 *
 * @returns A promise that resolves once the tabs are asleep
 */
export async function sleepOldTabs(): Promise<void> {
  const settings = await getSettings();

  if (settings.sleepAfter === 0) {
    return;
  }

  const now = Date.now();
  const [tabs, records] = await Promise.all([browser.tabs.query({}), readTabs()]);
  const sleepy = tabs.filter(tab => shouldSleep(tab, records, settings, now));

  // A tab may close or start playing in the meantime; those are skipped.
  await Promise.all(sleepy.map(async tab => tryCatch(browser.tabs.discard(tab.id))));
}

/**
 * @description
 * Check for sleepy tabs every few minutes while sleep is on, and stop checking when it is off.
 * An existing schedule is kept, so a background that wakes often still gets to check.
 *
 * @param settings - The settings
 * @returns A promise that resolves once the checks are scheduled or stopped
 */
export async function scheduleSleep(settings: TSettings): Promise<void> {
  if (settings.sleepAfter === 0) {
    await browser.alarms.clear(ALARMS.sleep);

    return;
  }

  if (!(await browser.alarms.get(ALARMS.sleep))) {
    await browser.alarms.create(ALARMS.sleep, { periodInMinutes: SLEEP_CHECK_MINUTES });
  }
}

/**
 * @description
 * Start putting old tabs to sleep, following the settings. Listeners are registered synchronously.
 */
export function startSleep(): void {
  browser.alarms.onAlarm.addListener((alarm) => {
    if (alarm.name === ALARMS.sleep) {
      // Stryker disable next-line StringLiteral: the label only names the task in the log
      run("sleep tabs", sleepOldTabs);
    }
  });

  watchSettings((settings) => {
    // Stryker disable next-line StringLiteral: the label only names the task in the log
    run("schedule sleep", async () => scheduleSleep(settings));
  });

  // Stryker disable next-line StringLiteral: the label only names the task in the log
  run("schedule sleep", async () => scheduleSleep(await getSettings()));
}
