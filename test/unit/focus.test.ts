import type { TFocus } from "../../src/lib/types/activity.type.ts";

import { beforeEach, describe, expect, it, vi } from "vitest";
import { browser } from "wxt/browser";
import { fakeBrowser } from "wxt/testing/fake-browser";

import { DEFAULT_SETTINGS } from "../../src/lib/constants/settings.constant.ts";
import { DAY, HOUR, MINUTE, SECOND } from "../../src/lib/constants/time.constant.ts";
import { toDayKey } from "../../src/lib/helpers/date.helper.ts";
import {
  addDayTime,
  addSiteTime,
  addStretch,
  getStretchEnd,
  getTimeToday,
  isWorthRecording,
  parseFocus,
  parseTimeline,
  splitByDay,
  withRunning,
} from "../../src/lib/helpers/focus.helper.ts";
import { settled } from "../../src/lib/services/background.service.ts";
import { findFront, notePeak, onFocus, startFocus, updateFocus } from "../../src/lib/services/focus.service.ts";
import { clearActivity, pruneDaily, pruneHistory } from "../../src/lib/services/history.service.ts";
import { forgetSettings, writeSettings } from "../../src/lib/services/settings.service.ts";
import { claimDaily, readAll, readDays, readFocus, readStretchData, readTimeline } from "../../src/lib/services/storage.service.ts";
import { fakeEvent } from "./fake-event.ts";
import { browserTab as tab } from "./fakes.ts";



// Noon, so a few hours either way stays on the same day.
const NOON = new Date(2026, 5, 15, 12).getTime();
const TODAY = toDayKey(NOON);
const focus = (extra: Partial<TFocus> = {}): TFocus => ({ tabId: 1, windowId: 1, host: "a.com", startedAt: NOON - HOUR, seenAt: NOON - 10 * SECOND, ...extra });

describe("focus helpers", () => {
  it("splits a stretch at each midnight it crosses", () => {
    expect(splitByDay(NOON, NOON + HOUR)).toEqual([{ day: TODAY, start: NOON, end: NOON + HOUR }]);

    const midnight = new Date(2026, 5, 16).getTime();

    expect(splitByDay(midnight - HOUR, midnight + 2 * HOUR)).toEqual([
      { day: TODAY, start: midnight - HOUR, end: midnight },
      { day: "2026-06-16", start: midnight, end: midnight + 2 * HOUR },
    ]);
    expect(splitByDay(NOON, NOON)).toEqual([]);
  });

  it("merges a stretch that continues the last one, and appends any other", () => {
    expect(addStretch([], "a.com", 0, 10)).toEqual([["a.com", 0, 10]]);
    expect(addStretch([["a.com", 0, 10]], "a.com", 12, 20)).toEqual([["a.com", 0, 20]]);
    expect(addStretch([["a.com", 0, 10]], "a.com", 10 + 6 * SECOND, 20 * SECOND)).toHaveLength(2);
    expect(addStretch([["a.com", 0, 10]], "b.com", 11, 20)).toEqual([["a.com", 0, 10], ["b.com", 11, 20]]);
  });

  it("adds time to days and sites", () => {
    const days = { [TODAY]: { opened: 1, visits: 2 } };

    addDayTime(days, TODAY, 5);
    addDayTime(days, TODAY, 5);
    addDayTime(days, "2026-01-01", 3);
    expect(days).toEqual({ [TODAY]: { opened: 1, visits: 2, time: 10 }, "2026-01-01": { opened: 0, visits: 0, time: 3 } });

    const site = addSiteTime(null, "a.com", TODAY, 5, NOON);

    expect(site).toEqual({ host: "a.com", opened: 0, visits: 0, lastSeenAt: NOON, favicon: null, time: 5, days: { [TODAY]: { opened: 0, visits: 0, time: 5 } } });
    expect(addSiteTime(site, "a.com", TODAY, 5, NOON + 1).time).toBe(10);
    expect(site.time).toBe(5);
  });

  it("ends a stretch now, when the site was last seen after a long silence, or when the computer went idle", () => {
    expect(getStretchEnd(focus(), NOON)).toBe(NOON);
    expect(getStretchEnd(focus({ seenAt: NOON - 10 * MINUTE }), NOON)).toBe(NOON - 10 * MINUTE);
    expect(getStretchEnd(focus(), NOON, NOON - 5 * MINUTE)).toBe(NOON - 5 * MINUTE);
    expect(getStretchEnd(focus({ startedAt: NOON - MINUTE }), NOON, NOON - 5 * MINUTE)).toBe(NOON - MINUTE);
    expect(isWorthRecording(0, SECOND)).toBe(true);
    expect(isWorthRecording(0, SECOND - 1)).toBe(false);
  });

  it("reads stored focus and timelines, dropping malformed ones", () => {
    expect(parseFocus(focus())).toEqual(focus());
    expect(parseFocus(null)).toBeNull();
    expect(parseFocus({ ...focus(), host: 1 })).toBeNull();
    expect(parseTimeline("nope")).toEqual([]);
    expect(parseTimeline([["a.com", 1, 2], ["b.com", 3], ["c.com", 5, 4], [1, 1, 2], ["d.com", "1", 2], ["e.com", 1, "2"], "x"])).toEqual([["a.com", 1, 2]]);
  });

  it("counts today's time on a site, with the stretch still running", () => {
    const site = { host: "a.com", opened: 0, visits: 0, lastSeenAt: 0, favicon: null, days: { [TODAY]: { opened: 0, visits: 0, time: 10 * MINUTE } } };

    expect(getTimeToday("a.com", site, null, NOON)).toBe(10 * MINUTE);
    expect(getTimeToday("a.com", site, focus(), NOON)).toBe(70 * MINUTE);
    expect(getTimeToday("b.com", null, focus(), NOON)).toBe(0);
    expect(getTimeToday("a.com", null, focus(), NOON)).toBe(HOUR);
    // A stretch running since yesterday only counts from midnight.
    expect(getTimeToday("a.com", null, focus({ startedAt: NOON - DAY }), NOON)).toBe(12 * HOUR);
  });
});

describe("withRunning", () => {
  const site = { host: "a.com", opened: 1, visits: 1, lastSeenAt: 0, favicon: null, time: HOUR, days: { [TODAY]: { opened: 1, visits: 1, time: HOUR } } };
  const data = { activity: { [TODAY]: { opened: 1, visits: 1, time: HOUR } }, sites: [site], timelines: { [TODAY]: [["a.com", NOON - 3 * HOUR, NOON - 2 * HOUR]] as Array<[string, number, number]> } };

  it("leaves the activity alone when nothing is running", () => {
    expect(withRunning(data, null, NOON)).toBe(data);
    expect(withRunning(data, focus({ startedAt: NOON }), NOON)).toBe(data);
  });

  it("counts the running stretch in the day, the site and the timeline", () => {
    const other = { ...site, host: "z.com" };
    const live = withRunning({ ...data, sites: [other, site] }, focus({ startedAt: NOON - 10 * MINUTE, seenAt: NOON }), NOON);

    expect(live.activity[TODAY]?.time).toBe(HOUR + 10 * MINUTE);
    expect(live.sites[0]).toBe(other);
    expect(live.sites[1]?.days[TODAY]?.time).toBe(HOUR + 10 * MINUTE);
    expect(live.timelines[TODAY]).toEqual([["a.com", NOON - 3 * HOUR, NOON - 2 * HOUR], ["a.com", NOON - 10 * MINUTE, NOON]]);
    expect(data.activity[TODAY]?.time).toBe(HOUR);
  });

  it("adds a site never seen before, and days the stretch reaches", () => {
    const live = withRunning({ activity: {}, sites: [site], timelines: {} }, focus({ host: "b.com", startedAt: NOON - DAY / 2 - HOUR, seenAt: NOON }), NOON);

    expect(live.sites.map(entry => entry.host)).toEqual(["a.com", "b.com"]);
    expect(Object.keys(live.timelines).sort()).toEqual([toDayKey(NOON - DAY), TODAY]);
  });
});

describe("focus service", () => {
  let idleState = "active";
  let onIdle = fakeEvent<[string]>();

  beforeEach(() => {
    idleState = "active";
    onIdle = fakeEvent<[string]>();
    forgetSettings();
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    vi.spyOn(browser.idle, "queryState").mockImplementation((async () => idleState) as never);
    vi.spyOn(browser.idle, "setDetectionInterval").mockImplementation(() => undefined);
    vi.spyOn(browser.idle.onStateChanged, "addListener").mockImplementation(onIdle.addListener as never);
  });

  function front(windowExtra = {}, tabExtra = {}): void {
    vi.spyOn(browser.windows, "getLastFocused").mockResolvedValue({ id: 1, focused: true, incognito: false, alwaysOnTop: false, ...windowExtra } as never);
    vi.spyOn(browser.tabs, "query").mockImplementation((async (query: { active?: boolean }) => (query.active ? [tab(7, "https://www.a.com/x", { active: true, ...tabExtra })] : [tab(7, "https://a.com/"), tab(8, "", { incognito: true })])) as never);
  }

  it("finds the website in front of the user", async () => {
    front();
    expect(await findFront(DEFAULT_SETTINGS)).toEqual({ tabId: 7, windowId: 1, host: "a.com" });
    expect(browser.idle.queryState).toHaveBeenCalledWith(300);
  });

  it("finds nothing in front when the browser is not focused, private, empty, not on a website or idle", async () => {
    vi.spyOn(browser.windows, "getLastFocused").mockRejectedValueOnce(new Error("no window"));
    expect(await findFront(DEFAULT_SETTINGS)).toBeNull();

    front({ focused: false });
    expect(await findFront(DEFAULT_SETTINGS)).toBeNull();
    front({ incognito: true });
    expect(await findFront(DEFAULT_SETTINGS)).toBeNull();
    front({ id: undefined });
    expect(await findFront(DEFAULT_SETTINGS)).toBeNull();
    front({}, { url: "edge://settings" });
    expect(await findFront(DEFAULT_SETTINGS)).toBeNull();
    front({}, { id: undefined });
    expect(await findFront(DEFAULT_SETTINGS)).toBeNull();
    front({}, { incognito: true });
    expect(await findFront(DEFAULT_SETTINGS)).toBeNull();

    vi.spyOn(browser.windows, "getLastFocused").mockResolvedValue({ id: 1, focused: true, incognito: false } as never);
    vi.spyOn(browser.tabs, "query").mockResolvedValue([] as never);
    expect(await findFront(DEFAULT_SETTINGS)).toBeNull();

    front();
    idleState = "idle";
    expect(await findFront(DEFAULT_SETTINGS)).toBeNull();
  });

  it("keeps counting a tab playing sound while idle, when allowed", async () => {
    front({}, { audible: true });
    idleState = "idle";
    expect(await findFront(DEFAULT_SETTINGS)).not.toBeNull();
    expect(await findFront({ ...DEFAULT_SETTINGS, countAudible: false })).toBeNull();
  });

  it("starts a stretch, keeps it going, and records it when the site changes", async () => {
    front();
    const listener = vi.fn(async () => undefined);

    onFocus(listener);
    await updateFocus(NOON);
    expect(await readFocus()).toEqual({ tabId: 7, windowId: 1, host: "a.com", startedAt: NOON, seenAt: NOON });
    expect(listener).toHaveBeenCalledWith(expect.objectContaining({ host: "a.com" }), NOON);

    await updateFocus(NOON + MINUTE);
    expect(await readFocus()).toEqual(expect.objectContaining({ startedAt: NOON, seenAt: NOON + MINUTE }));

    front({}, { url: "https://b.com/" });
    await updateFocus(NOON + 2 * MINUTE);

    const data = await readAll();

    expect(data.activity[TODAY]?.time).toBe(2 * MINUTE);
    expect(data.sites.find(site => site.host === "a.com")?.days[TODAY]?.time).toBe(2 * MINUTE);
    expect(await readTimeline(TODAY)).toEqual([["a.com", NOON, NOON + 2 * MINUTE]]);
    expect(await readFocus()).toEqual(expect.objectContaining({ host: "b.com", startedAt: NOON + 2 * MINUTE }));
  });

  it("does not count a long silence, and ends a stretch when the computer went idle", async () => {
    front();
    await updateFocus(NOON);
    await updateFocus(NOON + 20 * MINUTE);
    expect(await readTimeline(TODAY)).toEqual([]);
    expect(await readFocus()).toEqual(expect.objectContaining({ startedAt: NOON + 20 * MINUTE }));

    // Nothing was recorded for the silent stretch, which was too short to count.
    await browser.storage.local.set({ focus: focus({ startedAt: NOON - HOUR, seenAt: NOON - 30 * MINUTE }) });
    await updateFocus(NOON);
    expect(await readTimeline(TODAY)).toEqual([["a.com", NOON - HOUR, NOON - 30 * MINUTE]]);

    idleState = "idle";
    await browser.storage.local.set({ focus: focus({ startedAt: NOON - 10 * MINUTE, seenAt: NOON - 30 * SECOND }) });
    await updateFocus(NOON, NOON - 5 * MINUTE);
    expect(await readFocus()).toBeNull();
    expect((await readTimeline(TODAY)).at(-1)).toEqual(["a.com", NOON - 10 * MINUTE, NOON - 5 * MINUTE]);
  });

  it("notes the most tabs open at once each day", async () => {
    vi.spyOn(browser.tabs, "query").mockResolvedValue([tab(1, ""), tab(2, ""), tab(3, "", { incognito: true })] as never);
    await notePeak(NOON);
    expect((await readDays())[TODAY]?.peak).toBe(2);

    await browser.storage.local.set({ activity: { [TODAY]: { opened: 1, visits: 0, peak: 5 } } });
    await notePeak(NOON);
    expect((await readDays())[TODAY]?.peak).toBe(5);
  });

  it("follows tabs, windows, idle, the regular check and the settings once started", async () => {
    front();
    startFocus();
    await settled();
    expect(await browser.alarms.get("tick")).toBeDefined();
    expect(browser.idle.setDetectionInterval).toHaveBeenCalledWith(300);
    expect(await readFocus()).toEqual(expect.objectContaining({ host: "a.com" }));

    const update = vi.spyOn(browser.windows, "getLastFocused");

    update.mockClear();
    await fakeBrowser.tabs.onActivated.trigger({ tabId: 7, windowId: 1 });
    await fakeBrowser.windows.onFocusChanged.trigger(1);
    await fakeBrowser.tabs.onUpdated.trigger(7, { url: "https://b.com/" }, tab(7, "https://b.com/", { active: true }));
    await fakeBrowser.tabs.onUpdated.trigger(7, { audible: true }, tab(7, "https://b.com/", { active: true }));
    await fakeBrowser.tabs.onUpdated.trigger(7, { title: "x" }, tab(7, "https://b.com/", { active: true }));
    await fakeBrowser.tabs.onUpdated.trigger(8, { url: "https://c.com/" }, tab(8, "https://c.com/"));
    await settled();
    expect(update).toHaveBeenCalledTimes(4);

    idleState = "idle";
    await onIdle.trigger("idle");
    await settled();
    expect(await readFocus()).toBeNull();

    idleState = "active";
    await onIdle.trigger("active");
    await fakeBrowser.alarms.onAlarm.trigger({ name: "other" } as never);
    await fakeBrowser.alarms.onAlarm.trigger({ name: "tick" } as never);
    await settled();
    expect(await readFocus()).toEqual(expect.objectContaining({ host: "a.com" }));

    await writeSettings({ ...DEFAULT_SETTINGS, idleAfter: MINUTE });
    await vi.waitFor(() => expect(browser.idle.setDetectionInterval).toHaveBeenLastCalledWith(60));

    // A schedule that already exists is kept.
    const create = vi.spyOn(browser.alarms, "create");

    startFocus();
    await settled();
    expect(create).not.toHaveBeenCalled();
  });
});

describe("history service", () => {
  beforeEach(() => {
    forgetSettings();
  });

  it("drops timelines older than the settings keep", async () => {
    const old = toDayKey(NOON - 40 * DAY);
    const recent = toDayKey(NOON - 10 * DAY);

    await browser.storage.local.set({ [`timeline:${old}`]: [["a.com", 1, 2]], [`timeline:${recent}`]: [["a.com", 1, 2]] });
    await pruneHistory(NOON);
    expect(Object.keys((await readAll()).timelines)).toEqual([recent]);

    await writeSettings({ ...DEFAULT_SETTINGS, timelineDays: 7 });
    forgetSettings();
    await pruneHistory(NOON);
    expect((await readAll()).timelines).toEqual({});
  });

  it("drops old history once a day per browser session", async () => {
    const old = toDayKey(NOON - 40 * DAY);

    await browser.storage.local.set({ [`timeline:${old}`]: [["a.com", 1, 2]] });
    await pruneDaily(NOON);
    expect((await readAll()).timelines).toEqual({});

    await browser.storage.local.set({ [`timeline:${old}`]: [["a.com", 1, 2]] });
    await pruneDaily(NOON);
    expect(Object.keys((await readAll()).timelines)).toEqual([old]);
  });

  it("runs daily tasks every time without session storage", async () => {
    const local = browser.storage.local;

    vi.spyOn(browser, "storage", "get").mockReturnValue({ local } as typeof browser.storage);
    expect(await claimDaily("x", TODAY)).toBe(true);
    expect(await claimDaily("x", TODAY)).toBe(true);
  });

  it("clears timelines and the running stretch with the activity", async () => {
    await browser.storage.local.set({ [`timeline:${TODAY}`]: [["a.com", 1, 2]], limitsReached: { "a.com": TODAY }, focus: focus() });
    await clearActivity();

    const data = await browser.storage.local.get(null);

    expect(data).toEqual({});
  });

  it("reads what recording a stretch needs", async () => {
    await browser.storage.local.set({ "activity": { [TODAY]: { opened: 1, visits: 0 } }, "site:a.com": { host: "a.com" }, [`timeline:${TODAY}`]: [["a.com", 1, 2]] });

    expect(await readStretchData("a.com", [TODAY, "2026-06-16"])).toEqual({
      activity: { [TODAY]: { opened: 1, visits: 0 } },
      site: { host: "a.com" },
      timelines: { [TODAY]: [["a.com", 1, 2]], "2026-06-16": [] },
    });
  });
});

describe("focus service details", () => {
  let idleState = "active";
  let onIdle = fakeEvent<[string]>();

  beforeEach(() => {
    idleState = "active";
    onIdle = fakeEvent<[string]>();
    forgetSettings();
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    vi.spyOn(browser.idle, "queryState").mockImplementation((async () => idleState) as never);
    vi.spyOn(browser.idle, "setDetectionInterval").mockImplementation(() => undefined);
    vi.spyOn(browser.idle.onStateChanged, "addListener").mockImplementation(onIdle.addListener as never);
  });

  function front(tabExtra = {}, id = 7): void {
    vi.spyOn(browser.windows, "getLastFocused").mockResolvedValue({ id: 1, focused: true, incognito: false, alwaysOnTop: false } as never);
    vi.spyOn(browser.tabs, "query").mockImplementation((async (query: { active?: boolean }) => (query.active ? [tab(id, "https://a.com/", { active: true, ...tabExtra })] : [tab(id, "https://a.com/")])) as never);
  }

  it("does not record a stretch shorter than a second, and keeps other days' activity", async () => {
    front({ url: "https://b.com/" });
    await browser.storage.local.set({ focus: focus({ tabId: 7, startedAt: NOON - 500, seenAt: NOON }), activity: { "2020-01-01": { opened: 3, visits: 0 } } });
    await updateFocus(NOON);
    expect(await readTimeline(TODAY)).toEqual([]);
    expect((await readDays())["2020-01-01"]).toEqual({ opened: 3, visits: 0 });

    await browser.storage.local.set({ focus: focus({ tabId: 7, startedAt: NOON - 5 * MINUTE, seenAt: NOON }) });
    await updateFocus(NOON);
    expect((await readDays())["2020-01-01"]).toEqual({ opened: 3, visits: 0 });
    expect((await readDays())[TODAY]?.time).toBe(5 * MINUTE);
  });

  it("starts a new stretch when the tab or the site in front changes", async () => {
    front({}, 7);
    await browser.storage.local.set({ focus: focus({ tabId: 7, host: "z.com", startedAt: NOON - 5 * MINUTE, seenAt: NOON }) });
    await updateFocus(NOON);
    expect(await readTimeline(TODAY)).toEqual([["z.com", NOON - 5 * MINUTE, NOON]]);
    expect(await readFocus()).toEqual(expect.objectContaining({ host: "a.com", startedAt: NOON }));

    await browser.storage.local.clear();
    await browser.storage.local.set({ focus: focus({ tabId: 1, host: "a.com", startedAt: NOON - 5 * MINUTE, seenAt: NOON }) });
    await updateFocus(NOON);
    expect(await readTimeline(TODAY)).toEqual([["a.com", NOON - 5 * MINUTE, NOON]]);
    expect(await readFocus()).toEqual(expect.objectContaining({ tabId: 7, startedAt: NOON }));
  });

  it("records the time up to the last sighting when the background was silent, and starts again", async () => {
    front({}, 7);
    await browser.storage.local.set({ focus: focus({ tabId: 7, startedAt: NOON - HOUR, seenAt: NOON - 30 * MINUTE }) });
    await updateFocus(NOON);
    expect(await readTimeline(TODAY)).toEqual([["a.com", NOON - HOUR, NOON - 30 * MINUTE]]);
    expect(await readFocus()).toEqual(expect.objectContaining({ startedAt: NOON }));
  });

  it("notes the peak with the day's other counts, and writes only a new high", async () => {
    vi.spyOn(browser.tabs, "query").mockResolvedValue([tab(1, ""), tab(2, "")] as never);
    await notePeak(NOON);
    expect((await readDays())[TODAY]).toEqual({ opened: 0, visits: 0, peak: 2 });

    const set = vi.spyOn(browser.storage.local, "set");

    await notePeak(NOON);
    expect(set).not.toHaveBeenCalled();
  });

  it("ends the stretch when the computer went idle, at the moment it stopped being used, and not when active", async () => {
    vi.spyOn(Date, "now").mockReturnValue(NOON);
    front();
    startFocus();
    await settled();
    await browser.storage.local.set({ focus: focus({ tabId: 7, startedAt: NOON - 20 * MINUTE, seenAt: NOON - 30 * SECOND }) });

    idleState = "idle";
    await onIdle.trigger("idle");
    await settled();
    expect(await readTimeline(TODAY)).toEqual([["a.com", NOON - 20 * MINUTE, NOON - 5 * MINUTE]]);

    await browser.storage.local.clear();
    idleState = "active";
    await browser.storage.local.set({ focus: focus({ tabId: 7, startedAt: NOON - 20 * MINUTE, seenAt: NOON - 30 * SECOND }) });
    await onIdle.trigger("active");
    await settled();
    expect(await readTimeline(TODAY)).toEqual([]);
    expect(await readFocus()).toEqual(expect.objectContaining({ startedAt: NOON - 20 * MINUTE, seenAt: NOON }));
  });

  it("ends a stretch now, not when the computer went idle, when the site changed while it was active", async () => {
    vi.spyOn(Date, "now").mockReturnValue(NOON);
    front({ url: "https://b.com/" });
    startFocus();
    await settled();
    await browser.storage.local.set({ focus: focus({ tabId: 7, startedAt: NOON - 20 * MINUTE, seenAt: NOON - 30 * SECOND }) });
    await onIdle.trigger("active");
    await settled();
    expect(await readTimeline(TODAY)).toEqual([["a.com", NOON - 20 * MINUTE, NOON]]);
  });

  it("schedules a one-minute check, and runs the whole check on that alarm only", async () => {
    front();
    startFocus();
    await settled();
    expect((await browser.alarms.get("tick"))?.periodInMinutes).toBe(1);

    const lastFocused = vi.spyOn(browser.windows, "getLastFocused");

    await browser.storage.local.clear();
    lastFocused.mockClear();
    await fakeBrowser.alarms.onAlarm.trigger({ name: "other" } as never);
    await settled();
    expect(lastFocused).not.toHaveBeenCalled();

    vi.spyOn(browser.tabs, "query").mockImplementation((async (query: { active?: boolean }) => (query.active ? [tab(7, "https://a.com/", { active: true })] : [tab(7, "https://a.com/"), tab(8, "")])) as never);
    await fakeBrowser.alarms.onAlarm.trigger({ name: "tick" } as never);
    await settled();
    expect(await readFocus()).toEqual(expect.objectContaining({ host: "a.com" }));
    expect((await readDays())[toDayKey(Date.now())]?.peak).toBe(2);
  });
});

describe("history service details", () => {
  beforeEach(() => {
    forgetSettings();
  });

  it("writes nothing when there is nothing old to drop, and prunes with the daily mark", async () => {
    await browser.storage.local.set({ "activity": { [TODAY]: { opened: 1, visits: 0 } }, "site:a.com": { host: "a.com", opened: 1, visits: 0, lastSeenAt: 0, favicon: null, days: { [TODAY]: { opened: 1, visits: 0 } } } });

    const set = vi.spyOn(browser.storage.local, "set");

    await pruneHistory(NOON);
    expect(set).not.toHaveBeenCalled();

    await pruneDaily(NOON);
    expect((await browser.storage.session.get("daily:prune"))["daily:prune"]).toBe(TODAY);
  });

  it("keeps the timeline of the oldest day the settings keep", async () => {
    const oldest = toDayKey(NOON - 29 * DAY);

    await browser.storage.local.set({ [`timeline:${oldest}`]: [["a.com", 1, 2]] });
    await pruneHistory(NOON);
    expect(Object.keys((await readAll()).timelines)).toEqual([oldest]);
  });
});
