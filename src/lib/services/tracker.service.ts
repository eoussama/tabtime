import type { TNullable, TUnsafe } from "@eoussama/core";
import type { Browser } from "wxt/browser";

import type { TAccessKind } from "../types/activity.type.ts";
import type { TMessage, TMessageResponse } from "../types/message.type.ts";
import type { TLiveTab, TOrphan, TTabRecord } from "../types/tab.type.ts";

import { isDefined, isObject, tryCatch } from "@eoussama/core";
import { browser } from "wxt/browser";

import { HISTORY_DAYS, STARTUP_GRACE, STORAGE_KEYS } from "../constants/tracking.constant.ts";
import { countDay, countSite, pruneDays, pruneSite } from "../helpers/activity.helper.ts";
import { rememberClosed, takeClosed, toMilliseconds } from "../helpers/closed.helper.ts";
import { getOldestDayKey, toDayKey } from "../helpers/date.helper.ts";
import { createQueue } from "../helpers/queue.helper.ts";
import { createRecord, estimateRecord, fromOrphan, isAdoptable, reconcileTabs, takeOrphan, toOrphan } from "../helpers/reconcile.helper.ts";
import { getSiteHost, isStorableIcon } from "../helpers/url.helper.ts";
import { readActivity, readAll, readClosed, readSession, readSite, readTrackerState, remove, siteKey, write } from "./storage.service.ts";



/**
 * @description
 * Storage writes collected by a handler, applied in one call
 */
type TWrites = Record<string, unknown>;

const enqueue = createQueue();

/**
 * @description
 * Queue a handler, logging its failure without stopping the queue
 *
 * @param name - The handler name, used in logs
 * @param task - The handler
 */
function run(name: string, task: () => Promise<void>): void {
  void enqueue(async () => {
    const [error] = await tryCatch(task);

    if (error) {
      console.error(`[Tab Time] ${name} failed:`, error);
    }
  });
}

/**
 * @description
 * Wait until every handler queued so far has run, so the stored state is consistent
 *
 * @returns A promise that resolves once the queue is idle
 */
export async function settled(): Promise<void> {
  await enqueue(async () => undefined);
}

/**
 * @description
 * Keep the parts of a browser tab needed for tracking.
 * Private tabs are never tracked.
 *
 * @param tab - The browser tab
 * @returns The live tab, or null when the tab is not tracked
 */
function toLiveTab(tab: Browser.tabs.Tab): TNullable<TLiveTab> {
  if (tab.incognito || !isDefined(tab.id) || tab.id < 0) {
    return null;
  }

  return {
    id: tab.id,
    url: tab.url ?? "",
    pendingUrl: tab.pendingUrl,
    index: tab.index,
    lastAccessed: tab.lastAccessed,
  };
}

/**
 * @description
 * Get the orphans that can still be adopted
 *
 * @param orphans - The stored orphans
 * @param now - The current time in milliseconds since the epoch
 * @returns The adoptable orphans
 */
async function getAdoptable(orphans: Array<TOrphan>, now: number): Promise<Array<TOrphan>> {
  const session = await readSession(now);

  return orphans.filter(orphan => isAdoptable(orphan, now, session.startedAt));
}

/**
 * @description
 * Count an access to a site, in the global activity and in the site's own history
 *
 * @param host - The site host
 * @param kind - The kind of access
 * @param now - The current time in milliseconds since the epoch
 * @param favicon - The site favicon, if known
 * @returns The storage writes
 */
async function countAccess(host: string, kind: TAccessKind, now: number, favicon: TUnsafe<string>): Promise<TWrites> {
  const { activity, site } = await readActivity(host);
  const day = toDayKey(now);
  const nextSite = countSite(site, host, day, kind, now);

  countDay(activity, day, kind);

  if (isStorableIcon(favicon)) {
    nextSite.favicon = favicon;
  }

  return { [STORAGE_KEYS.activity]: activity, [siteKey(host)]: nextSite };
}

/**
 * @description
 * Bring the records in line with the open tabs. Runs every time the background starts.
 * On the first start of a browser session, it also drops history older than a year.
 *
 * @returns A promise that resolves once the records are up to date
 */
async function reconcile(): Promise<void> {
  const now = Date.now();
  const [tabs, state, session] = await Promise.all([browser.tabs.query({}), readTrackerState(), readSession(now)]);

  const result = reconcileTabs({
    live: tabs.map(toLiveTab).filter(isDefined),
    records: state.tabs,
    orphans: state.orphans,
    now,
    sessionStartedAt: session.startedAt,
    sameSession: !session.isNew,
  });

  if (result.changed) {
    await write({ [STORAGE_KEYS.tabs]: result.records, [STORAGE_KEYS.orphans]: result.orphans });
  }

  if (session.isNew) {
    await pruneHistory(now);
  }
}

/**
 * @description
 * Drop activity older than the history window
 *
 * @param now - The current time in milliseconds since the epoch
 * @returns A promise that resolves once old history is dropped
 */
async function pruneHistory(now: number): Promise<void> {
  const data = await readAll();
  const oldest = getOldestDayKey(now, HISTORY_DAYS);
  const writes: TWrites = { [STORAGE_KEYS.activity]: pruneDays(data.activity, oldest) };
  const removals: Array<string> = [];

  for (const site of data.sites) {
    const pruned = pruneSite(site, oldest);

    if (!pruned) {
      removals.push(siteKey(site.host));
    }
    else if (Object.keys(pruned.days).length !== Object.keys(site.days).length) {
      writes[siteKey(site.host)] = pruned;
    }
  }

  await write(writes);
  await remove(removals);
}

/**
 * @description
 * Record a new tab. Restored tabs take back the record they had before the browser restarted.
 *
 * @param tab - The created tab
 * @returns A promise that resolves once the tab is recorded
 */
async function onCreated(tab: Browser.tabs.Tab): Promise<void> {
  const live = toLiveTab(tab);

  if (!live) {
    return;
  }

  const now = Date.now();
  const key = String(live.id);
  const state = await readTrackerState();

  if (state.tabs[key]) {
    return;
  }

  if (!isDefined(tab.openerTabId)) {
    const taken = takeOrphan(await getAdoptable(state.orphans, now), live.url || live.pendingUrl || "", live.index);

    if (taken) {
      await write({
        [STORAGE_KEYS.tabs]: { ...state.tabs, [key]: fromOrphan(taken.orphan, live.index) },
        [STORAGE_KEYS.orphans]: taken.rest,
      });

      return;
    }
  }

  const writes: TWrites = { [STORAGE_KEYS.tabs]: { ...state.tabs, [key]: createRecord(live.url, live.index, now) } };
  const host = getSiteHost(live.url);

  if (host) {
    Object.assign(writes, await countAccess(host, "opened", now, tab.favIconUrl));
  }

  await write(writes);
}

/**
 * @description
 * Follow a tab to a new URL, counting an open when it lands on a different site
 *
 * @param tabId - The tab id
 * @param url - The new URL
 * @param tab - The updated tab
 * @returns A promise that resolves once the new URL is recorded
 */
async function onUrlChanged(tabId: number, url: string, tab: Browser.tabs.Tab): Promise<void> {
  const live = toLiveTab(tab);

  if (!live) {
    return;
  }

  const now = Date.now();
  const key = String(tabId);
  const state = await readTrackerState();
  const record: TTabRecord = state.tabs[key] ?? estimateRecord({ ...live, url: "" }, now);

  if (record.url === url) {
    return;
  }

  if (!record.url && !isDefined(tab.openerTabId)) {
    const taken = takeOrphan(await getAdoptable(state.orphans, now), url, live.index);

    if (taken) {
      await write({
        [STORAGE_KEYS.tabs]: { ...state.tabs, [key]: fromOrphan(taken.orphan, live.index) },
        [STORAGE_KEYS.orphans]: taken.rest,
      });

      return;
    }
  }

  const writes: TWrites = { [STORAGE_KEYS.tabs]: { ...state.tabs, [key]: { ...record, url } } };
  const host = getSiteHost(url);

  if (host && host !== getSiteHost(record.url)) {
    Object.assign(writes, await countAccess(host, "opened", now, tab.favIconUrl));
  }

  await write(writes);
}

/**
 * @description
 * Keep the favicon of a site up to date
 *
 * @param favicon - The new favicon URL
 * @param tab - The updated tab
 * @returns A promise that resolves once the favicon is stored
 */
async function onFaviconChanged(favicon: string, tab: Browser.tabs.Tab): Promise<void> {
  const host = getSiteHost(tab.url);

  if (tab.incognito || !host || !isStorableIcon(favicon)) {
    return;
  }

  const site = await readSite(host);

  if (site && site.favicon !== favicon) {
    await write({ [siteKey(host)]: { ...site, favicon } });
  }
}

/**
 * @description
 * Count a visit when the user switches to a tab
 *
 * @param tabId - The activated tab id
 * @returns A promise that resolves once the visit is counted
 */
async function onActivated(tabId: number): Promise<void> {
  const now = Date.now();
  const key = String(tabId);
  const [state, session] = await Promise.all([readTrackerState(), readSession(now)]);

  if (now - session.startedAt < STARTUP_GRACE) {
    return;
  }

  let record = state.tabs[key];

  if (!record) {
    const [error, tab] = await tryCatch(browser.tabs.get(tabId));
    const live = error ? null : toLiveTab(tab);

    if (!live) {
      return;
    }

    record = estimateRecord(live, now);
  }

  const writes: TWrites = {
    [STORAGE_KEYS.tabs]: { ...state.tabs, [key]: { ...record, visits: record.visits + 1, lastVisitedAt: now } },
  };

  const host = getSiteHost(record.url);

  if (host) {
    Object.assign(writes, await countAccess(host, "visits", now, null));
  }

  await write(writes);
}

/**
 * @description
 * Forget a closed tab. Tabs closed with their window are kept as orphans for a while,
 * so they can be matched again when the window is restored or the browser restarts.
 *
 * @param tabId - The closed tab id
 * @param isWindowClosing - Whether the tab closed with its window
 * @returns A promise that resolves once the record is dropped or orphaned
 */
async function onRemoved(tabId: number, isWindowClosing: boolean): Promise<void> {
  const now = Date.now();
  const key = String(tabId);
  const state = await readTrackerState();
  const record = state.tabs[key];

  if (!record) {
    return;
  }

  const { [key]: _, ...tabs } = state.tabs;
  const writes: TWrites = { [STORAGE_KEYS.tabs]: tabs };

  if (isWindowClosing) {
    writes[STORAGE_KEYS.orphans] = [...(await getAdoptable(state.orphans, now)), toOrphan(record, now)];
  }
  else {
    writes[STORAGE_KEYS.closed] = rememberClosed(await readClosed(), record, now);
  }

  await write(writes);
}

/**
 * @description
 * Reopen a closed tab or window. A reopened tab gets a new id, so its remembered record is handed over explicitly,
 * which brings back its age. Tabs of a reopened window take back their records as orphans, like after a restart.
 *
 * @param sessionId - The session id of the closed tab or window
 * @returns A promise that resolves once the tab or window is open again
 */
async function restoreSession(sessionId: string): Promise<void> {
  const sessions = await browser.sessions.getRecentlyClosed();
  const session = sessions.find(entry => (entry.tab?.sessionId ?? entry.window?.sessionId) === sessionId);
  const closed = await readClosed();
  const taken = session?.tab?.url ? takeClosed(closed, session.tab.url, toMilliseconds(session.lastModified)) : null;
  const restored = await browser.sessions.restore(sessionId);
  const tab = restored?.tab;

  if (!taken || !isDefined(tab?.id)) {
    return;
  }

  const state = await readTrackerState();
  const { closedAt: _, ...record } = taken.record;

  await write({
    [STORAGE_KEYS.tabs]: { ...state.tabs, [String(tab.id)]: { ...record, index: tab.index } },
    [STORAGE_KEYS.closed]: taken.rest,
  });
}

/**
 * @description
 * Move a record when the browser swaps a tab for another, as it does with prerendered pages
 *
 * @param addedTabId - The new tab id
 * @param removedTabId - The replaced tab id
 * @returns A promise that resolves once the record is moved
 */
async function onReplaced(addedTabId: number, removedTabId: number): Promise<void> {
  const now = Date.now();
  const state = await readTrackerState();
  const record = state.tabs[String(removedTabId)];

  if (!record) {
    return;
  }

  const [, tab] = await tryCatch(browser.tabs.get(addedTabId));
  const url = tab?.url ?? record.url;
  const { [String(removedTabId)]: _, ...tabs } = state.tabs;
  const writes: TWrites = { [STORAGE_KEYS.tabs]: { ...tabs, [String(addedTabId)]: { ...record, url, index: tab?.index ?? record.index } } };
  const host = getSiteHost(url);

  if (host && host !== getSiteHost(record.url)) {
    Object.assign(writes, await countAccess(host, "opened", now, tab?.favIconUrl));
  }

  await write(writes);
}

/**
 * @description
 * Delete the activity history. Open tab records are kept, since they describe tabs that are still open.
 *
 * @returns A promise that resolves once the history is deleted
 */
async function clearActivity(): Promise<void> {
  const data = await readAll();

  await remove([STORAGE_KEYS.activity, ...data.sites.map(site => siteKey(site.host))]);
}

/**
 * @description
 * Check if a value is a message sent by the popup
 *
 * @param value - The value to check
 * @returns True if the value is a message, false otherwise
 */
function isMessage(value: unknown): value is TMessage {
  return isObject(value) && (value.type === "clear-activity" || (value.type === "restore-session" && typeof value.sessionId === "string"));
}

/**
 * @description
 * Start tracking tabs. Listeners are registered synchronously, as background service workers require.
 */
export function startTracker(): void {
  run("reconcile", reconcile);

  browser.tabs.onCreated.addListener((tab) => {
    run("tab created", () => onCreated(tab));
  });

  browser.tabs.onUpdated.addListener((tabId, info, tab) => {
    if (isDefined(info.url)) {
      const url = info.url;

      run("tab navigated", () => onUrlChanged(tabId, url, tab));
    }

    if (isDefined(info.favIconUrl)) {
      const favicon = info.favIconUrl;

      run("favicon changed", () => onFaviconChanged(favicon, tab));
    }
  });

  browser.tabs.onActivated.addListener((info) => {
    run("tab activated", () => onActivated(info.tabId));
  });

  browser.tabs.onRemoved.addListener((tabId, info) => {
    run("tab removed", () => onRemoved(tabId, info.isWindowClosing));
  });

  browser.tabs.onReplaced.addListener((addedTabId, removedTabId) => {
    run("tab replaced", () => onReplaced(addedTabId, removedTabId));
  });

  browser.runtime.onMessage.addListener((message: unknown, _sender, sendResponse: (response: TMessageResponse) => void) => {
    if (!isMessage(message)) {
      return false;
    }

    const task = message.type === "restore-session" ? () => restoreSession(message.sessionId) : clearActivity;

    enqueue(task).then(
      () => sendResponse({ ok: true }),
      (error: unknown) => {
        console.error(`[Tab Time] ${message.type} failed:`, error);
        sendResponse({ ok: false });
      },
    );

    return true;
  });
}
