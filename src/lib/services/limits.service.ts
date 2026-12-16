import type { TNullable } from "@eoussama/core";

import type { TMessages } from "../i18n/messages/en.ts";
import type { TFocus } from "../types/activity.type.ts";

import { isDefined, isObject, tryCatch } from "@eoussama/core";
import { browser } from "wxt/browser";

import { ALARMS, STORAGE_KEYS } from "../constants/tracking.constant.ts";
import { toDayKey } from "../helpers/date.helper.ts";
import { formatDuration } from "../helpers/duration.helper.ts";
import { getTimeToday } from "../helpers/focus.helper.ts";
import { getTitle } from "../helpers/url.helper.ts";
import { CATALOGS } from "../i18n/catalogs.ts";
import { formatUnit } from "../i18n/format.ts";
import { resolveLocale } from "../i18n/locales.ts";
import { getSession, run } from "./background.service.ts";
import { onFocus, updateFocus } from "./focus.service.ts";
import { getSettings, readLimits } from "./settings.service.ts";
import { watchStorage } from "./snapshot.service.ts";
import { readFocus, readSite, write } from "./storage.service.ts";



/**
 * @description
 * The limits already reached, keyed by site: the day, and the limit reached that day
 */
type TReached = Record<string, { day: string; limit: number }>;

/**
 * @description
 * Get the messages in the language the settings ask for
 *
 * @returns The messages
 */
async function messages(): Promise<TMessages> {
  const settings = await getSettings();

  return CATALOGS[resolveLocale(settings.language, [browser.i18n.getUILanguage()])];
}

/**
 * @description
 * Write a duration in a language
 *
 * @param ms - The duration in milliseconds
 * @param t - The language's messages
 * @returns The duration
 */
function duration(ms: number, t: TMessages): string {
  return formatDuration(ms, (value, unit) => formatUnit(value, unit, t.units, t.unitSeparator));
}

/**
 * @description
 * Show a notification, unless the settings turned them off
 *
 * @param id - The notification id, which tells what a click on it does
 * @param title - The title
 * @param message - The text
 * @returns A promise that resolves once the notification shows
 */
async function notify(id: string, title: string, message: string): Promise<void> {
  if (!(await getSettings()).notifications) {
    return;
  }

  await browser.notifications.create(id, { type: "basic", iconUrl: browser.runtime.getURL("/icon/128.png"), title, message });
}

/**
 * @description
 * Read the limits already reached
 *
 * @returns The limits reached, keyed by site
 */
async function readReached(): Promise<TReached> {
  const data = await browser.storage.local.get(STORAGE_KEYS.limitsReached);
  const value = data[STORAGE_KEYS.limitsReached];

  return isObject(value) ? (value as TReached) : {};
}

/**
 * @description
 * Follow the site in front against its daily limit: warn once a day when it is reached,
 * and otherwise wake up when it will be. A limit changed later in the day warns again once reached.
 *
 * @param focus - The site in front
 * @param now - The current time in milliseconds since the epoch
 * @returns A promise that resolves once the limit is followed
 */
export async function checkLimit(focus: TNullable<TFocus>, now: number): Promise<void> {
  await browser.alarms.clear(ALARMS.limit);

  if (!focus) {
    return;
  }

  const limit = (await readLimits())[focus.host];

  if (limit === undefined) {
    return;
  }

  const spent = getTimeToday(focus.host, await readSite(focus.host), focus, now);

  if (spent < limit) {
    await browser.alarms.create(ALARMS.limit, { when: now + limit - spent });

    return;
  }

  const reached = await readReached();
  const day = toDayKey(now);
  const previous = reached[focus.host];

  if (previous?.day === day && previous.limit === limit) {
    return;
  }

  await write({ [STORAGE_KEYS.limitsReached]: { ...reached, [focus.host]: { day, limit } } });

  const t = await messages();

  await notify(`${ALARMS.limit}:${focus.host}`, t.limitReachedTitle(focus.host), t.limitReachedMessage(duration(spent, t), duration(limit, t)));
}

/**
 * @description
 * Remind the user of a tab they asked about. Tabs closed in the meantime are skipped.
 *
 * @param tabId - The tab id
 * @returns A promise that resolves once the reminder shows
 */
export async function remind(tabId: number): Promise<void> {
  // A tab that is gone leaves no tab to remind of.
  const [, tab] = await tryCatch(browser.tabs.get(tabId));

  if (!tab) {
    return;
  }

  const t = await messages();

  await notify(`${ALARMS.reminderPrefix}${tabId}`, getTitle(tab.title ?? "", tab.url ?? "", t.newTab), t.reminderMessage);
}

/**
 * @description
 * Act on a click on a notification: a reminder switches to its tab
 *
 * @param id - The notification id
 * @returns A promise that resolves once the click is handled
 */
export async function onNotificationClick(id: string): Promise<void> {
  await browser.notifications.clear(id);

  if (!id.startsWith(ALARMS.reminderPrefix)) {
    return;
  }

  const [, tab] = await tryCatch(browser.tabs.get(Number(id.slice(ALARMS.reminderPrefix.length))));

  if (tab && isDefined(tab.id)) {
    await browser.tabs.update(tab.id, { active: true });
    await browser.windows.update(tab.windowId, { focused: true });
  }
}

/**
 * @description
 * Drop reminders set before the browser restarted: their tabs have new ids now
 *
 * @returns A promise that resolves once old reminders are gone
 */
async function dropOldReminders(): Promise<void> {
  if (!(await getSession(Date.now())).isNew) {
    return;
  }

  const alarms = await browser.alarms.getAll();

  await Promise.all(alarms.filter(alarm => alarm.name.startsWith(ALARMS.reminderPrefix)).map(async alarm => browser.alarms.clear(alarm.name)));
}

/**
 * @description
 * Start following daily time limits and reminders. Listeners are registered synchronously.
 */
export function startLimits(): void {
  onFocus(checkLimit);

  browser.alarms.onAlarm.addListener((alarm) => {
    if (alarm.name === ALARMS.limit) {
      // Recording the time so far brings the check back here with the limit reached.
      // Stryker disable next-line StringLiteral: the label only names the task in the log
      run("limit", async () => updateFocus(Date.now()));
    }
    else if (alarm.name.startsWith(ALARMS.reminderPrefix)) {
      // Stryker disable next-line StringLiteral: the label only names the task in the log
      run("reminder", async () => remind(Number(alarm.name.slice(ALARMS.reminderPrefix.length))));
    }
  });

  browser.notifications.onClicked.addListener((id) => {
    // Stryker disable next-line StringLiteral: the label only names the task in the log
    run("notification", async () => onNotificationClick(id));
  });

  watchStorage((keys) => {
    if (keys.includes(STORAGE_KEYS.limits)) {
      // Stryker disable next-line StringLiteral: the label only names the task in the log
      run("limits changed", async () => checkLimit(await readFocus(), Date.now()));
    }
  });

  // Stryker disable next-line StringLiteral: the label only names the task in the log
  run("old reminders", dropOldReminders);
}
