import type { Browser } from "wxt/browser";

import { beforeEach, describe, expect, it, vi } from "vitest";
import { browser } from "wxt/browser";
import { fakeBrowser } from "wxt/testing/fake-browser";

import { toDayKey } from "../../src/lib/helpers/date.helper.ts";
import { settled } from "../../src/lib/services/background.service.ts";
import { startTracker } from "../../src/lib/services/tracker.service.ts";
import { fakeEvent } from "./fake-event.ts";
import { browserTab as tab } from "./fakes.ts";



const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;

type TStored = Record<string, any>;

const stored = async (): Promise<TStored> => browser.storage.local.get(null);


/**
 * @param root0
 * @param root0.newSession
 * @description
 * Start the tracker, within a session that started a while ago unless told otherwise
 */
async function start({ newSession = false } = {}): Promise<void> {
  if (!newSession) {
    await browser.storage.session.set({ sessionStartedAt: Date.now() - 10 * MINUTE });
  }

  startTracker();
  await settled();
}

async function send(message: unknown): Promise<unknown> {
  return new Promise((resolve) => {
    void fakeBrowser.runtime.onMessage.trigger(message, {}, resolve);
  });
}

// The fake browser does not implement tab replacement. A new one per test keeps listeners from piling up.
let onReplaced = fakeEvent<[number, number]>();

describe("startTracker", () => {
  beforeEach(() => {
    onReplaced = fakeEvent<[number, number]>();
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    vi.spyOn(browser.tabs, "onReplaced", "get").mockReturnValue(onReplaced as unknown as typeof browser.tabs.onReplaced);
  });

  describe("on start", () => {
    it("estimates the tabs that were already open", async () => {
      await fakeBrowser.tabs.create({ url: "https://a.com/" });
      await start({ newSession: true });

      const { tabs } = await stored();

      expect(Object.values(tabs)).toContainEqual(expect.objectContaining({ url: "https://a.com/", estimated: true }));
    });

    it("keeps the records of a running session as they are", async () => {
      const created = await fakeBrowser.tabs.create({ url: "https://a.com/" });
      const record = { url: "https://a.com/", index: created.index, openedAt: 1000, estimated: false, visits: 2, lastVisitedAt: null };

      await browser.storage.local.set({ tabs: { [created.id!]: record } });
      await start();

      expect((await stored()).tabs).toEqual({ [created.id!]: record });
    });

    it("drops history older than a year when a browser session starts", async () => {
      const today = toDayKey(Date.now());
      const old = "2000-01-01";

      await browser.storage.local.set({
        "activity": { [old]: { opened: 1, visits: 1 }, [today]: { opened: 2, visits: 0 } },
        "site:old.com": { host: "old.com", opened: 1, visits: 0, lastSeenAt: 0, favicon: null, days: { [old]: { opened: 1, visits: 0 } } },
        "site:mixed.com": { host: "mixed.com", opened: 2, visits: 0, lastSeenAt: 0, favicon: null, days: { [old]: { opened: 1, visits: 0 }, [today]: { opened: 1, visits: 0 } } },
        "site:new.com": { host: "new.com", opened: 1, visits: 0, lastSeenAt: 0, favicon: null, days: { [today]: { opened: 1, visits: 0 } } },
      });
      await start({ newSession: true });

      const data = await stored();

      expect(Object.keys(data.activity)).toEqual([today]);
      expect(data["site:old.com"]).toBeUndefined();
      expect(Object.keys(data["site:mixed.com"].days)).toEqual([today]);
      expect(Object.keys(data["site:new.com"].days)).toEqual([today]);
    });
  });

  it("forgets tabs closed too long ago on every start", async () => {
    const now = Date.now();
    const closed = (closedAt: number) => ({ url: "https://a.com/", index: 0, openedAt: 0, estimated: false, visits: 0, lastVisitedAt: null, closedAt });

    await browser.storage.local.set({ closed: [closed(now - HOUR), closed(now - 25 * HOUR)] });
    await start();

    expect((await stored()).closed).toEqual([closed(now - HOUR)]);
  });

  it("tries reading the session again after it failed", async () => {
    await browser.storage.session.set({ sessionStartedAt: Date.now() - 10 * MINUTE });
    vi.spyOn(browser.storage.session, "get").mockRejectedValueOnce(new Error("session storage is gone"));
    startTracker();
    await settled();

    expect(console.error).toHaveBeenCalledWith("[TabTime] reconcile failed:", expect.any(Error));

    await browser.storage.local.set({ tabs: { 1: { url: "https://a.com/", index: 0, openedAt: 5, estimated: false, visits: 0, lastVisitedAt: null } } });
    await fakeBrowser.tabs.onActivated.trigger({ tabId: 1, windowId: 1 });
    await settled();

    expect((await stored()).tabs[1].visits).toBe(1);
  });

  describe("when a tab is created", () => {
    it("records it and counts an open of its site, with the site's icon", async () => {
      await start();
      await fakeBrowser.tabs.onCreated.trigger(tab(7, "https://www.github.com/x", { favIconUrl: "https://github.com/favicon.ico" }));
      await settled();

      const data = await stored();

      expect(data.tabs[7]).toEqual(expect.objectContaining({ url: "https://www.github.com/x", estimated: false, visits: 0 }));
      expect(data["site:github.com"]).toEqual(expect.objectContaining({ opened: 1, favicon: "https://github.com/favicon.ico" }));
    });

    it("ignores private tabs, tabs without an id and tabs it already knows", async () => {
      await start();
      await browser.storage.local.set({ tabs: { 3: { url: "https://a.com/", index: 0, openedAt: 5, estimated: false, visits: 0, lastVisitedAt: null } } });

      await fakeBrowser.tabs.onCreated.trigger(tab(8, "https://a.com/", { incognito: true }));
      await fakeBrowser.tabs.onCreated.trigger(tab(-1, "https://a.com/"));
      await fakeBrowser.tabs.onCreated.trigger({ ...tab(0, "https://a.com/"), id: undefined });
      await fakeBrowser.tabs.onCreated.trigger(tab(3, "https://b.com/"));
      await settled();

      expect(Object.keys((await stored()).tabs)).toEqual(["3"]);
      expect((await stored()).tabs[3].openedAt).toBe(5);
    });

    it("gives a restored tab its orphaned record back, but not a tab opened from another", async () => {
      await start();
      await browser.storage.local.set({ orphans: [
        { url: "https://a.com/", index: 0, openedAt: 1, estimated: false, visits: 4, lastVisitedAt: null, orphanedAt: Date.now() },
        { url: "https://b.com/", index: 0, openedAt: 2, estimated: false, visits: 0, lastVisitedAt: null, orphanedAt: Date.now() },
      ] });

      await fakeBrowser.tabs.onCreated.trigger(tab(20, "https://a.com/"));
      await fakeBrowser.tabs.onCreated.trigger(tab(21, "https://b.com/", { openerTabId: 20 }));
      await settled();

      const data = await stored();

      expect(data.tabs[20]).toEqual(expect.objectContaining({ openedAt: 1, visits: 4 }));
      expect(data.tabs[21].openedAt).not.toBe(2);
      expect(data.orphans).toHaveLength(1);
    });

    it("records a blank tab, and a navigating tab with no orphan to take", async () => {
      await start();
      await fakeBrowser.tabs.onCreated.trigger(tab(30, ""));
      await fakeBrowser.tabs.onUpdated.trigger(31, { url: "https://n.com/" }, tab(31, "https://n.com/"));
      await settled();

      const data = await stored();

      expect(data.tabs[30].url).toBe("");
      expect(data.tabs[31]).toEqual(expect.objectContaining({ url: "https://n.com/", estimated: true }));
    });

    it("records a tab that is still loading without counting a site", async () => {
      await start();
      await fakeBrowser.tabs.onCreated.trigger(tab(9, "", { pendingUrl: "https://a.com/" }));
      await settled();

      const data = await stored();

      expect(data.tabs[9].url).toBe("");
      expect(data.activity).toBeUndefined();
    });
  });

  describe("when a tab navigates", () => {
    it("follows it and counts an open when it lands on another site", async () => {
      await start();
      await fakeBrowser.tabs.onCreated.trigger(tab(1, "https://a.com/"));
      await fakeBrowser.tabs.onUpdated.trigger(1, { url: "https://a.com/page" }, tab(1, "https://a.com/page"));
      await fakeBrowser.tabs.onUpdated.trigger(1, { url: "https://a.com/page" }, tab(1, "https://a.com/page"));
      await fakeBrowser.tabs.onUpdated.trigger(1, { url: "https://b.com/" }, tab(1, "https://b.com/", { favIconUrl: "https://b.com/icon.png" }));
      await settled();

      const data = await stored();

      expect(data.tabs[1].url).toBe("https://b.com/");
      expect(data["site:a.com"].opened).toBe(1);
      expect(data["site:b.com"]).toEqual(expect.objectContaining({ opened: 1, favicon: "https://b.com/icon.png" }));
    });

    it("lets a restored tab that committed its URL late take back its record", async () => {
      await start();
      await browser.storage.local.set({ orphans: [{ url: "https://a.com/", index: 0, openedAt: 1, estimated: false, visits: 0, lastVisitedAt: null, orphanedAt: Date.now() }] });

      await fakeBrowser.tabs.onUpdated.trigger(4, { url: "https://a.com/" }, tab(4, "https://a.com/"));
      await settled();

      expect((await stored()).tabs[4].openedAt).toBe(1);
    });

    it("estimates an unknown tab, and ignores private ones", async () => {
      await start();
      await fakeBrowser.tabs.onUpdated.trigger(5, { url: "https://c.com/" }, tab(5, "https://c.com/", { openerTabId: 1 }));
      await fakeBrowser.tabs.onUpdated.trigger(6, { url: "https://c.com/" }, tab(6, "https://c.com/", { incognito: true }));
      await settled();

      const data = await stored();

      expect(data.tabs[5]).toEqual(expect.objectContaining({ url: "https://c.com/", estimated: true }));
      expect(data.tabs[6]).toBeUndefined();
    });

    it("keeps the icon of a site up to date", async () => {
      await start();
      await fakeBrowser.tabs.onCreated.trigger(tab(1, "https://a.com/"));
      await fakeBrowser.tabs.onUpdated.trigger(1, { favIconUrl: "https://a.com/1.png" }, tab(1, "https://a.com/"));
      await fakeBrowser.tabs.onUpdated.trigger(1, { favIconUrl: "https://a.com/1.png" }, tab(1, "https://a.com/"));
      await fakeBrowser.tabs.onUpdated.trigger(1, { favIconUrl: "data:image/png;base64,AA" }, tab(1, "https://a.com/"));
      await fakeBrowser.tabs.onUpdated.trigger(2, { favIconUrl: "https://x.com/1.png" }, tab(2, "https://x.com/", { incognito: true }));
      await fakeBrowser.tabs.onUpdated.trigger(3, { favIconUrl: "https://y.com/1.png" }, tab(3, "https://y.com/"));
      await fakeBrowser.tabs.onUpdated.trigger(3, { status: "complete" }, tab(3, "edge://newtab/"));
      await settled();

      const data = await stored();

      expect(data["site:a.com"].favicon).toBe("https://a.com/1.png");
      expect(data["site:x.com"]).toBeUndefined();
      expect(data["site:y.com"]).toBeUndefined();
    });
  });

  describe("when a tab is activated", () => {
    it("counts a visit to the tab and its site", async () => {
      await start();
      await fakeBrowser.tabs.onCreated.trigger(tab(1, "https://a.com/"));
      await fakeBrowser.tabs.onActivated.trigger({ tabId: 1, windowId: 1 });
      await settled();

      const data = await stored();

      expect(data.tabs[1]).toEqual(expect.objectContaining({ visits: 1, lastVisitedAt: expect.any(Number) }));
      expect(data["site:a.com"].visits).toBe(1);
    });

    it("estimates a tab it does not know, and skips tabs that are gone or not websites", async () => {
      await start();
      const known = await fakeBrowser.tabs.create({ url: "edge://settings/" });

      await settled();
      await browser.storage.local.remove("tabs");
      await fakeBrowser.tabs.onActivated.trigger({ tabId: known.id!, windowId: 1 });
      await settled();

      // Real browsers reject for a tab that no longer exists.
      vi.spyOn(browser.tabs, "get").mockRejectedValueOnce(new Error("No tab with id: 9999"));
      await fakeBrowser.tabs.onActivated.trigger({ tabId: 9999, windowId: 1 });
      await settled();
      expect(console.error).not.toHaveBeenCalled();

      const data = await stored();

      expect(data.tabs[known.id!]).toEqual(expect.objectContaining({ estimated: true, visits: 1 }));
      expect(data.tabs[9999]).toBeUndefined();
      expect(data.activity).toBeUndefined();
    });

    it("skips private tabs it does not know", async () => {
      await start();
      vi.spyOn(browser.tabs, "get").mockResolvedValue(tab(60, "https://p.com/", { incognito: true }) as never);
      await fakeBrowser.tabs.onActivated.trigger({ tabId: 60, windowId: 1 });
      await settled();

      expect((await stored()).tabs?.[60]).toBeUndefined();
    });

    it("ignores the activation the browser makes on its own right after starting", async () => {
      await start({ newSession: true });
      await fakeBrowser.tabs.onCreated.trigger(tab(1, "https://a.com/"));
      await fakeBrowser.tabs.onActivated.trigger({ tabId: 1, windowId: 1 });
      await settled();

      expect((await stored()).tabs[1].visits).toBe(0);
    });
  });

  describe("when a tab is closed", () => {
    it("remembers a tab the user closed, and orphans tabs closed with their window", async () => {
      await start();
      await fakeBrowser.tabs.onCreated.trigger(tab(1, "https://a.com/"));
      await fakeBrowser.tabs.onCreated.trigger(tab(2, "https://b.com/"));
      await fakeBrowser.tabs.onRemoved.trigger(1, { windowId: 1, isWindowClosing: false });
      await fakeBrowser.tabs.onRemoved.trigger(2, { windowId: 1, isWindowClosing: true });
      await fakeBrowser.tabs.onRemoved.trigger(3, { windowId: 1, isWindowClosing: false });
      await settled();

      const data = await stored();

      expect(data.tabs).toEqual({});
      expect(data.closed).toEqual([expect.objectContaining({ url: "https://a.com/", closedAt: expect.any(Number) })]);
      expect(data.orphans).toEqual([expect.objectContaining({ url: "https://b.com/" })]);
    });
  });

  describe("when a tab is replaced", () => {
    it("moves the record to the new tab", async () => {
      await start();
      const replacement = await fakeBrowser.tabs.create({ url: "https://b.com/" });

      await settled();
      await browser.storage.local.set({ tabs: { 900: { url: "https://a.com/", index: 0, openedAt: 5, estimated: false, visits: 1, lastVisitedAt: null } } });
      await onReplaced.trigger(replacement.id!, 900);
      await onReplaced.trigger(500, 404);
      await settled();

      const data = await stored();

      expect(data.tabs[900]).toBeUndefined();
      expect(data.tabs[replacement.id!]).toEqual(expect.objectContaining({ url: "https://b.com/", openedAt: 5 }));
      // Once when the new tab was created, and once when the record moved to it from another site.
      expect(data["site:b.com"].opened).toBe(2);
    });

    it("keeps the old URL when the new tab cannot be read", async () => {
      await start();
      await browser.storage.local.set({ tabs: { 1: { url: "https://a.com/", index: 2, openedAt: 5, estimated: false, visits: 0, lastVisitedAt: null } } });
      await onReplaced.trigger(777, 1);
      await settled();

      expect((await stored()).tabs[777]).toEqual(expect.objectContaining({ url: "https://a.com/", index: 2 }));
    });

    it("keeps the old URL when the new tab has none yet", async () => {
      await start();
      await browser.storage.local.set({ tabs: { 1: { url: "https://a.com/", index: 2, openedAt: 5, estimated: false, visits: 0, lastVisitedAt: null } } });
      vi.spyOn(browser.tabs, "get").mockResolvedValue(tab(778, "", { index: 4 }) as never);
      await onReplaced.trigger(778, 1);
      await settled();

      expect((await stored()).tabs[778]).toEqual(expect.objectContaining({ url: "https://a.com/", index: 4 }));
    });
  });

  describe("messages", () => {
    it("ignores messages it does not know", async () => {
      await start();

      expect(await fakeBrowser.runtime.onMessage.trigger({ type: "nope" }, {}, () => undefined)).toEqual([false]);
      expect(await fakeBrowser.runtime.onMessage.trigger({ type: "restore-session" }, {}, () => undefined)).toEqual([false]);
    });

    it("clears the activity history and closed tabs, but keeps open tabs", async () => {
      await start();
      await fakeBrowser.tabs.onCreated.trigger(tab(1, "https://a.com/"));
      await fakeBrowser.tabs.onCreated.trigger(tab(2, "https://b.com/"));
      await fakeBrowser.tabs.onRemoved.trigger(2, { windowId: 1, isWindowClosing: false });
      await settled();
      expect((await stored()).closed).toHaveLength(1);

      expect(await send({ type: "clear-activity" })).toEqual({ ok: true });

      const data = await stored();

      expect(data.activity).toBeUndefined();
      expect(data["site:a.com"]).toBeUndefined();
      expect(data.closed).toBeUndefined();
      expect(data.tabs[1]).toBeDefined();
    });

    it("reopens a closed tab with its age", async () => {
      const closedAt = Date.now() - MINUTE;

      await start();
      await browser.storage.local.set({ closed: [{ url: "https://a.com/", index: 0, openedAt: closedAt - HOUR, estimated: false, visits: 3, lastVisitedAt: null, closedAt }] });
      vi.spyOn(browser.sessions, "getRecentlyClosed").mockResolvedValue([{ lastModified: Math.floor(closedAt / 1000), tab: tab(1, "https://a.com/", { sessionId: "s1" }) }] as never);
      vi.spyOn(browser.sessions, "restore").mockResolvedValue({ lastModified: 0, tab: tab(42, "https://a.com/", { index: 3 }) } as never);

      expect(await send({ type: "restore-session", sessionId: "s1" })).toEqual({ ok: true });

      const data = await stored();

      expect(data.tabs[42]).toEqual(expect.objectContaining({ openedAt: closedAt - HOUR, visits: 3, index: 3 }));
      expect(data.closed).toEqual([]);
    });

    it("reopens windows and unknown tabs without touching the records", async () => {
      await start();
      vi.spyOn(browser.sessions, "getRecentlyClosed").mockResolvedValue([
        { lastModified: 1, window: { id: 1, sessionId: "w1", focused: false, incognito: false, alwaysOnTop: false, tabs: [] } as unknown as Browser.windows.Window },
        { lastModified: 1, tab: tab(2, "https://z.com/", { sessionId: "s2" }) },
      ] as never);
      const restore = vi.spyOn(browser.sessions, "restore").mockResolvedValue({ lastModified: 0 } as never);
      const before = (await stored()).tabs;

      expect(await send({ type: "restore-session", sessionId: "w1" })).toEqual({ ok: true });
      expect(await send({ type: "restore-session", sessionId: "s2" })).toEqual({ ok: true });
      expect(await send({ type: "restore-session", sessionId: "gone" })).toEqual({ ok: true });
      expect(restore).toHaveBeenCalledTimes(3);
      expect((await stored()).tabs).toEqual(before);
    });

    it("reopens tabs closed in bulk where they were, with their ages", async () => {
      await start();
      const other = (await fakeBrowser.windows.create({}))!;
      const record = { openedAt: 5, estimated: false, visits: 2, lastVisitedAt: 9 };
      const message = {
        type: "reopen-tabs",
        tabs: [
          { url: "https://b.com/", windowId: other.id, index: 1, pinned: false, record },
          { url: "https://a.com/", windowId: 99_999, index: 0, pinned: true, record: { ...record, visits: 4 } },
        ],
      };

      expect(await send(message)).toEqual({ ok: true });
      await settled();

      const records = Object.values((await stored()).tabs) as Array<Record<string, unknown>>;

      expect(records).toContainEqual(expect.objectContaining({ url: "https://b.com/", openedAt: 5, visits: 2 }));
      expect(records).toContainEqual(expect.objectContaining({ url: "https://a.com/", openedAt: 5, visits: 4 }));
    });

    it("reports tabs it could not reopen, keeping the ones it did", async () => {
      await start();
      const create = vi.spyOn(browser.tabs, "create");

      create.mockRejectedValue(new Error("not allowed"));
      const tab = { url: "file:///secret", windowId: 1, index: 0, pinned: false, record: { openedAt: 5, estimated: true, visits: 0, lastVisitedAt: null } };

      expect(await send({ type: "reopen-tabs", tabs: [tab] })).toEqual({ ok: false });
      expect(console.error).toHaveBeenCalledWith("[TabTime] reopen-tabs failed:", expect.any(Error));
    });

    it("ignores malformed tabs to reopen", async () => {
      await start();
      const valid = { url: "https://a.com/", windowId: 1, index: 0, pinned: false, record: { openedAt: 5, estimated: false, visits: 0, lastVisitedAt: null } };
      const reply = async (tabs: unknown) => fakeBrowser.runtime.onMessage.trigger({ type: "reopen-tabs", tabs }, {}, () => undefined);

      expect(await reply("nope")).toEqual([false]);
      expect(await reply([{ ...valid, record: null }])).toEqual([false]);
      expect(await reply([{ ...valid, url: 1 }])).toEqual([false]);
      expect(await reply([{ ...valid, windowId: "1" }])).toEqual([false]);
      expect(await reply([{ ...valid, index: "0" }])).toEqual([false]);
      expect(await reply([{ ...valid, pinned: 1 }])).toEqual([false]);
      expect(await reply([{ ...valid, record: { ...valid.record, openedAt: "5" } }])).toEqual([false]);
      expect(await reply([{ ...valid, record: { ...valid.record, estimated: 1 } }])).toEqual([false]);
      expect(await reply([{ ...valid, record: { ...valid.record, visits: "0" } }])).toEqual([false]);
      expect(await reply([{ ...valid, record: { ...valid.record, lastVisitedAt: "9" } }])).toEqual([false]);
      expect(await fakeBrowser.runtime.onMessage.trigger("nope", {}, () => undefined)).toEqual([false]);
    });

    it("keeps a tab and stops the browser from unloading it, then lets it go", async () => {
      await start();
      const update = vi.spyOn(browser.tabs, "update").mockResolvedValue(undefined as never);
      const created = await fakeBrowser.tabs.create({ url: "https://a.com/" });

      await settled();
      expect(await send({ type: "keep", tabId: created.id, kept: true })).toEqual({ ok: true });
      expect((await stored()).tabs[created.id!].kept).toBe(true);
      expect(update).toHaveBeenLastCalledWith(created.id, { autoDiscardable: false });

      expect(await send({ type: "keep", tabId: created.id, kept: false })).toEqual({ ok: true });
      expect((await stored()).tabs[created.id!].kept).toBe(false);
      expect(update).toHaveBeenLastCalledWith(created.id, { autoDiscardable: true });
    });

    it("keeps a tab it has no record of, but never a private one", async () => {
      await start();
      vi.spyOn(browser.tabs, "update").mockRejectedValue(new Error("unsupported"));
      vi.spyOn(browser.tabs, "get").mockImplementation((async (id: number) => tab(id, "https://a.com/", { incognito: id === 2, lastAccessed: 5 })) as never);

      expect(await send({ type: "keep", tabId: 1, kept: true })).toEqual({ ok: true });
      expect((await stored()).tabs[1]).toEqual(expect.objectContaining({ kept: true, estimated: true, openedAt: 5 }));
      expect(await send({ type: "keep", tabId: 2, kept: true })).toEqual({ ok: false });
      expect(await fakeBrowser.runtime.onMessage.trigger({ type: "keep", tabId: "1", kept: true }, {}, () => undefined)).toEqual([false]);
    });

    it("protects kept tabs again when they come back", async () => {
      const update = vi.spyOn(browser.tabs, "update").mockResolvedValue(undefined as never);
      const kept = { url: "https://k.com/", index: 0, openedAt: 1, estimated: false, visits: 0, lastVisitedAt: null, kept: true };

      // After a restart, restored tabs take their records back.
      await fakeBrowser.tabs.create({ url: "https://k.com/" });
      const live = (await browser.tabs.query({})).find(entry => entry.url === "https://k.com/")!;

      await browser.storage.local.set({ tabs: { [live.id!]: kept } });
      await start({ newSession: true });
      expect(update).toHaveBeenCalledWith(live.id, { autoDiscardable: false });

      // A tab of a reopened window takes its orphaned record back.
      update.mockClear();
      await browser.storage.local.set({ orphans: [{ ...kept, url: "https://o.com/", orphanedAt: Date.now() }] });
      await fakeBrowser.tabs.onCreated.trigger(tab(50, "https://o.com/"));
      await settled();
      expect(update).toHaveBeenCalledWith(50, { autoDiscardable: false });

      // A kept tab reopened from the Closed view gets its record back.
      update.mockClear();
      const closedAt = Date.now() - MINUTE;

      await browser.storage.local.set({ closed: [{ ...kept, url: "https://c.com/", closedAt }] });
      vi.spyOn(browser.sessions, "getRecentlyClosed").mockResolvedValue([{ lastModified: Math.floor(closedAt / 1000), tab: tab(1, "https://c.com/", { sessionId: "s1" }) }] as never);
      vi.spyOn(browser.sessions, "restore").mockResolvedValue({ lastModified: 0, tab: tab(60, "https://c.com/") } as never);
      expect(await send({ type: "restore-session", sessionId: "s1" })).toEqual({ ok: true });
      expect(update).toHaveBeenCalledWith(60, { autoDiscardable: false });
    });

    it("reports a failure", async () => {
      await start();
      vi.spyOn(browser.sessions, "getRecentlyClosed").mockRejectedValue(new Error("no sessions"));

      expect(await send({ type: "restore-session", sessionId: "s1" })).toEqual({ ok: false });
      expect(console.error).toHaveBeenCalled();
    });
  });

  it("logs a failing handler and keeps handling the next ones", async () => {
    await start();
    vi.spyOn(browser.storage.local, "get").mockRejectedValueOnce(new Error("storage is gone"));

    await fakeBrowser.tabs.onCreated.trigger(tab(1, "https://a.com/"));
    await fakeBrowser.tabs.onCreated.trigger(tab(2, "https://b.com/"));
    await settled();

    expect(console.error).toHaveBeenCalledWith("[TabTime] tab created failed:", expect.any(Error));
    expect((await stored()).tabs[2]).toBeDefined();
  });
});
