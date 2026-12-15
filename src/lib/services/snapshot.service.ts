import type { TUnsafe } from "@eoussama/core";
import type { Browser } from "wxt/browser";

import type { TMessage, TMessageResponse } from "../types/message.type.ts";
import type { TTabRecord } from "../types/tab.type.ts";
import type { TSnapshot, TTabView } from "../types/view.type.ts";

import { isDefined, tryCatch } from "@eoussama/core";
import { browser } from "wxt/browser";

import { estimateRecord } from "../helpers/reconcile.helper.ts";
import { getSiteHost, isShowableIcon } from "../helpers/url.helper.ts";
import { readAll } from "./storage.service.ts";



/**
 * @description
 * Combine a browser tab with its record into what the popup shows
 *
 * @param tab - The browser tab, with an id
 * @param record - The stored record, if any
 * @param now - The current time in milliseconds since the epoch
 * @returns The tab view
 */
function toView(tab: Browser.tabs.Tab & { id: number }, record: TUnsafe<TTabRecord>, now: number): TTabView {
  const url = tab.url || tab.pendingUrl || "";
  const known = record ?? estimateRecord({ id: tab.id, url, index: tab.index, lastAccessed: tab.lastAccessed }, now);

  return {
    id: tab.id,
    windowId: tab.windowId,
    title: tab.title || url,
    url,
    host: getSiteHost(url),
    favicon: isShowableIcon(tab.favIconUrl) ? tab.favIconUrl : null,
    pinned: tab.pinned,
    audible: tab.audible ?? false,
    active: tab.active,
    openedAt: known.openedAt,
    estimated: known.estimated,
    visits: known.visits,
    lastVisitedAt: known.lastVisitedAt ?? (tab.lastAccessed || null),
  };
}

/**
 * @description
 * Load everything the popup shows: open tabs, their records and the activity history, in parallel.
 * The popup reads storage directly instead of asking the background, which may be asleep.
 *
 * @returns The snapshot
 */
export async function loadSnapshot(): Promise<TSnapshot> {
  const now = Date.now();

  const [tabs, [current], data] = await Promise.all([
    browser.tabs.query({}),
    browser.tabs.query({ active: true, currentWindow: true }),
    readAll(),
  ]);

  const showPrivate = current?.incognito ?? false;

  const views = tabs
    .filter((tab): tab is Browser.tabs.Tab & { id: number } => isDefined(tab.id) && tab.id >= 0 && (showPrivate || !tab.incognito))
    .map(tab => toView(tab, data.tabs[String(tab.id)], now));

  return {
    tabs: views,
    currentTabId: current?.id ?? null,
    activity: data.activity,
    sites: data.sites,
  };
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
 * Ask the background to delete the activity history
 *
 * @returns True if the history was deleted, false otherwise
 */
export async function clearActivity(): Promise<boolean> {
  const message: TMessage = { type: "clear-activity" };
  const [error, response] = await tryCatch<Error, TMessageResponse>(browser.runtime.sendMessage(message));

  return !error && response?.ok === true;
}

/**
 * @description
 * Call a function when stored data changes
 *
 * @param callback - The function to call
 * @returns A function that stops watching
 */
export function watchStorage(callback: () => void): () => void {
  const listener = (_changes: unknown, area: string): void => {
    if (area === "local") {
      callback();
    }
  };

  browser.storage.onChanged.addListener(listener);

  return () => browser.storage.onChanged.removeListener(listener);
}
