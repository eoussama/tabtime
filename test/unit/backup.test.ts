import { describe, expect, it, vi } from "vitest";
import { browser } from "wxt/browser";
import { fakeBrowser } from "wxt/testing/fake-browser";

import { DEFAULT_SETTINGS } from "../../src/lib/constants/settings.constant.ts";
import { HOUR } from "../../src/lib/constants/time.constant.ts";
import { buildBackup, parseBackup, parseBackupData, parseDays, parseSite, toCsv } from "../../src/lib/helpers/backup.helper.ts";
import { settled } from "../../src/lib/services/background.service.ts";
import { createBackup, createCsv, restoreBackup } from "../../src/lib/services/backup.service.ts";
import { startTracker } from "../../src/lib/services/tracker.service.ts";



const site = { host: "a.com", opened: 2, visits: 3, lastSeenAt: 5, favicon: "https://a.com/i.png", time: HOUR, days: { "2026-12-15": { opened: 2, visits: 3, time: HOUR } } };
const data = { settings: DEFAULT_SETTINGS, limits: { "a.com": HOUR }, activity: { "2026-12-15": { opened: 2, visits: 3, time: HOUR, peak: 9 } }, sites: [site], timelines: { "2026-12-15": [["a.com", 1, 2]] as Array<[string, number, number]> } };

describe("backup files", () => {
  it("reads days and sites, dropping malformed ones and unsafe icons", () => {
    expect(parseDays("x")).toEqual({});
    expect(parseDays({ "2026-12-15": { opened: 1, visits: 2, time: 3, peak: 4 }, "2026-12-16": { opened: 1, visits: 2, time: -1, peak: 1.5 }, "nope": { opened: 1, visits: 1 }, "2026-12-17": { opened: "1", visits: 1 }, "2026-12-18": null }))
      .toEqual({ "2026-12-15": { opened: 1, visits: 2, time: 3, peak: 4 }, "2026-12-16": { opened: 1, visits: 2 } });

    expect(parseSite(site)).toEqual(site);
    expect(parseSite({ ...site, favicon: "javascript:alert(1)", time: "x" })).toEqual({ ...site, favicon: null, time: undefined });
    expect(parseSite({ ...site, favicon: 5 })?.favicon).toBeNull();
    expect(parseSite({ ...site, host: "a.com/<script>" })).toBeNull();
    expect(parseSite({ ...site, opened: -1 })).toBeNull();
    expect(parseSite(null)).toBeNull();
  });

  it("reads backup data, keeping one record per site", () => {
    expect(parseBackupData(null)).toBeNull();
    expect(parseBackupData({ sites: "x" })).toBeNull();
    expect(parseBackupData({ ...data, sites: [site, { ...site, visits: 9 }, "x"], timelines: { "2026-12-15": [["a.com", 1, 2]], "bad": [] } }))
      .toEqual({ ...data, sites: [{ ...site, visits: 9 }] });
    expect(parseBackupData({ sites: [] })).toEqual({ settings: DEFAULT_SETTINGS, limits: {}, activity: {}, sites: [], timelines: {} });
  });

  it("only reads TabTime backups of a known format", () => {
    const backup = buildBackup(data, "0.1.0", Date.UTC(2026, 11, 16));

    expect(backup).toEqual({ app: "tabtime", format: 1, version: "0.1.0", exportedAt: "2026-12-16T00:00:00.000Z", data });
    expect(parseBackup(JSON.stringify(backup))).toEqual(data);
    expect(parseBackup("not json")).toBeNull();
    expect(parseBackup(JSON.stringify({ ...backup, app: "other" }))).toBeNull();
    expect(parseBackup(JSON.stringify({ ...backup, format: 2 }))).toBeNull();
    expect(parseBackup("[]")).toBeNull();
  });

  it("writes each site's days as spreadsheet rows, never as formulas", () => {
    const csv = toCsv([{ ...site, host: "b.com", days: { "2026-12-15": { opened: 1, visits: 0 } } }, site, { ...site, host: "=cmd", days: { "2026-12-14": { opened: 0, visits: 1, time: 90_000 } } }]);

    expect(csv).toBe("date,site,opened,visits,minutes\n2026-12-14,'=cmd,0,1,2\n2026-12-15,a.com,2,3,60\n2026-12-15,b.com,1,0,0\n");
  });
});

describe("backup service", () => {
  it("backs up the history and settings, without the open tabs", async () => {
    vi.spyOn(browser.runtime, "getManifest").mockReturnValue({ version: "0.1.0" } as never);
    await browser.storage.local.set({ "tabs": { 1: {} }, "activity": data.activity, "site:a.com": site, "timeline:2026-12-15": [["a.com", 1, 2]], "limits": data.limits });

    const backup = await createBackup();

    expect(backup.data).toEqual(data);
    expect(backup.version).toBe("0.1.0");
    expect(await createCsv()).toContain("2026-12-15,a.com,2,3,60");
  });

  it("restores a backup through the background, replacing the history but keeping open tabs", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    vi.spyOn(browser.tabs.onReplaced, "addListener").mockImplementation(() => undefined);
    startTracker();
    await settled();
    await browser.storage.local.set({ "tabs": { 1: { url: "x" } }, "site:old.com": { ...site, host: "old.com" }, "timeline:2026-01-01": [["old.com", 1, 2]] });

    vi.spyOn(browser.runtime, "sendMessage").mockImplementation((async (message: unknown) => new Promise((resolve) => {
      void fakeBrowser.runtime.onMessage.trigger(message, {}, resolve);
    })) as never);

    expect(await restoreBackup(data)).toBe(true);

    const stored = await browser.storage.local.get(null);

    expect(stored["site:old.com"]).toBeUndefined();
    expect(stored["timeline:2026-01-01"]).toBeUndefined();
    expect(stored["site:a.com"]).toEqual(site);
    expect(stored["timeline:2026-12-15"]).toEqual([["a.com", 1, 2]]);
    expect(stored.tabs).toEqual({ 1: { url: "x" } });
    expect(stored.settings).toEqual(DEFAULT_SETTINGS);

    expect(await fakeBrowser.runtime.onMessage.trigger({ type: "import-data", data: "nope" }, {}, () => undefined)).toEqual([false]);
  });
});
