import { describe, expect, it, vi } from "vitest";
import { browser } from "wxt/browser";
import { fakeBrowser } from "wxt/testing/fake-browser";

import { DEFAULT_SETTINGS } from "../../src/lib/constants/settings.constant.ts";
import { HOUR } from "../../src/lib/constants/time.constant.ts";
import { settled } from "../../src/lib/services/background.service.ts";
import { forgetSettings, writeSettings } from "../../src/lib/services/settings.service.ts";
import { scheduleSleep, shouldSleep, sleepOldTabs, startSleep } from "../../src/lib/services/sleep.service.ts";
import { browserTab as tab, tabRecord } from "./fakes.ts";



const NOW = 1_800_000_000_000;
const settings = { ...DEFAULT_SETTINGS, sleepAfter: HOUR };

describe("shouldSleep", () => {
  const old = { lastAccessed: NOW - 2 * HOUR };

  it("puts to sleep tabs not looked at for long enough", () => {
    expect(shouldSleep(tab(1, "https://a.com/", old), {}, settings, NOW)).toBe(true);
    expect(shouldSleep(tab(1, "https://a.com/", { lastAccessed: NOW - 10 }), {}, settings, NOW)).toBe(false);
    expect(shouldSleep(tab(1, "https://a.com/"), {}, settings, NOW)).toBe(true);
    // A recent visit counts, even when the browser reports an older access.
    expect(shouldSleep(tab(1, "https://a.com/", old), { 1: tabRecord("https://a.com/", { lastVisitedAt: NOW - 10 }) }, settings, NOW)).toBe(false);
  });

  it("leaves alone active, asleep, private, playing and kept tabs, and pinned ones unless allowed", () => {
    expect(shouldSleep(tab(undefined, "https://a.com/", old), {}, settings, NOW)).toBe(false);
    expect(shouldSleep(tab(1, "https://a.com/", { ...old, active: true }), {}, settings, NOW)).toBe(false);
    expect(shouldSleep(tab(1, "https://a.com/", { ...old, discarded: true }), {}, settings, NOW)).toBe(false);
    expect(shouldSleep(tab(1, "https://a.com/", { ...old, incognito: true }), {}, settings, NOW)).toBe(false);
    expect(shouldSleep(tab(1, "https://a.com/", { ...old, audible: true }), {}, settings, NOW)).toBe(false);
    expect(shouldSleep(tab(1, "https://a.com/", old), { 1: tabRecord("https://a.com/", { kept: true }) }, settings, NOW)).toBe(false);
    expect(shouldSleep(tab(1, "https://a.com/", { ...old, pinned: true }), {}, settings, NOW)).toBe(false);
    expect(shouldSleep(tab(1, "https://a.com/", { ...old, pinned: true }), {}, { ...settings, sleepPinned: true }, NOW)).toBe(true);
  });
});

describe("sleepOldTabs", () => {
  it("does nothing while sleep is off", async () => {
    forgetSettings();
    const discard = vi.spyOn(browser.tabs, "discard");

    await sleepOldTabs();
    expect(discard).not.toHaveBeenCalled();
  });

  it("puts old tabs to sleep, skipping the ones that fail", async () => {
    await writeSettings(settings);
    forgetSettings();
    vi.spyOn(browser.tabs, "query").mockResolvedValue([tab(1, "https://a.com/", { lastAccessed: 1 }), tab(2, "https://b.com/", { lastAccessed: 1 }), tab(3, "https://c.com/", { lastAccessed: Date.now() })] as never);
    const discard = vi.spyOn(browser.tabs, "discard").mockImplementation((async (id: number) => {
      if (id === 2) {
        throw new Error("gone");
      }
    }) as never);

    await sleepOldTabs();
    expect(discard.mock.calls.map(([id]) => id)).toEqual([1, 2]);
  });
});

describe("scheduleSleep", () => {
  it("checks every few minutes while sleep is on, keeping an existing schedule", async () => {
    await scheduleSleep(settings);
    const first = await browser.alarms.get("sleep");

    expect(first?.periodInMinutes).toBe(5);

    const create = vi.spyOn(browser.alarms, "create");

    await scheduleSleep(settings);
    expect(create).not.toHaveBeenCalled();

    await scheduleSleep(DEFAULT_SETTINGS);
    expect(await browser.alarms.get("sleep")).toBeUndefined();
  });

  it("follows the settings and the alarm once started", async () => {
    forgetSettings();
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    startSleep();
    await settled();
    expect(await browser.alarms.get("sleep")).toBeUndefined();

    await writeSettings(settings);
    await vi.waitFor(async () => expect(await browser.alarms.get("sleep")).toBeDefined());

    forgetSettings();
    const discard = vi.spyOn(browser.tabs, "discard").mockResolvedValue(undefined as never);

    vi.spyOn(browser.tabs, "query").mockResolvedValue([tab(1, "https://a.com/", { lastAccessed: 1 })] as never);
    await fakeBrowser.alarms.onAlarm.trigger({ name: "other", scheduledTime: 0 } as never);
    await fakeBrowser.alarms.onAlarm.trigger({ name: "sleep", scheduledTime: 0 } as never);
    await settled();
    expect(discard).toHaveBeenCalledTimes(1);
  });
});

describe("sleep details", () => {
  it("puts a tab to sleep exactly when it has gone unvisited for the set time", () => {
    const at = (age: number) => tab(1, "https://a.com/", { lastAccessed: NOW - age });

    expect(shouldSleep(at(HOUR), {}, settings, NOW)).toBe(true);
    expect(shouldSleep(at(HOUR - 1), {}, settings, NOW)).toBe(false);
  });

  it("schedules its check as soon as it starts, and answers only its own alarm", async () => {
    forgetSettings();
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    await writeSettings(settings);
    startSleep();
    await settled();
    expect(await browser.alarms.get("sleep")).toBeDefined();

    const discard = vi.spyOn(browser.tabs, "discard").mockResolvedValue(undefined as never);

    vi.spyOn(browser.tabs, "query").mockResolvedValue([tab(1, "https://a.com/", { lastAccessed: 1 })] as never);
    await fakeBrowser.alarms.onAlarm.trigger({ name: "other" } as never);
    await settled();
    expect(discard).not.toHaveBeenCalled();
  });
});
