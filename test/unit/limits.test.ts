import { beforeEach, describe, expect, it, vi } from "vitest";
import { browser } from "wxt/browser";
import { fakeBrowser } from "wxt/testing/fake-browser";

import { DEFAULT_SETTINGS } from "../../src/lib/constants/settings.constant.ts";
import { HOUR, MINUTE } from "../../src/lib/constants/time.constant.ts";
import { toDayKey } from "../../src/lib/helpers/date.helper.ts";
import { resetSession, settled } from "../../src/lib/services/background.service.ts";
import { onFocus, updateFocus } from "../../src/lib/services/focus.service.ts";
import { checkLimit, onNotificationClick, remind, startLimits } from "../../src/lib/services/limits.service.ts";
import { forgetSettings, writeLimit, writeSettings } from "../../src/lib/services/settings.service.ts";
import { cancelReminder, loadSnapshot, setReminder } from "../../src/lib/services/snapshot.service.ts";
import { browserTab as tab } from "./fakes.ts";



vi.mock("../../src/lib/services/focus.service.ts", () => ({ onFocus: vi.fn(), updateFocus: vi.fn(async () => undefined) }));

const NOW = new Date(2026, 5, 15, 12).getTime();
const focus = { tabId: 1, windowId: 1, host: "a.com", startedAt: NOW - 10 * MINUTE, seenAt: NOW };
const notifications = async () => (await browser.notifications.getAll()) as Record<string, unknown>;

describe("time limits", () => {
  beforeEach(() => {
    forgetSettings();
    resetSession();
    vi.spyOn(browser.i18n, "getUILanguage").mockReturnValue("en");
    vi.spyOn(browser.runtime, "getURL").mockImplementation(path => `chrome-extension://id${path}`);
  });

  it("does nothing without a site in front or a limit for it", async () => {
    await browser.alarms.create("limit", { when: NOW + HOUR });
    await checkLimit(null, NOW);
    expect(await browser.alarms.get("limit")).toBeUndefined();

    await checkLimit(focus, NOW);
    expect(await browser.alarms.get("limit")).toBeUndefined();
  });

  it("wakes up when the limit will be reached", async () => {
    await writeLimit("a.com", 30 * MINUTE);
    await checkLimit(focus, NOW);

    expect((await browser.alarms.get("limit"))?.scheduledTime).toBe(NOW + 20 * MINUTE);
  });

  it("warns once a day when the limit is reached, and again for a new limit", async () => {
    const create = vi.spyOn(browser.notifications, "create");

    await writeLimit("a.com", 5 * MINUTE);
    await checkLimit(focus, NOW);
    expect(create).toHaveBeenCalledWith("limit:a.com", expect.objectContaining({
      type: "basic",
      title: "Daily limit reached on a.com",
      message: "You spent 10m there today, and your limit is 5m.",
      iconUrl: "chrome-extension://id/icon/128.png",
    }));

    await checkLimit(focus, NOW + MINUTE);
    expect(create).toHaveBeenCalledTimes(1);

    await writeLimit("a.com", 8 * MINUTE);
    await checkLimit(focus, NOW + MINUTE);
    expect(create).toHaveBeenCalledTimes(2);

    // A new day starts over.
    await checkLimit({ ...focus, startedAt: NOW + 24 * HOUR - 10 * MINUTE }, NOW + 24 * HOUR);
    expect(create).toHaveBeenCalledTimes(3);
  });

  it("stays quiet when notifications are off, still remembering the limit was reached", async () => {
    await writeSettings({ ...DEFAULT_SETTINGS, notifications: false });
    await writeLimit("a.com", 5 * MINUTE);
    await checkLimit(focus, NOW);

    expect(await notifications()).toEqual({});
    expect((await browser.storage.local.get("limitsReached")).limitsReached).toEqual({ "a.com": { day: toDayKey(NOW), limit: 5 * MINUTE } });
  });

  it("reads limits already reached defensively", async () => {
    await browser.storage.local.set({ limitsReached: "broken" });
    await writeLimit("a.com", 5 * MINUTE);
    await checkLimit(focus, NOW);

    expect(Object.keys(await notifications())).toEqual(["limit:a.com"]);
  });
});

describe("reminders", () => {
  beforeEach(() => {
    forgetSettings();
    resetSession();
    vi.spyOn(browser.i18n, "getUILanguage").mockReturnValue("en");
  });

  it("reminds of a tab that is still open", async () => {
    const create = vi.spyOn(browser.notifications, "create");

    vi.spyOn(browser.tabs, "get").mockImplementation((async (id: number) => {
      if (id === 2) {
        throw new Error("gone");
      }

      return tab(id, "https://a.com/", { title: id === 1 ? "Inbox" : undefined, url: id === 4 ? undefined : "https://a.com/" });
    }) as never);

    await remind(1);
    await remind(2);
    await remind(3);
    await remind(4);
    expect(create.mock.calls.map(([id, options]) => [id, (options as unknown as { title: string }).title])).toEqual([["remind:1", "Inbox"], ["remind:3", "https://a.com/"], ["remind:4", "New tab"]]);
  });

  it("switches to the tab of a clicked reminder", async () => {
    const update = vi.spyOn(browser.tabs, "update").mockResolvedValue(undefined as never);
    const focusWindow = vi.spyOn(browser.windows, "update").mockResolvedValue(undefined as never);

    vi.spyOn(browser.tabs, "get").mockImplementation((async (id: number) => {
      if (id === 9) {
        throw new Error("gone");
      }

      return tab(id, "https://a.com/", { windowId: 4 });
    }) as never);

    await onNotificationClick("remind:5");
    expect(update).toHaveBeenCalledWith(5, { active: true });
    expect(focusWindow).toHaveBeenCalledWith(4, { focused: true });

    await onNotificationClick("remind:9");
    await onNotificationClick("limit:a.com");
    expect(update).toHaveBeenCalledTimes(1);
  });

  it("sets and cancels reminders from the popup, which shows when they are due", async () => {
    vi.spyOn(Date, "now").mockReturnValue(NOW);
    vi.spyOn(browser.tabs, "query").mockImplementation((async (query: { active?: boolean }) => (query.active ? [] : [tab(1, "https://a.com/"), tab(2, "https://b.com/")])) as never);

    await setReminder(1, 15 * MINUTE);
    await browser.alarms.create("tick", { periodInMinutes: 1 });
    expect((await loadSnapshot()).tabs.map(entry => entry.reminderAt)).toEqual([NOW + 15 * MINUTE, null]);

    await cancelReminder(1);
    expect((await loadSnapshot()).tabs.map(entry => entry.reminderAt)).toEqual([null, null]);
  });

  it("follows the site in front, alarms, clicks and limit changes once started, and drops reminders after a restart", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    vi.spyOn(browser.tabs, "get").mockResolvedValue(tab(7, "https://a.com/") as never);
    await browser.alarms.create("remind:3", { when: NOW + HOUR });
    await browser.alarms.create("tick", { periodInMinutes: 1 });

    startLimits();
    await settled();
    expect(onFocus).toHaveBeenCalledWith(checkLimit);
    expect((await browser.alarms.getAll()).map(alarm => alarm.name)).toEqual(["tick"]);

    await fakeBrowser.alarms.onAlarm.trigger({ name: "limit" } as never);
    await fakeBrowser.alarms.onAlarm.trigger({ name: "remind:7" } as never);
    await fakeBrowser.alarms.onAlarm.trigger({ name: "other" } as never);
    await settled();
    expect(updateFocus).toHaveBeenCalledTimes(1);
    expect(Object.keys(await notifications())).toEqual(["remind:7"]);

    await fakeBrowser.notifications.onClicked.trigger("remind:7");
    await settled();
    expect(await notifications()).toEqual({});

    await browser.storage.local.set({ focus });
    await writeLimit("a.com", MINUTE);
    await settled();
    await vi.waitFor(async () => expect(Object.keys(await notifications())).toEqual(["limit:a.com"]));

    // A background that starts again within the same browser session keeps reminders.
    await browser.alarms.create("remind:4", { when: NOW + HOUR });
    resetSession();
    startLimits();
    await settled();
    expect((await browser.alarms.getAll()).map(alarm => alarm.name)).toContain("remind:4");
  });
});

describe("time limits details", () => {
  beforeEach(() => {
    forgetSettings();
    resetSession();
    vi.spyOn(browser.i18n, "getUILanguage").mockReturnValue("fr");
    vi.spyOn(browser.runtime, "getURL").mockImplementation(path => `chrome-extension://id${path}`);
  });

  it("follows the browser's language for its notifications, and writes none for a site without a limit", async () => {
    await checkLimit(focus, NOW);
    expect(await notifications()).toEqual({});

    await writeLimit("a.com", MINUTE);
    await checkLimit(focus, NOW);
    expect(((await browser.notifications.getAll()) as Record<string, unknown>)["limit:a.com"]).toBeDefined();

    const create = vi.spyOn(browser.notifications, "create");

    await writeLimit("a.com", 2 * MINUTE);
    await checkLimit(focus, NOW);
    expect(create).toHaveBeenCalledWith("limit:a.com", expect.objectContaining({ title: "Limite du jour atteinte sur a.com" }));
  });

  it("warns when the time spent equals the limit", async () => {
    await writeLimit("a.com", 10 * MINUTE);
    await checkLimit(focus, NOW);

    expect(Object.keys(await notifications())).toEqual(["limit:a.com"]);
    expect(await browser.alarms.get("limit")).toBeUndefined();
  });

  it("reminds in the browser's language, and survives a tab with no id", async () => {
    const create = vi.spyOn(browser.notifications, "create");

    vi.spyOn(browser.tabs, "get").mockResolvedValue(tab(undefined, "https://a.com/", { windowId: 1 }) as never);
    await onNotificationClick("remind:5");
    expect(create).not.toHaveBeenCalled();

    vi.spyOn(browser.tabs, "get").mockResolvedValue(tab(7, "https://a.com/", { title: "Inbox" }) as never);
    await remind(7);
    expect(create).toHaveBeenCalledWith("remind:7", expect.objectContaining({ message: expect.stringContaining("TabTime") }));
    expect((create.mock.calls[0]?.[1] as unknown as { message: string }).message).toContain("rappeler");
  });

  it("does not touch a tab that is gone when its reminder is clicked", async () => {
    const update = vi.spyOn(browser.tabs, "update").mockResolvedValue(undefined as never);

    vi.spyOn(browser.tabs, "get").mockResolvedValue(undefined as never);
    await onNotificationClick("remind:5");
    expect(update).not.toHaveBeenCalled();
  });

  it("follows only the limits changing, not other keys", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    startLimits();
    await settled();

    const clear = vi.spyOn(browser.alarms, "clear");

    await browser.storage.local.set({ other: 1 });
    await settled();
    expect(clear).not.toHaveBeenCalled();

    await writeLimit("a.com", HOUR);
    await settled();
    await vi.waitFor(() => expect(clear).toHaveBeenCalled());
  });
});
