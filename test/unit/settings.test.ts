import { describe, expect, it, vi } from "vitest";
import { browser } from "wxt/browser";
import { fakeBrowser } from "wxt/testing/fake-browser";

import { DEFAULT_SETTINGS } from "../../src/lib/constants/settings.constant.ts";
import { HOUR, MINUTE } from "../../src/lib/constants/time.constant.ts";
import { isValidSpan, parseLimits, parseSettings, resolveWeekStart } from "../../src/lib/helpers/settings.helper.ts";
import { forgetSettings, getSettings, readLimits, readSettings, readStoredSettings, watchSettings, writeLimit, writeSettings } from "../../src/lib/services/settings.service.ts";



describe("parseSettings", () => {
  it("fills in defaults for anything missing", () => {
    expect(parseSettings(null)).toEqual(DEFAULT_SETTINGS);
    expect(parseSettings("broken")).toEqual(DEFAULT_SETTINGS);
  });

  it("keeps valid values and drops invalid ones", () => {
    const parsed = parseSettings({
      theme: "dark",
      language: "ar",
      forgottenAfter: 3 * 24 * HOUR,
      ignoreHash: false,
      sleepAfter: 2 * HOUR,
      sleepPinned: "yes",
      idleAfter: 7,
      countAudible: false,
      timelineDays: 90,
      weekStart: "friday",
      badge: "count",
      tabCap: 50,
      notifications: false,
    });

    expect(parsed).toEqual({
      ...DEFAULT_SETTINGS,
      theme: "dark",
      language: "ar",
      forgottenAfter: 3 * 24 * HOUR,
      ignoreHash: false,
      sleepAfter: 2 * HOUR,
      countAudible: false,
      timelineDays: 90,
      badge: "count",
      tabCap: 50,
      notifications: false,
    });
  });
});

describe("limits", () => {
  it("accepts whole minutes from one minute to a day", () => {
    expect(isValidSpan(MINUTE)).toBe(true);
    expect(isValidSpan(24 * HOUR)).toBe(true);
    expect(isValidSpan(0)).toBe(false);
    expect(isValidSpan(90 * 1000)).toBe(false);
    expect(isValidSpan(25 * HOUR)).toBe(false);
    expect(isValidSpan("1")).toBe(false);
  });

  it("drops invalid limits", () => {
    expect(parseLimits(null)).toEqual({});
    expect(parseLimits({ "a.com": HOUR, "b.com": -1, "": HOUR, "c.com": "1" })).toEqual({ "a.com": HOUR });
  });
});

describe("resolveWeekStart", () => {
  it("follows the language unless a day is chosen", () => {
    expect(resolveWeekStart("auto", "en")).toBe(0);
    expect(resolveWeekStart("auto", "de")).toBe(1);
    expect(resolveWeekStart("auto", "ar")).toBe(6);
    expect(resolveWeekStart("monday", "en")).toBe(1);
    expect(resolveWeekStart("sunday", "fr")).toBe(0);
    expect(resolveWeekStart("saturday", "fr")).toBe(6);
  });
});

describe("settings service", () => {
  it("reads defaults until settings are saved", async () => {
    expect(await readStoredSettings()).toBeNull();
    expect(await readSettings()).toEqual(DEFAULT_SETTINGS);

    await writeSettings({ ...DEFAULT_SETTINGS, badge: "off" });
    expect(await readSettings()).toEqual({ ...DEFAULT_SETTINGS, badge: "off" });
  });

  it("reads the settings once until told to forget them, and tries again after a failure", async () => {
    forgetSettings();
    const get = vi.spyOn(browser.storage.local, "get");

    get.mockRejectedValueOnce(new Error("storage is gone"));
    await expect(getSettings()).rejects.toThrow("storage is gone");
    expect(await getSettings()).toEqual(DEFAULT_SETTINGS);

    await writeSettings({ ...DEFAULT_SETTINGS, tabCap: 30 });
    expect((await getSettings()).tabCap).toBe(0);
    forgetSettings();
    expect((await getSettings()).tabCap).toBe(30);
  });

  it("sets and removes daily limits", async () => {
    await writeLimit("a.com", HOUR);
    await writeLimit("b.com", 30 * MINUTE);
    await writeLimit("a.com", null);

    expect(await readLimits()).toEqual({ "b.com": 30 * MINUTE });
  });

  it("calls back when the settings change, and stops when asked", async () => {
    const callback = vi.fn();
    const stop = watchSettings(callback);

    await browser.storage.local.set({ other: 1 });
    await writeSettings({ ...DEFAULT_SETTINGS, tabCap: 20 });
    expect(callback).toHaveBeenCalledTimes(1);
    expect(callback).toHaveBeenCalledWith({ ...DEFAULT_SETTINGS, tabCap: 20 });

    stop();
    await writeSettings(DEFAULT_SETTINGS);
    expect(callback).toHaveBeenCalledTimes(1);
  });
});

describe("settings service details", () => {
  it("removes a limit from storage, rather than storing nothing for it", async () => {
    await writeLimit("a.com", HOUR);
    await writeLimit("b.com", HOUR);
    await writeLimit("a.com", null);
    expect((await browser.storage.local.get("limits")).limits).toEqual({ "b.com": HOUR });
  });

  it("only follows changes in local storage", async () => {
    const callback = vi.fn();

    watchSettings(callback);
    await fakeBrowser.storage.onChanged.trigger({ settings: { newValue: { badge: "off" } } } as never, "session");
    expect(callback).not.toHaveBeenCalled();
    await fakeBrowser.storage.onChanged.trigger({ settings: { newValue: { badge: "off" } } } as never, "local");
    expect(callback).toHaveBeenCalledTimes(1);
  });
});
