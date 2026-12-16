import type { Browser } from "wxt/browser";

import { describe, expect, it, vi } from "vitest";
import { browser } from "wxt/browser";
import { fakeBrowser } from "wxt/testing/fake-browser";

import { findClosedTab, loadClosed, restoreSession, watchClosed } from "../../src/lib/services/sessions.service.ts";
import { clearActivity, closeTab, closeTabs, keepTab, loadActivity, loadSnapshot, reopenTabs, sleepTab, switchToTab, watchStorage, watchTabs } from "../../src/lib/services/snapshot.service.ts";
import { claimDaily, readActivity, readAll, readClosed, readSession, readSite, readTrackerState, remove, siteKey, write } from "../../src/lib/services/storage.service.ts";
import { fakeEvent } from "./fake-event.ts";
import { browserTab as tab } from "./fakes.ts";



const HOUR = 60 * 60 * 1000;


function view(id: number, url: string) {
  return { id, windowId: 3, index: 0, title: "", url, host: null, favicon: null, pinned: false, audible: false, discarded: false, kept: false, reminderAt: null, openedAt: 0, estimated: false, visits: 0, lastVisitedAt: null };
}

describe("storage service", () => {
  it("reads stored state, falling back when it is missing or malformed", async () => {
    await browser.storage.local.set({ "tabs": "broken", "orphans": [{ url: "x" }], "activity": { "2026-01-01": { opened: 1, visits: 0 } }, "closed": 5, "site:a.com": { host: "a.com" }, "site:bad": "nope" });

    expect(await readTrackerState()).toEqual({ tabs: {}, orphans: [{ url: "x" }] });
    expect(await readActivity("a.com")).toEqual({ activity: { "2026-01-01": { opened: 1, visits: 0 } }, site: { host: "a.com" } });
    expect(await readActivity("b.com")).toEqual({ activity: { "2026-01-01": { opened: 1, visits: 0 } }, site: null });
    expect(await readClosed()).toEqual([]);
    expect(await readSite("a.com")).toEqual({ host: "a.com" });
    expect(await readSite("b.com")).toBeNull();
    expect((await readAll()).sites).toEqual([{ host: "a.com" }]);
    expect(siteKey("a.com")).toBe("site:a.com");
  });

  it("falls back when a list and an object are swapped", async () => {
    await browser.storage.local.set({ "tabs": [{ url: "x" }], "orphans": { 0: { url: "x" } }, "closed": {}, "activity": [], "site:a.com": [] });

    expect(await readTrackerState()).toEqual({ tabs: {}, orphans: [] });
    expect(await readClosed()).toEqual([]);
    expect(await readActivity("a.com")).toEqual({ activity: {}, site: null });
  });

  it("writes and removes only when there is something to do", async () => {
    const set = vi.spyOn(browser.storage.local, "set");
    const removeKeys = vi.spyOn(browser.storage.local, "remove");

    await write({});
    await remove([]);
    expect(set).not.toHaveBeenCalled();
    expect(removeKeys).not.toHaveBeenCalled();

    await write({ a: 1 });
    await remove(["a"]);
    expect(await browser.storage.local.get("a")).toEqual({});
  });

  it("records when the browser session started, once", async () => {
    expect(await readSession(100)).toEqual({ startedAt: 100, isNew: true });
    expect(await readSession(200)).toEqual({ startedAt: 100, isNew: false });
  });

  it("treats every start as a new session in browsers without session storage", async () => {
    const local = browser.storage.local;

    vi.spyOn(browser, "storage", "get").mockReturnValue({ local } as typeof browser.storage);

    expect(await readSession(300)).toEqual({ startedAt: 300, isNew: true });
  });
});

describe("snapshot service", () => {
  it("combines open tabs with their records, hiding private tabs", async () => {
    const now = Date.now();
    const current = tab(1, "https://a.com/", { active: true, title: "A", favIconUrl: "https://a.com/i.png", audible: true });
    const tabs = [
      current,
      tab(2, "", { pendingUrl: "https://b.com/", favIconUrl: "chrome://theme/icon", lastAccessed: now - HOUR, discarded: undefined }),
      tab(3, "", { lastAccessed: 0, discarded: true }),
      tab(4, "https://private.com/", { incognito: true }),
      tab(undefined, "https://devtools/"),
      tab(-1, "https://x/"),
    ];

    vi.spyOn(browser.tabs, "query").mockImplementation(async query => (query.active ? [current] : tabs));
    await browser.storage.local.set({ tabs: { 1: { url: "https://a.com/", index: 0, openedAt: now - 2 * HOUR, estimated: false, visits: 4, lastVisitedAt: now - HOUR, kept: true } } });

    const snapshot = await loadSnapshot();

    expect(snapshot.currentTabId).toBe(1);
    expect(snapshot.tabs.map(entry => entry.id)).toEqual([1, 2, 3]);
    expect(snapshot.tabs[0]).toEqual(expect.objectContaining({ title: "A", host: "a.com", favicon: "https://a.com/i.png", audible: true, visits: 4, estimated: false, kept: true, discarded: false }));
    expect(snapshot.tabs[1]).toEqual(expect.objectContaining({ title: "", url: "https://b.com/", favicon: null, audible: false, estimated: true, lastVisitedAt: now - HOUR }));
    expect(snapshot.tabs[2]).toEqual(expect.objectContaining({ title: "", lastVisitedAt: null, discarded: true, kept: false }));
  });

  it("shows private tabs from a private window, and copes with no current tab", async () => {
    const current = tab(4, "https://private.com/", { incognito: true });

    vi.spyOn(browser.tabs, "query").mockImplementation(async query => (query.active ? [current] : [current]));
    expect((await loadSnapshot()).tabs.map(entry => entry.id)).toEqual([4]);

    vi.mocked(browser.tabs.query).mockImplementation(async query => (query.active ? [] : [tab(5, "https://a.com/")]));

    const snapshot = await loadSnapshot();

    expect(snapshot.currentTabId).toBeNull();
    expect(snapshot.tabs.map(entry => entry.id)).toEqual([5]);
  });

  it("switches to and closes tabs", async () => {
    const update = vi.spyOn(browser.tabs, "update").mockResolvedValue(tab(7, "") as never);
    const focus = vi.spyOn(browser.windows, "update").mockResolvedValue({} as never);
    const removeTab = vi.spyOn(browser.tabs, "remove").mockResolvedValue();

    await switchToTab(view(7, "https://a.com/"));
    await closeTab(7);

    expect(update).toHaveBeenCalledWith(7, { active: true });
    expect(focus).toHaveBeenCalledWith(3, { focused: true });
    expect(removeTab).toHaveBeenCalledWith(7);

    await closeTabs([view(8, ""), view(9, "")]);
    expect(removeTab).toHaveBeenCalledWith([8, 9]);
  });

  it("keeps tabs through the background, and puts tabs to sleep", async () => {
    const send = vi.spyOn(browser.runtime, "sendMessage").mockResolvedValueOnce({ ok: true } as never);
    const discard = vi.spyOn(browser.tabs, "discard").mockResolvedValue(undefined as never);

    expect(await keepTab(4, true)).toBe(true);
    expect(send).toHaveBeenCalledWith({ type: "keep", tabId: 4, kept: true });

    await sleepTab(4);
    expect(discard).toHaveBeenCalledWith(4);
  });

  it("watches the tab changes the list shows, until stopped", async () => {
    const callback = vi.fn();
    const onMoved = fakeEvent<[]>();
    const onAttached = fakeEvent<[]>();
    const onDetached = fakeEvent<[]>();

    vi.spyOn(browser.tabs, "onMoved", "get").mockReturnValue(onMoved as never);
    vi.spyOn(browser.tabs, "onAttached", "get").mockReturnValue(onAttached as never);
    vi.spyOn(browser.tabs, "onDetached", "get").mockReturnValue(onDetached as never);

    const stop = watchTabs(callback);

    await fakeBrowser.tabs.onUpdated.trigger(1, { status: "loading" }, tab(1, ""));
    await fakeBrowser.tabs.onUpdated.trigger(1, { discarded: true }, tab(1, ""));
    expect(callback).toHaveBeenCalledTimes(1);

    await fakeBrowser.tabs.onCreated.trigger(tab(2, ""));
    await fakeBrowser.tabs.onActivated.trigger({ tabId: 2, windowId: 1 });
    await onMoved.trigger();
    await fakeBrowser.alarms.onAlarm.trigger({ name: "tick" } as never);
    await fakeBrowser.alarms.onAlarm.trigger({ name: "remind:2" } as never);
    expect(callback).toHaveBeenCalledTimes(5);

    stop();
    await fakeBrowser.tabs.onUpdated.trigger(1, { title: "x" }, tab(1, ""));
    await fakeBrowser.tabs.onCreated.trigger(tab(3, ""));
    await fakeBrowser.alarms.onAlarm.trigger({ name: "remind:3" } as never);
    await onMoved.trigger();
    expect(callback).toHaveBeenCalledTimes(5);
  });

  it("asks the background to reopen tabs closed in bulk, with their ages", async () => {
    const send = vi.spyOn(browser.runtime, "sendMessage").mockResolvedValueOnce({ ok: true } as never);

    expect(await reopenTabs([{ ...view(8, "https://a.com/"), index: 2, openedAt: 5, visits: 3 }])).toBe(true);
    expect(send).toHaveBeenCalledWith({
      type: "reopen-tabs",
      tabs: [{ url: "https://a.com/", windowId: 3, index: 2, pinned: false, record: { openedAt: 5, estimated: false, visits: 3, lastVisitedAt: null } }],
    });
  });

  it("asks the background to clear the activity, and reports failures", async () => {
    const send = vi.spyOn(browser.runtime, "sendMessage");

    send.mockResolvedValueOnce({ ok: true } as never);
    expect(await clearActivity()).toBe(true);
    send.mockResolvedValueOnce({ ok: false } as never);
    expect(await clearActivity()).toBe(false);
    send.mockResolvedValueOnce(undefined);
    expect(await clearActivity()).toBe(false);
    send.mockRejectedValueOnce(new Error("no background"));
    expect(await clearActivity()).toBe(false);
    expect(send).toHaveBeenCalledWith({ type: "clear-activity" });
  });

  it("loads the activity, the sites and the timelines separately from the tabs", async () => {
    await browser.storage.local.set({ "tabs": {}, "activity": { "2026-01-01": { opened: 1, visits: 0 } }, "site:a.com": { host: "a.com" }, "timeline:2026-01-01": [["a.com", 1, 2]] });

    expect(await loadActivity()).toEqual({ activity: { "2026-01-01": { opened: 1, visits: 0 } }, sites: [{ host: "a.com" }], timelines: { "2026-01-01": [["a.com", 1, 2]] }, focus: null });
  });

  it("watches local storage only, with the keys that changed, until stopped", async () => {
    const callback = vi.fn();
    const stop = watchStorage(callback);

    await browser.storage.local.set({ a: 1 });
    await browser.storage.session.set({ b: 1 });
    expect(callback).toHaveBeenCalledTimes(1);
    expect(callback).toHaveBeenCalledWith(["a"]);

    stop();
    await browser.storage.local.set({ a: 2 });
    expect(callback).toHaveBeenCalledTimes(1);
  });
});

describe("sessions service", () => {
  it("lists closed tabs and windows, with the age of tracked tabs, skipping private ones", async () => {
    const closedAt = 1_797_000_000_000;

    await browser.storage.local.set({ closed: [{ url: "https://a.com/", index: 0, openedAt: closedAt - HOUR, estimated: false, visits: 0, lastVisitedAt: null, closedAt }] });
    vi.spyOn(browser.sessions, "getRecentlyClosed").mockResolvedValue([
      { lastModified: closedAt / 1000, tab: tab(1, "https://a.com/", { sessionId: "s1", title: "A", favIconUrl: "https://a.com/i.png" }) },
      { lastModified: closedAt, tab: tab(2, "", { sessionId: "s2", favIconUrl: undefined }) },
      { lastModified: closedAt, tab: { ...tab(3, "https://c.com/"), sessionId: "s3", url: undefined, title: undefined } },
      { lastModified: closedAt, tab: tab(4, "https://p.com/", { sessionId: "s4", incognito: true }) },
      { lastModified: closedAt, tab: tab(5, "https://n.com/") },
      { lastModified: closedAt, window: { sessionId: "w1", incognito: false, tabs: [tab(6, "https://w.com/", { title: "W" })] } as unknown as Browser.windows.Window },
      { lastModified: closedAt, window: { sessionId: "w2", incognito: false } as unknown as Browser.windows.Window },
      { lastModified: closedAt, window: { sessionId: "w3", incognito: true, tabs: [] } as unknown as Browser.windows.Window },
    ] as never);

    const closed = await loadClosed();

    expect(closed.map(item => item.sessionId)).toEqual(["s1", "s2", "s3", "w1", "w2"]);
    expect(closed[0]).toEqual({ kind: "tab", sessionId: "s1", closedAt, tab: { title: "A", url: "https://a.com/", host: "a.com", favicon: "https://a.com/i.png" }, openFor: HOUR });
    expect(closed[1]).toEqual(expect.objectContaining({ openFor: null }));
    expect(closed[2]).toEqual(expect.objectContaining({ tab: { title: "", url: "", host: null, favicon: null } }));
    expect(closed[3]).toEqual({ kind: "window", sessionId: "w1", closedAt, tabs: [{ title: "W", url: "https://w.com/", host: "w.com", favicon: null }] });
    expect(closed[4]).toEqual(expect.objectContaining({ kind: "window", tabs: [] }));
  });

  it("finds a tab closed a moment ago by its URL", async () => {
    vi.spyOn(browser.sessions, "getRecentlyClosed").mockResolvedValue([
      { lastModified: 1, window: { sessionId: "w1" } as unknown as Browser.windows.Window },
      { lastModified: 1, tab: tab(1, "https://a.com/", { sessionId: "s1" }) },
      { lastModified: 1, tab: tab(2, "https://b.com/") },
    ] as never);

    expect(await findClosedTab("https://a.com/")).toBe("s1");
    expect(await findClosedTab("https://b.com/")).toBeNull();
    expect(await findClosedTab("https://z.com/")).toBeNull();
  });

  it("reopens through the background, and reports failures", async () => {
    const send = vi.spyOn(browser.runtime, "sendMessage");

    send.mockResolvedValueOnce({ ok: true } as never);
    expect(await restoreSession("s1")).toBe(true);
    send.mockResolvedValueOnce(undefined);
    expect(await restoreSession("s1")).toBe(false);
    send.mockRejectedValueOnce(new Error("no background"));
    expect(await restoreSession("s1")).toBe(false);
    expect(send).toHaveBeenCalledWith({ type: "restore-session", sessionId: "s1" });
  });

  it("watches the closed list until stopped", async () => {
    const onChanged = fakeEvent<[]>();
    const callback = vi.fn();

    vi.spyOn(browser.sessions, "onChanged", "get").mockReturnValue(onChanged as unknown as typeof browser.sessions.onChanged);

    const stop = watchClosed(callback);

    await onChanged.trigger();
    stop();
    await onChanged.trigger();
    expect(callback).toHaveBeenCalledTimes(1);
  });
});

describe("service details", () => {
  it("shows each tab's own details: its address, record, visit, sleep state and reminder", async () => {
    const now = Date.now();
    const tabs = [
      tab(0, "https://zero.com/", { lastAccessed: now - HOUR }),
      tab(1, "https://a.com/", { discarded: undefined }),
      tab(2, "", { lastAccessed: now - 2 * HOUR }),
    ];

    vi.spyOn(browser.tabs, "query").mockImplementation(async query => (query.active ? [] : tabs));
    await browser.storage.local.set({ tabs: { 1: { url: "https://a.com/", index: 0, openedAt: now - 3 * HOUR, estimated: false, visits: 4, lastVisitedAt: now - HOUR } } });
    await browser.alarms.create("tick", { periodInMinutes: 1 });
    await browser.alarms.create("remind:2", { when: now + HOUR });

    const snapshot = await loadSnapshot();

    expect(snapshot.tabs.map(entry => entry.id)).toEqual([0, 1, 2]);
    expect(snapshot.tabs[0]?.reminderAt).toBeNull();
    expect(snapshot.tabs[1]).toEqual(expect.objectContaining({ lastVisitedAt: now - HOUR, discarded: false, url: "https://a.com/" }));
    expect(snapshot.tabs[2]).toEqual(expect.objectContaining({ url: "", estimated: true, openedAt: now - 2 * HOUR, reminderAt: now + HOUR }));
  });

  it("hides private tabs when there is no current tab, and asks for the current tab of the current window", async () => {
    const query = vi.spyOn(browser.tabs, "query").mockImplementation(async options => (options.active ? [] : [tab(1, "https://a.com/", { incognito: true }), tab(2, "https://b.com/")]));

    expect((await loadSnapshot()).tabs.map(entry => entry.id)).toEqual([2]);
    expect(query).toHaveBeenCalledWith({ active: true, currentWindow: true });
  });

  it("refreshes for each kind of change a tab can have, and for no other", async () => {
    const callback = vi.fn();

    for (const name of ["onMoved", "onAttached", "onDetached"] as const) {
      vi.spyOn(browser.tabs, name, "get").mockReturnValue(fakeEvent<[]>() as never);
    }

    watchTabs(callback);

    for (const key of ["url", "title", "favIconUrl", "audible", "discarded", "pinned"]) {
      callback.mockClear();
      await fakeBrowser.tabs.onUpdated.trigger(1, { [key]: key === "url" ? "x" : true } as never, tab(1, ""));
      expect(callback, key).toHaveBeenCalledTimes(1);
    }

    callback.mockClear();
    await fakeBrowser.tabs.onUpdated.trigger(1, { status: "complete" }, tab(1, ""));
    expect(callback).not.toHaveBeenCalled();
  });

  it("reads orphans as an empty list when everything is read and none were saved", async () => {
    expect((await readAll()).orphans).toEqual([]);
  });

  it("keeps daily tasks apart by name", async () => {
    expect(await claimDaily("a", "2026-01-01")).toBe(true);
    expect(await claimDaily("b", "2026-01-01")).toBe(true);
    expect(await claimDaily("a", "2026-01-01")).toBe(false);
    expect((await browser.storage.session.get("daily:a"))["daily:a"]).toBe("2026-01-01");
  });

  it("lists closed tabs asking for no more than 25, and finds tabs among the last 10", async () => {
    const closedAt = 1_797_000_000_000;
    const get = vi.spyOn(browser.sessions, "getRecentlyClosed").mockResolvedValue([{ lastModified: closedAt, tab: tab(1, "https://a.com/", { sessionId: "s1" }) }] as never);

    expect((await loadClosed())[0]).toEqual(expect.objectContaining({ openFor: null }));
    expect(get).toHaveBeenCalledWith({ maxResults: 25 });

    get.mockResolvedValue([{ lastModified: 1, window: { sessionId: "w" } as unknown as Browser.windows.Window }, { lastModified: 1, tab: tab(1, "https://a.com/", { sessionId: "s1" }) }] as never);
    expect(await findClosedTab("https://a.com/")).toBe("s1");
    expect(get).toHaveBeenLastCalledWith({ maxResults: 10 });
  });
});
