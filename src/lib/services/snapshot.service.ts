import type { TNullable, TUnsafe } from "@eoussama/core";
import type { Browser } from "wxt/browser";

import type { TTabRecord } from "../types/tab.type.ts";
import type { TActivityData, TSnapshot, TTabView } from "../types/view.type.ts";

import { isDefined } from "@eoussama/core";
import { browser } from "wxt/browser";

import { ALARMS } from "../constants/tracking.constant.ts";
import { estimateRecord } from "../helpers/reconcile.helper.ts";
import { getSiteHost, isShowableIcon } from "../helpers/url.helper.ts";
import { sendToBackground } from "./message.service.ts";
import { readAll, readFocus, readTabs } from "./storage.service.ts";



/**
 * @description
 * Combine a browser tab with its record into what the popup shows
 *
 * @param tab - The browser tab, with an id
 * @param record - The stored record, if any
 * @param reminderAt - When a reminder about the tab is due, if one is set
 * @param now - The current time in milliseconds since the epoch
 * @returns The tab view
 */
function toView(tab: Browser.tabs.Tab & { id: number }, record: TUnsafe<TTabRecord>, reminderAt: TNullable<number>, now: number): TTabView {
  const url = tab.url || tab.pendingUrl || "";
  const known = record ?? estimateRecord({ id: tab.id, url, index: tab.index, lastAccessed: tab.lastAccessed }, now);

  return {
    id: tab.id,
    windowId: tab.windowId,
    index: tab.index,
    title: tab.title ?? "",
    url,
    host: getSiteHost(url),
    favicon: isShowableIcon(tab.favIconUrl) ? tab.favIconUrl : null,
    pinned: tab.pinned,
    audible: tab.audible ?? false,
    discarded: tab.discarded ?? false,
    kept: known.kept === true,
    reminderAt,
    openedAt: known.openedAt,
    estimated: known.estimated,
    visits: known.visits,
    lastVisitedAt: known.lastVisitedAt ?? (tab.lastAccessed || null),
  };
}

/**
 * @description
 * Load the open tabs with their records, in parallel.
 * The popup reads storage directly instead of asking the background, which may be asleep,
 * and reads only the tab records, so opening it stays fast however much history there is.
 *
 * @returns The snapshot
 */
export async function loadSnapshot(): Promise<TSnapshot> {
  const now = Date.now();

  const [tabs, [current], records, alarms] = await Promise.all([
    browser.tabs.query({}),
    browser.tabs.query({ active: true, currentWindow: true }),
    readTabs(),
    browser.alarms.getAll(),
  ]);

  const reminders = new Map(alarms
    .filter(alarm => alarm.name.startsWith(ALARMS.reminderPrefix))
    .map(alarm => [Number(alarm.name.slice(ALARMS.reminderPrefix.length)), alarm.scheduledTime]));

  const showPrivate = current?.incognito ?? false;

  const views = tabs
    .filter((tab): tab is Browser.tabs.Tab & { id: number } => isDefined(tab.id) && tab.id >= 0 && (showPrivate || !tab.incognito))
    .map(tab => toView(tab, records[String(tab.id)], reminders.get(tab.id) ?? null, now));

  return { tabs: views, currentTabId: current?.id ?? null };
}

/**
 * @description
 * Load the activity history and the sites, for the Activity view
 *
 * @returns The activity data
 */
export async function loadActivity(): Promise<TActivityData> {
  const [{ activity, sites, timelines }, focus] = await Promise.all([readAll(), readFocus()]);

  return { activity, sites, timelines, focus };
}

/**
 * @description
 * Switch to a tab and bring its window to the front
 *
 * @param tab - The tab to switch to
 * @returns A promise that resolves once the tab is focused
 */
export async function switchToTab(tab: TTabView): Promise<void> {
  await Promise.all([
    browser.tabs.update(tab.id, { active: true }),
    browser.windows.update(tab.windowId, { focused: true }),
  ]);
}

/**
 * @description
 * Close a tab
 *
 * @param tabId - The tab id
 * @returns A promise that resolves once the tab is closed
 */
export async function closeTab(tabId: number): Promise<void> {
  await browser.tabs.remove(tabId);
}

/**
 * @description
 * Close several tabs at once
 *
 * @param tabs - The tabs to close
 * @returns A promise that resolves once they are closed
 */
export async function closeTabs(tabs: ReadonlyArray<TTabView>): Promise<void> {
  await browser.tabs.remove(tabs.map(tab => tab.id));
}

/**
 * @description
 * Ask the background to reopen tabs closed in bulk, where they were and at their age
 *
 * @param tabs - The closed tabs
 * @returns True if every tab was reopened, false otherwise
 */
export async function reopenTabs(tabs: ReadonlyArray<TTabView>): Promise<boolean> {
  return sendToBackground({
    type: "reopen-tabs",
    tabs: tabs.map(tab => ({
      url: tab.url,
      windowId: tab.windowId,
      index: tab.index,
      pinned: tab.pinned,
      record: { openedAt: tab.openedAt, estimated: tab.estimated, visits: tab.visits, lastVisitedAt: tab.lastVisitedAt },
    })),
  });
}

/**
 * @description
 * Keep a tab, or stop keeping it. TabTime never closes or puts to sleep a kept tab.
 *
 * @param tabId - The tab id
 * @param kept - True to keep the tab
 * @returns True if the change was saved, false otherwise
 */
export async function keepTab(tabId: number, kept: boolean): Promise<boolean> {
  return sendToBackground({ type: "keep", tabId, kept });
}

/**
 * @description
 * Put a tab to sleep: the browser unloads it to free memory, and reloads it when it is switched to
 *
 * @param tabId - The tab id
 * @returns A promise that resolves once the tab sleeps
 */
export async function sleepTab(tabId: number): Promise<void> {
  await browser.tabs.discard(tabId);
}

/**
 * @description
 * Call a function whenever the open tabs change in a way the tab list shows: a tab opens, closes, moves,
 * comes to the front, changes page, title, icon, sound or sleep, or a reminder about it goes off
 *
 * @param callback - The function to call
 * @returns A function that stops watching
 */
export function watchTabs(callback: () => void): () => void {
  const onUpdated = (_tabId: number, info: Browser.tabs.OnUpdatedInfo): void => {
    if (["url", "title", "favIconUrl", "audible", "discarded", "pinned"].some(key => key in info)) {
      callback();
    }
  };

  const onAlarm = (alarm: Browser.alarms.Alarm): void => {
    if (alarm.name.startsWith(ALARMS.reminderPrefix)) {
      callback();
    }
  };

  const events = [browser.tabs.onCreated, browser.tabs.onRemoved, browser.tabs.onMoved, browser.tabs.onAttached, browser.tabs.onDetached, browser.tabs.onActivated] as unknown as Array<{
    addListener: (listener: () => void) => void;
    removeListener: (listener: () => void) => void;
  }>;

  browser.tabs.onUpdated.addListener(onUpdated);
  browser.alarms.onAlarm.addListener(onAlarm);
  events.forEach(event => event.addListener(callback));

  return () => {
    browser.tabs.onUpdated.removeListener(onUpdated);
    browser.alarms.onAlarm.removeListener(onAlarm);
    events.forEach(event => event.removeListener(callback));
  };
}

/**
 * @description
 * Remind the user of a tab after a while, with a notification
 *
 * @param tabId - The tab id
 * @param delay - How long to wait, in milliseconds
 * @returns A promise that resolves once the reminder is set
 */
export async function setReminder(tabId: number, delay: number): Promise<void> {
  await browser.alarms.create(`${ALARMS.reminderPrefix}${tabId}`, { when: Date.now() + delay });
}

/**
 * @description
 * Cancel the reminder of a tab
 *
 * @param tabId - The tab id
 * @returns A promise that resolves once the reminder is cancelled
 */
export async function cancelReminder(tabId: number): Promise<void> {
  await browser.alarms.clear(`${ALARMS.reminderPrefix}${tabId}`);
}

/**
 * @description
 * Ask the background to delete the activity history
 *
 * @returns True if the history was deleted, false otherwise
 */
export async function clearActivity(): Promise<boolean> {
  return sendToBackground({ type: "clear-activity" });
}

/**
 * @description
 * Call a function when stored data changes, with the keys that changed
 *
 * @param callback - The function to call
 * @returns A function that stops watching
 */
export function watchStorage(callback: (keys: Array<string>) => void): () => void {
  const listener = (changes: Record<string, unknown>, area: string): void => {
    if (area === "local") {
      callback(Object.keys(changes));
    }
  };

  browser.storage.onChanged.addListener(listener);

  return () => browser.storage.onChanged.removeListener(listener);
}
