import { beforeEach, describe, expect, it, vi } from "vitest";
import { browser } from "wxt/browser";
import { fakeBrowser } from "wxt/testing/fake-browser";

import { DEFAULT_SETTINGS } from "../../src/lib/constants/settings.constant.ts";
import { DAY, HOUR, MINUTE } from "../../src/lib/constants/time.constant.ts";
import { toDayKey } from "../../src/lib/helpers/date.helper.ts";
import { buildBadge, buildTitle, isOverLimit } from "../../src/lib/helpers/toolbar.helper.ts";
import { en } from "../../src/lib/i18n/messages/en.ts";
import { fr } from "../../src/lib/i18n/messages/fr.ts";
import { settled } from "../../src/lib/services/background.service.ts";
import { onFocus } from "../../src/lib/services/focus.service.ts";
import { forgetSettings, writeLimit, writeSettings } from "../../src/lib/services/settings.service.ts";
import { getAction, refreshToolbar, startToolbar } from "../../src/lib/services/toolbar.service.ts";
import { browserTab as tab, tabRecord } from "./fakes.ts";



vi.mock("../../src/lib/services/focus.service.ts", () => ({ onFocus: vi.fn() }));

const NOW = new Date(2026, 5, 15, 12).getTime();
const base = {
  record: tabRecord("https://a.com/", { openedAt: NOW - 3 * DAY, visits: 4, lastVisitedAt: NOW - HOUR }),
  host: "a.com",
  timeToday: 25 * MINUTE,
  limit: null,
  count: 12,
  tabCap: 0,
  badge: "age" as const,
  now: NOW,
  locale: "en" as const,
  messages: en,
};

describe("toolbar helpers", () => {
  it("tells the tab's age, opening, visits and time today in the tooltip", () => {
    expect(buildTitle(base).split("\n")).toEqual([
      "TabTime",
      "Open for 3d",
      expect.stringMatching(/^Opened /),
      expect.stringMatching(/^Visited 4 times, last today at /),
      "25m on a.com today",
    ]);
    expect(buildTitle({ ...base, record: { ...base.record, estimated: true, visits: 0, lastVisitedAt: null } }).split("\n").slice(1, 4)).toEqual([
      "Open for at least 3d",
      expect.stringMatching(/^Opened before /),
      "Not visited yet",
    ]);
    expect(buildTitle({ ...base, record: { ...base.record, lastVisitedAt: null } })).toContain("Visited 4 times");
    expect(buildTitle({ ...base, limit: HOUR })).toContain("25m on a.com today, of a 1h daily limit");
    expect(buildTitle({ ...base, tabCap: 10 })).toContain("12 tabs open, more than 10");
    expect(buildTitle({ ...base, record: null, host: null })).toBe("TabTime");
    expect(buildTitle({ ...base, locale: "fr", messages: fr }).split("\n")[1]).toBe("Ouvert depuis 3j");
  });

  it("shows the number the settings ask for, or a warning", () => {
    expect(buildBadge(base)).toEqual({ text: "3d", warning: false });
    expect(buildBadge({ ...base, record: null })).toEqual({ text: "", warning: false });
    expect(buildBadge({ ...base, badge: "today" })).toEqual({ text: "25m", warning: false });
    expect(buildBadge({ ...base, badge: "today", host: null })).toEqual({ text: "", warning: false });
    expect(buildBadge({ ...base, badge: "count" })).toEqual({ text: "12", warning: false });
    expect(buildBadge({ ...base, badge: "off" })).toEqual({ text: "", warning: false });
    expect(buildBadge({ ...base, badge: "off", tabCap: 10 })).toEqual({ text: "12", warning: true });
    expect(buildBadge({ ...base, tabCap: 10, limit: 20 * MINUTE })).toEqual({ text: "25m", warning: true });
    expect(isOverLimit({ limit: null, timeToday: 1 })).toBe(false);
    expect(isOverLimit({ limit: 1, timeToday: 1 })).toBe(true);
  });
});

describe("toolbar service", () => {
  beforeEach(() => {
    forgetSettings();
  });

  it("uses the Manifest V2 button API where there is no action API", () => {
    const action = browser.action;

    expect(getAction()).toBe(action);

    vi.spyOn(browser, "action", "get").mockReturnValue(undefined as never);
    (browser as unknown as { browserAction: unknown }).browserAction = action;
    expect(getAction()).toBe(action);
    delete (browser as unknown as { browserAction?: unknown }).browserAction;
  });

  it("updates the button of the tab in front of each window, skipping private ones", async () => {
    vi.spyOn(browser.i18n, "getUILanguage").mockReturnValue("en-US");
    vi.spyOn(browser.tabs, "query").mockResolvedValue([
      tab(1, "https://a.com/", { active: true }),
      tab(2, "https://b.com/"),
      tab(3, "https://c.com/", { active: true, incognito: true }),
      tab(undefined, "https://d.com/", { active: true }),
      tab(4, "edge://settings", { active: true }),
      tab(5, "https://b.com/", { active: true }),
    ] as never);
    await browser.storage.local.set({
      "tabs": { 1: tabRecord("https://a.com/", { openedAt: NOW - HOUR }) },
      "site:a.com": { host: "a.com", opened: 1, visits: 0, lastSeenAt: 0, favicon: null, days: { [toDayKey(NOW)]: { opened: 1, visits: 0, time: 50 * MINUTE } } },
    });
    await writeLimit("a.com", 30 * MINUTE);

    await refreshToolbar({ tabId: 1, windowId: 1, host: "a.com", startedAt: NOW - 5 * MINUTE, seenAt: NOW }, NOW);

    expect(await browser.action.getTitle({ tabId: 1 })).toContain("55m on a.com today, of a 30m daily limit");
    expect(await browser.action.getBadgeText({ tabId: 1 })).toBe("55m");
    expect(await browser.action.getBadgeText({ tabId: 4 })).toBe("");
    expect(await browser.action.getTitle({ tabId: 5 })).toContain("less than a minute on b.com today");
    expect(await browser.action.getTitle({ tabId: 4 })).toBe("TabTime");
    expect(await browser.action.getTitle({ tabId: 3 })).not.toContain("TabTime\n");
  });

  it("refreshes when tabs, settings or limits change, and follows the site in front", async () => {
    const query = vi.spyOn(browser.tabs, "query").mockResolvedValue([] as never);
    const textColor = vi.spyOn(browser.action, "setBadgeTextColor").mockResolvedValue(undefined as never);

    startToolbar();
    expect(onFocus).toHaveBeenCalledWith(refreshToolbar);
    expect(textColor).toHaveBeenCalledWith({ color: "#ffffff" });

    await fakeBrowser.tabs.onCreated.trigger(tab(1, ""));
    await fakeBrowser.tabs.onRemoved.trigger(1, { windowId: 1, isWindowClosing: false });
    await fakeBrowser.tabs.onUpdated.trigger(1, { status: "complete" }, tab(1, "", { active: true }));
    await fakeBrowser.tabs.onUpdated.trigger(1, { status: "complete" }, tab(1, ""));
    await fakeBrowser.tabs.onUpdated.trigger(1, { status: "loading" }, tab(1, "", { active: true }));
    await settled();
    expect(query).toHaveBeenCalledTimes(3);

    query.mockClear();
    await writeSettings({ ...DEFAULT_SETTINGS, badge: "count" });
    await writeLimit("a.com", HOUR);
    await browser.storage.local.set({ other: 1 });
    await settled();
    expect(query).toHaveBeenCalledTimes(2);
  });
});

describe("toolbar service details", () => {
  beforeEach(() => {
    forgetSettings();
  });

  it("uses the browser's language, shows the tab's record, colors the warning and leaves other tabs alone", async () => {
    vi.spyOn(browser.i18n, "getUILanguage").mockReturnValue("fr");
    vi.spyOn(browser.tabs, "query").mockResolvedValue([tab(1, "https://a.com/", { active: true }), tab(2, "https://b.com/")] as never);
    await browser.storage.local.set({ tabs: { 1: tabRecord("https://a.com/", { openedAt: Date.now() - HOUR }) } });
    await writeLimit("a.com", MINUTE);

    await refreshToolbar({ tabId: 1, windowId: 1, host: "a.com", startedAt: Date.now() - 2 * MINUTE, seenAt: Date.now() }, Date.now());

    expect(await browser.action.getTitle({ tabId: 1 })).toContain("Ouvert depuis 1h");
    expect(await browser.action.getBadgeBackgroundColor({ tabId: 1 })).toEqual([217, 119, 6, 255]);
    expect(await browser.action.getBadgeText({ tabId: 2 })).toBe("");
    expect(await browser.action.getTitle({ tabId: 2 })).not.toContain("TabTime");

    await writeLimit("a.com", null);
    await refreshToolbar(null, Date.now());
    expect(await browser.action.getBadgeBackgroundColor({ tabId: 1 })).toEqual([71, 85, 105, 255]);
  });

  it("refreshes when a page finishes loading in the active tab, not while it loads", async () => {
    const query = vi.spyOn(browser.tabs, "query").mockResolvedValue([] as never);

    startToolbar();
    await fakeBrowser.tabs.onUpdated.trigger(1, { status: "loading" }, tab(1, "", { active: true }));
    await settled();
    expect(query).not.toHaveBeenCalled();

    await fakeBrowser.tabs.onUpdated.trigger(1, { status: "complete" }, tab(1, "", { active: true }));
    await settled();
    expect(query).toHaveBeenCalledTimes(1);
  });
});
