import type { TNullable, TUnsafe } from "@eoussama/core";
import type { Browser } from "wxt/browser";

import type { TAccessKind } from "../types/activity.type.ts";
import type { TMessage, TMessageResponse, TReopenTab } from "../types/message.type.ts";
import type { TLiveTab, TOrphan, TTabRecord, TTabRecords } from "../types/tab.type.ts";
import type { TTrackerState } from "./storage.service.ts";

import { isDefined, isObject, tryCatch } from "@eoussama/core";
import { browser } from "wxt/browser";

import { HISTORY_DAYS, STARTUP_GRACE, STORAGE_KEYS } from "../constants/tracking.constant.ts";
import { countDay, countSite, pruneDays, pruneSite } from "../helpers/activity.helper.ts";
import { forgetExpired, fromClosed, rememberClosed, takeClosed, toMilliseconds } from "../helpers/closed.helper.ts";
import { getOldestDayKey, toDayKey } from "../helpers/date.helper.ts";
import { createRecord, estimateRecord, fromOrphan, isAdoptable, reconcileTabs, takeOrphan, toOrphan } from "../helpers/reconcile.helper.ts";
import { getSiteHost, isStorableIcon } from "../helpers/url.helper.ts";
import { enqueue, getSession, resetSession, run } from "./background.service.ts";
import { readActivity, readAll, readClosed, readSite, readTrackerState, remove, siteKey, write } from "./storage.service.ts";



/**
 * @description
 * Storage writes collected by a handler, applied in one call
 */
type TWrites = Record<string, unknown>;

/**
 * @description
 * An access to count with a write, when the tab is on a website
 */
type TAccess = {
  host: TNullable<string>;
  kind: TAccessKind;
  favicon?: TUnsafe<string>;
};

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
  if (orphans.length === 0) {
    return orphans;
  }

  const { startedAt } = await getSession(now);

  return orphans.filter(orphan => isAdoptable(orphan, now, startedAt));
}

/**
 * @description
 * Get the site a tab lands on, when it is a different site than before
 *
 * @param url - The new URL
 * @param previousUrl - The previous URL, empty for a new tab
 * @returns The new site, or null when the site did not change or is not a website
 */
function newSite(url: string, previousUrl: string): TNullable<string> {
  const host = getSiteHost(url);

  return host !== getSiteHost(previousUrl) ? host : null;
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
 * Store the tab records, along with an access to a site when there is one
 *
 * @param tabs - The tab records
 * @param now - The current time in milliseconds since the epoch
 * @param access - The access to count
 * @returns A promise that resolves once everything is written
 */
async function saveTabs(tabs: TTabRecords, now: number, access: TAccess): Promise<void> {
  const writes: TWrites = { [STORAGE_KEYS.tabs]: tabs };

  if (access.host) {
    Object.assign(writes, await countAccess(access.host, access.kind, now, access.favicon));
  }

  await write(writes);
}

/**
 * @description
 * Stop the browser from unloading kept tabs on its own, and let it unload them again once they are no longer kept.
 * Not every browser supports this, so failures are ignored.
 *
 * @param records - The records of the tabs to update, keyed by tab id
 * @returns A promise that resolves once every tab is updated
 */
async function protectKept(records: TTabRecords): Promise<void> {
  await Promise.all(Object.entries(records).map(async ([key, record]) => tryCatch(browser.tabs.update(Number(key), { autoDiscardable: record.kept !== true }))));
}

/**
 * @description
 * Give a tab the orphaned record matching its URL, unless another tab opened it
 *
 * @param state - The tracker state
 * @param key - The tab key
 * @param tab - The browser tab
 * @param url - The tab URL
 * @param index - The tab position in its window
 * @param now - The current time in milliseconds since the epoch
 * @returns True if the tab took an orphaned record, false otherwise
 */
async function adoptOrphan(state: TTrackerState, key: string, tab: Browser.tabs.Tab, url: string, index: number, now: number): Promise<boolean> {
  if (isDefined(tab.openerTabId)) {
    return false;
  }

  const taken = takeOrphan(await getAdoptable(state.orphans, now), url, index);

  if (!taken) {
    return false;
  }

  const record = fromOrphan(taken.item, index);

  await write({
    [STORAGE_KEYS.tabs]: { ...state.tabs, [key]: record },
    [STORAGE_KEYS.orphans]: taken.rest,
  });

  if (record.kept) {
    await protectKept({ [key]: record });
  }

  return true;
}

/**
 * @description
 * Bring the records in line with the open tabs, and forget tabs closed too long ago. Runs every time the background starts.
 * On the first start of a browser session, it also drops history older than a year.
 *
 * @returns A promise that resolves once the records are up to date
 */
async function reconcile(): Promise<void> {
  const now = Date.now();
  const [tabs, state, closed, { startedAt, isNew }] = await Promise.all([browser.tabs.query({}), readTrackerState(), readClosed(), getSession(now)]);
  const recent = forgetExpired(closed, now);
  const writes: TWrites = {};

  const result = reconcileTabs({
    live: tabs.map(toLiveTab).filter(isDefined),
    records: state.tabs,
    orphans: state.orphans,
    now,
    sessionStartedAt: startedAt,
    sameSession: !isNew,
  });

  if (result.changed) {
    Object.assign(writes, { [STORAGE_KEYS.tabs]: result.records, [STORAGE_KEYS.orphans]: result.orphans });
  }

  if (recent.length !== closed.length) {
    writes[STORAGE_KEYS.closed] = recent;
  }

  await write(writes);

  if (isNew) {
    // Restored tabs are new to the browser, which forgot they should not be unloaded.
    await protectKept(Object.fromEntries(Object.entries(result.records).filter(([, record]) => record.kept)));
    await pruneHistory(now);
  }
}

/**
 * @description
 * Drop activity older than the history window, writing only what changed
 *
 * @param now - The current time in milliseconds since the epoch
 * @returns A promise that resolves once old history is dropped
 */
async function pruneHistory(now: number): Promise<void> {
  const data = await readAll();
  const oldest = getOldestDayKey(now, HISTORY_DAYS);
  const activity = pruneDays(data.activity, oldest);
  const writes: TWrites = {};
  const removals: Array<string> = [];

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

  if (state.tabs[key] || await adoptOrphan(state, key, tab, live.url || live.pendingUrl || "", live.index, now)) {
    return;
  }

  await saveTabs({ ...state.tabs, [key]: createRecord(live.url, live.index, now) }, now, { host: getSiteHost(live.url), kind: "opened", favicon: tab.favIconUrl });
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

  // A tab that had no URL yet may be a restored tab committing its first page.
  if (record.url === url || (!record.url && await adoptOrphan(state, key, tab, url, live.index, now))) {
    return;
  }

  await saveTabs({ ...state.tabs, [key]: { ...record, url } }, now, { host: newSite(url, record.url), kind: "opened", favicon: tab.favIconUrl });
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
  const [state, { startedAt }] = await Promise.all([readTrackerState(), getSession(now)]);

  if (now - startedAt < STARTUP_GRACE) {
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

  await saveTabs({ ...state.tabs, [key]: { ...record, visits: record.visits + 1, lastVisitedAt: now } }, now, { host: getSiteHost(record.url), kind: "visits" });
}

/**
 * @description
 * Forget a closed tab. Tabs closed with their window are kept as orphans for a while,
 * so they can be matched again when the window is restored or the browser restarts.
 * Tabs closed on their own are remembered, so reopening one brings back its age.
 *
 * @param tabId - The closed tab id
 * @param isWindowClosing - Whether the tab closed with its window
 * @returns A promise that resolves once the record is dropped or orphaned
 */
async function onRemoved(tabId: number, isWindowClosing: boolean): Promise<void> {
  const now = Date.now();
  const key = String(tabId);
  const [state, closed] = await Promise.all([readTrackerState(), isWindowClosing ? [] : readClosed()]);
  const record = state.tabs[key];

  if (!record) {
    return;
  }

  const { [key]: _, ...tabs } = state.tabs;

  await write(isWindowClosing
    ? { [STORAGE_KEYS.tabs]: tabs, [STORAGE_KEYS.orphans]: [...(await getAdoptable(state.orphans, now)), toOrphan(record, now)] }
    : { [STORAGE_KEYS.tabs]: tabs, [STORAGE_KEYS.closed]: rememberClosed(closed, record, now) });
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
  const [sessions, closed] = await Promise.all([browser.sessions.getRecentlyClosed(), readClosed()]);
  const entry = sessions.find(item => (item.tab?.sessionId ?? item.window?.sessionId) === sessionId);
  const taken = entry?.tab?.url ? takeClosed(closed, entry.tab.url, toMilliseconds(entry.lastModified)) : null;
  const tab = (await browser.sessions.restore(sessionId))?.tab;

  if (!taken || !isDefined(tab?.id)) {
    return;
  }

  const state = await readTrackerState();
  const record = fromClosed(taken.item, tab.index);

  await write({
    [STORAGE_KEYS.tabs]: { ...state.tabs, [String(tab.id)]: record },
    [STORAGE_KEYS.closed]: taken.rest,
  });

  if (record.kept) {
    await protectKept({ [String(tab.id)]: record });
  }
}

/**
 * @description
 * Open a tab closed in bulk again, in its window when that is still open
 *
 * @param tab - The tab to reopen
 * @returns The new tab, or null when it could not be opened
 */
async function openAgain(tab: TReopenTab): Promise<TNullable<Browser.tabs.Tab>> {
  const options = { url: tab.url, pinned: tab.pinned, active: false };
  const [error, opened] = await tryCatch(browser.tabs.create({ ...options, windowId: tab.windowId, index: tab.index }));

  if (!error) {
    return opened;
  }

  const [, fallback] = await tryCatch(browser.tabs.create(options));

  return fallback ?? null;
}

/**
 * @description
 * Reopen tabs closed in bulk, each with its age. They open in the background, in their order,
 * so the browser does not jump between them. Their records are written before the browser reports them as new.
 *
 * @param tabs - The tabs to reopen
 * @returns A promise that resolves once every tab is open again, rejecting when some could not be
 */
async function reopenTabs(tabs: Array<TReopenTab>): Promise<void> {
  const records: TTabRecords = {};
  let failed = 0;

  for (const tab of tabs.toSorted((a, b) => a.index - b.index)) {
    const opened = await openAgain(tab);

    if (isDefined(opened?.id)) {
      records[String(opened.id)] = { ...tab.record, url: tab.url, index: opened.index };
    }
    else {
      failed += 1;
    }
  }

  const state = await readTrackerState();

  await write({ [STORAGE_KEYS.tabs]: { ...state.tabs, ...records } });

  if (failed > 0) {
    throw new Error(`${failed} of ${tabs.length} tabs could not be reopened`);
  }
}

/**
 * @description
 * Keep a tab, or stop keeping it. TabTime never closes a kept tab or puts it to sleep.
 *
 * @param tabId - The tab id
 * @param kept - True to keep the tab
 * @returns A promise that resolves once the tab is kept or not
 */
async function setKept(tabId: number, kept: boolean): Promise<void> {
  const key = String(tabId);
  const state = await readTrackerState();
  let record = state.tabs[key];

  if (!record) {
    const live = toLiveTab(await browser.tabs.get(tabId));

    if (!live) {
      throw new Error("Private tabs cannot be kept");
    }

    record = estimateRecord(live, Date.now());
  }

  const next = { ...record, kept };

  await write({ [STORAGE_KEYS.tabs]: { ...state.tabs, [key]: next } });
  await protectKept({ [key]: next });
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
  // A tab still loading reports an empty URL, which would wipe the one on record.
  const url = tab?.url || record.url;
  const { [String(removedTabId)]: _, ...tabs } = state.tabs;

  await saveTabs({ ...tabs, [String(addedTabId)]: { ...record, url, index: tab?.index ?? record.index } }, now, { host: newSite(url, record.url), kind: "opened", favicon: tab?.favIconUrl });
}

/**
 * @description
 * Delete the activity history, along with the records of closed tabs.
 * Open tab records are kept, since they describe tabs that are still open.
 *
 * @returns A promise that resolves once the history is deleted
 */
async function clearActivity(): Promise<void> {
  const data = await readAll();

  await remove([STORAGE_KEYS.activity, STORAGE_KEYS.closed, ...data.sites.map(site => siteKey(site.host))]);
}

/**
 * @description
 * Check if a value describes a tab to reopen
 *
 * @param value - The value to check
 * @returns True if the value is a tab to reopen, false otherwise
 */
function isReopenTab(value: unknown): value is TReopenTab {
  if (!isObject(value) || !isObject(value.record)) {
    return false;
  }

  const { url, windowId, index, pinned, record } = value;

  return typeof url === "string"
    && typeof windowId === "number"
    && typeof index === "number"
    && typeof pinned === "boolean"
    && typeof record.openedAt === "number"
    && typeof record.estimated === "boolean"
    && typeof record.visits === "number"
    && (record.lastVisitedAt === null || typeof record.lastVisitedAt === "number");
}

/**
 * @description
 * Check if a value is a message sent by the popup
 *
 * @param value - The value to check
 * @returns True if the value is a message, false otherwise
 */
function isMessage(value: unknown): value is TMessage {
  if (!isObject(value)) {
    return false;
  }

  switch (value.type) {
    case "clear-activity":
      return true;

    case "restore-session":
      return typeof value.sessionId === "string";

    case "reopen-tabs":
      return Array.isArray(value.tabs) && value.tabs.every(isReopenTab);

    case "keep":
      return typeof value.tabId === "number" && typeof value.kept === "boolean";

    default:
      return false;
  }
}

/**
 * @description
 * Get the handler of a message
 *
 * @param message - The message
 * @returns The handler
 */
function handlerOf(message: TMessage): () => Promise<void> {
  switch (message.type) {
    case "restore-session":
      return () => restoreSession(message.sessionId);

    case "reopen-tabs":
      return () => reopenTabs(message.tabs);

    case "keep":
      return () => setKept(message.tabId, message.kept);

    default:
      return clearActivity;
  }
}

/**
 * @description
 * Start tracking tabs. Listeners are registered synchronously, as background service workers require.
 */
export function startTracker(): void {
  resetSession();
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

    enqueue(handlerOf(message)).then(
      () => sendResponse({ ok: true }),
      (error: unknown) => {
        console.error(`[TabTime] ${message.type} failed:`, error);
        sendResponse({ ok: false });
      },
    );

    return true;
  });
}
