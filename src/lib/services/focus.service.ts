import type { TNullable } from "@eoussama/core";

import type { TFocus, TTimeline } from "../types/activity.type.ts";
import type { TSettings } from "../types/settings.type.ts";
import type { TWrites } from "./storage.service.ts";

import { isDefined, tryCatch } from "@eoussama/core";
import { browser } from "wxt/browser";

import { SECOND } from "../constants/time.constant.ts";
import { ALARMS, STORAGE_KEYS, TICK_MINUTES } from "../constants/tracking.constant.ts";
import { toDayKey } from "../helpers/date.helper.ts";
import { addDayTime, addSiteTime, addStretch, getStretchEnd, isWorthRecording, splitByDay } from "../helpers/focus.helper.ts";
import { getSiteHost } from "../helpers/url.helper.ts";
import { run } from "./background.service.ts";
import { pruneDaily } from "./history.service.ts";
import { getSettings, watchSettings } from "./settings.service.ts";
import { readDays, readFocus, readStretchData, siteKey, timelineKey, write } from "./storage.service.ts";



/**
 * @description
 * The site in front, without when it came to the front
 */
export type TFront = Pick<TFocus, "tabId" | "windowId" | "host">;

/**
 * @description
 * Called after every check of the site in front, with the site in front now
 */
export type TFocusListener = (focus: TNullable<TFocus>, now: number) => Promise<void>;

const listeners: Array<TFocusListener> = [];

/**
 * @description
 * Be told after every check of the site in front, to follow it with time limits or the toolbar button
 *
 * @param listener - The function to call
 */
export function onFocus(listener: TFocusListener): void {
  listeners.push(listener);
}

/**
 * @description
 * Find the website in front of the user: the active tab of the focused window, while the computer is used.
 * A tab playing sound keeps counting while the computer is not used, when the settings allow it.
 * Private windows and pages that are not websites never count.
 *
 * @param settings - The settings
 * @returns The site in front, or null when none is
 */
export async function findFront(settings: TSettings): Promise<TNullable<TFront>> {
  const [error, window] = await tryCatch(browser.windows.getLastFocused());

  if (error || !window.focused || window.incognito || !isDefined(window.id)) {
    return null;
  }

  const [tab] = await browser.tabs.query({ active: true, windowId: window.id });
  const host = getSiteHost(tab?.url);

  if (!tab || !isDefined(tab.id) || tab.incognito || !host) {
    return null;
  }

  const state = await browser.idle.queryState(Math.round(settings.idleAfter / SECOND));

  if (state !== "active" && !(settings.countAudible && tab.audible)) {
    return null;
  }

  return { tabId: tab.id, windowId: window.id, host };
}

/**
 * @description
 * Record a stretch of time on a site: in the overall activity, in the site's days and in the timeline of each day it covers
 *
 * @param host - The site
 * @param start - When the stretch started
 * @param end - When it ended
 * @param now - The current time in milliseconds since the epoch
 * @returns The storage writes
 */
async function recordStretch(host: string, start: number, end: number, now: number): Promise<TWrites> {
  if (!isWorthRecording(start, end)) {
    return {};
  }

  const pieces = splitByDay(start, end);
  const data = await readStretchData(host, pieces.map(piece => piece.day));
  const activity = { ...data.activity };
  const writes: TWrites = {};
  let site = data.site;

  for (const piece of pieces) {
    const ms = piece.end - piece.start;

    addDayTime(activity, piece.day, ms);
    site = addSiteTime(site, host, piece.day, ms, now);
    // The timeline of every piece's day was read above.
    writes[timelineKey(piece.day)] = addStretch(data.timelines[piece.day] as TTimeline, host, piece.start, piece.end);
  }

  return { ...writes, [STORAGE_KEYS.activity]: activity, [siteKey(host)]: site };
}

/**
 * @description
 * Check which site is in front. When it changed, the stretch of the previous one is recorded and a new one starts.
 * When it did not, the stretch goes on, unless the background went silent for long, in which case the time
 * in between is not counted.
 *
 * @param now - The current time in milliseconds since the epoch
 * @param idleSince - When the computer went idle, if that is why the check runs
 * @returns A promise that resolves once the time is recorded
 */
export async function updateFocus(now: number, idleSince?: number): Promise<void> {
  const settings = await getSettings();
  const [stored, front] = await Promise.all([readFocus(), findFront(settings)]);
  const same = stored !== null && front !== null && stored.tabId === front.tabId && stored.host === front.host;
  const writes: TWrites = {};
  let focus: TNullable<TFocus> = front ? { ...front, startedAt: now, seenAt: now } : null;

  if (stored && same) {
    const end = getStretchEnd(stored, now);

    if (end === now) {
      focus = { ...stored, seenAt: now };
    }
    else {
      Object.assign(writes, await recordStretch(stored.host, stored.startedAt, end, now));
    }
  }
  else if (stored) {
    Object.assign(writes, await recordStretch(stored.host, stored.startedAt, getStretchEnd(stored, now, idleSince), now));
  }

  await write({ ...writes, [STORAGE_KEYS.focus]: focus });

  for (const listener of listeners) {
    await listener(focus, now);
  }
}

/**
 * @description
 * Note the most tabs open at once today
 *
 * @param now - The current time in milliseconds since the epoch
 * @returns A promise that resolves once the count is saved, when it is a new high
 */
export async function notePeak(now: number): Promise<void> {
  const tabs = await browser.tabs.query({});
  const count = tabs.filter(tab => !tab.incognito).length;
  const day = toDayKey(now);
  const activity = await readDays();
  const counts = activity[day] ?? { opened: 0, visits: 0 };

  if (count > (counts.peak ?? 0)) {
    await write({ [STORAGE_KEYS.activity]: { ...activity, [day]: { ...counts, peak: count } } });
  }
}

/**
 * @description
 * The regular check, every minute: the site in front, the open tab count, and old history once a day
 *
 * @returns A promise that resolves once everything is checked
 */
async function tick(): Promise<void> {
  const now = Date.now();

  await updateFocus(now);
  await notePeak(now);
  await pruneDaily(now);
}

/**
 * @description
 * Tell the browser how long without use counts as idle
 *
 * @param settings - The settings
 */
function applyIdle(settings: TSettings): void {
  browser.idle.setDetectionInterval(Math.round(settings.idleAfter / SECOND));
}

/**
 * @description
 * Start counting time spent with each site in front. Listeners are registered synchronously.
 */
export function startFocus(): void {
  // Stryker disable next-line StringLiteral: the label only names the task in the log
  const check = (): void => run("focus", async () => updateFocus(Date.now()));

  browser.tabs.onActivated.addListener(check);
  browser.windows.onFocusChanged.addListener(check);

  browser.tabs.onUpdated.addListener((_tabId, info, tab) => {
    if (tab.active && (isDefined(info.url) || isDefined(info.audible))) {
      check();
    }
  });

  browser.idle.onStateChanged.addListener((state) => {
    // Stryker disable next-line StringLiteral: the label only names the task in the log
    run("idle", async () => {
      const now = Date.now();
      const { idleAfter } = await getSettings();

      await updateFocus(now, state === "idle" ? now - idleAfter : undefined);
    });
  });

  browser.alarms.onAlarm.addListener((alarm) => {
    if (alarm.name === ALARMS.tick) {
      // Stryker disable next-line StringLiteral: the label only names the task in the log
      run("tick", tick);
    }
  });

  watchSettings(applyIdle);

  // Stryker disable next-line StringLiteral: the label only names the task in the log
  run("start focus", async () => {
    applyIdle(await getSettings());

    // An existing schedule is kept, so a background that wakes often still gets its regular check.
    if (!(await browser.alarms.get(ALARMS.tick))) {
      await browser.alarms.create(ALARMS.tick, { periodInMinutes: TICK_MINUTES });
    }

    await updateFocus(Date.now());
  });
}
