import type { TTabView } from "../../src/lib/types/view.type.ts";

import assert from "node:assert/strict";
import { describe, it } from "vitest";

import { DAY, HOUR, MINUTE, SECOND } from "../../src/lib/constants/time.constant.ts";
import { countSite, pruneSite } from "../../src/lib/helpers/activity.helper.ts";
import { addDays, getOldestDayKey, toDayKey } from "../../src/lib/helpers/date.helper.ts";
import { formatCompact, formatDuration, getAgeLevel } from "../../src/lib/helpers/duration.helper.ts";
import { buildHeatmap } from "../../src/lib/helpers/heatmap.helper.ts";
import { createQueue } from "../../src/lib/helpers/queue.helper.ts";
import { median, searchTabs } from "../../src/lib/helpers/search.helper.ts";
import { getDisplayUrl, getSiteHost, isShowableIcon, isStorableIcon } from "../../src/lib/helpers/url.helper.ts";
import { unitsOf } from "./fakes.ts";



const en = unitsOf("en");

describe("formatCompact", () => {
  it("keeps only the largest unit", () => {
    assert.equal(formatCompact(42 * SECOND, en), "0m");
    assert.equal(formatCompact(12 * MINUTE, en), "12m");
    assert.equal(formatCompact(3 * HOUR + 50 * MINUTE, en), "3h");
    assert.equal(formatCompact(45 * DAY, en), "45d");
    assert.equal(formatCompact(800 * DAY, en), "2y");
    assert.equal(formatCompact(Number.NaN, en), "0m");
  });
});

describe("formatDuration", () => {
  it("uses at most two units", () => {
    assert.equal(formatDuration(42 * SECOND, en), "42s");
    assert.equal(formatDuration(12 * MINUTE + 30 * SECOND, en), "12m");
    assert.equal(formatDuration(3 * HOUR + 12 * MINUTE, en), "3h 12m");
    assert.equal(formatDuration(3 * HOUR, en), "3h");
    assert.equal(formatDuration(2 * DAY + 5 * HOUR, en), "2d 5h");
    assert.equal(formatDuration(45 * DAY + 5 * HOUR, en), "45d");
    assert.equal(formatDuration(400 * DAY, en), "1y 35d");
  });

  it("clamps negative and invalid durations", () => {
    assert.equal(formatDuration(-5 * SECOND, en), "0s");
    assert.equal(formatDuration(Number.NaN, en), "0s");
  });

  it("classifies ages", () => {
    assert.equal(getAgeLevel(5 * MINUTE), "fresh");
    assert.equal(getAgeLevel(5 * HOUR), "hours");
    assert.equal(getAgeLevel(3 * DAY), "days");
    assert.equal(getAgeLevel(30 * DAY), "weeks");
  });
});

describe("dates", () => {
  it("formats local days", () => {
    assert.equal(toDayKey(new Date(2026, 0, 5, 23, 59)), "2026-01-05");
  });

  it("shifts by calendar days across months", () => {
    assert.equal(toDayKey(addDays(new Date(2026, 2, 30), 3)), "2026-04-02");
  });

  it("keeps a full window of history, today included", () => {
    assert.equal(getOldestDayKey(new Date(2026, 0, 10).getTime(), 10), "2026-01-01");
  });
});

describe("urls", () => {
  it("gets the site of web pages only", () => {
    assert.equal(getSiteHost("https://www.github.com/eoussama"), "github.com");
    assert.equal(getSiteHost("http://localhost:3000/"), "localhost");
    assert.equal(getSiteHost("chrome://extensions"), null);
    assert.equal(getSiteHost("not a url"), null);
    assert.equal(getSiteHost(""), null);
  });

  it("shortens URLs for display", () => {
    assert.equal(getDisplayUrl("https://www.github.com/eoussama/?tab=repositories"), "github.com/eoussama");
    assert.equal(getDisplayUrl("https://example.com/"), "example.com");
    assert.equal(getDisplayUrl("edge://settings/privacy"), "edge://settings/privacy");
    assert.equal(getDisplayUrl("edge://extensions/"), "edge://extensions");
    assert.equal(getDisplayUrl("about:blank"), "about:blank");
  });

  it("shows file names, as they are when they cannot be decoded", () => {
    assert.equal(getDisplayUrl("file:///C:/Users/me/My%20notes.txt"), "My notes.txt");
    assert.equal(getDisplayUrl("file:///C:/Users/me/100%zz.txt"), "100%zz.txt");
  });

  it("filters icons", () => {
    assert.equal(isShowableIcon("https://github.com/favicon.ico"), true);
    assert.equal(isShowableIcon("data:image/png;base64,AAAA"), true);
    assert.equal(isShowableIcon("chrome://theme/IDR_EXTENSIONS_FAVICON"), false);
    assert.equal(isStorableIcon("data:image/png;base64,AAAA"), false);
    assert.equal(isStorableIcon(`https://a.com/${"x".repeat(600)}`), false);
  });
});

describe("activity", () => {
  it("counts accesses on the site and its day", () => {
    const first = countSite(null, "a.com", "2026-12-15", "opened", 1);
    const second = countSite(first, "a.com", "2026-12-15", "visits", 2);

    assert.deepEqual(second, { host: "a.com", opened: 1, visits: 1, lastSeenAt: 2, favicon: null, days: { "2026-12-15": { opened: 1, visits: 1 } } });
    assert.deepEqual(first.days, { "2026-12-15": { opened: 1, visits: 0 } }, "the original site is not mutated");
  });

  it("prunes old days and empty sites", () => {
    const site = countSite(countSite(null, "a.com", "2025-01-01", "visits", 1), "a.com", "2026-12-01", "visits", 2);

    assert.deepEqual(Object.keys(pruneSite(site, "2026-01-01")?.days ?? {}), ["2026-12-01"]);
    assert.equal(pruneSite(site, "2027-01-01"), null);
  });
});

describe("buildHeatmap", () => {
  const today = new Date(2026, 11, 15);
  const wide = (label: string) => Math.max(4, label.length + 1);
  const options = { end: today, today, weekCount: 53, locale: "en", weekStart: 0, labelColumns: wide };

  it("ends with the week of the given day, starting on the chosen day", () => {
    const heatmap = buildHeatmap({}, options);
    const last = heatmap.weeks.at(-1);

    assert.equal(heatmap.weeks.length, 53);
    assert.equal(heatmap.weeks[0]?.[0]?.date.getDay(), 0);
    assert.ok(last?.some(cell => cell.key === "2026-12-15" && !cell.future));
    assert.ok(last?.some(cell => cell.key === "2026-12-19" && cell.future));

    const monday = buildHeatmap({}, { ...options, weekStart: 1, weekCount: 2 });

    assert.equal(monday.weeks[0]?.[0]?.key, "2026-12-07");
    assert.equal(monday.weeks[1]?.[6]?.key, "2026-12-20");
  });

  it("shows earlier weeks, all in the past", () => {
    const heatmap = buildHeatmap({}, { ...options, end: new Date(2026, 9, 1), weekCount: 4 });

    assert.equal(heatmap.weeks.at(-1)?.at(-1)?.key, "2026-10-03");
    assert.ok(heatmap.weeks.flat().every(cell => !cell.future));
  });

  it("levels days by quartile and totals the active ones", () => {
    const heatmap = buildHeatmap({
      "2026-12-01": { opened: 1, visits: 0 },
      "2026-12-02": { opened: 2, visits: 0 },
      "2026-12-03": { opened: 3, visits: 0 },
      "2026-12-04": { opened: 100, visits: 0 },
    }, options);

    const levels = heatmap.weeks.flat().filter(cell => cell.total > 0).map(cell => cell.level);

    assert.deepEqual(levels, [1, 2, 3, 4]);
    assert.equal(heatmap.total, 106);
    assert.deepEqual(heatmap.counts, { opened: 106, visits: 0 });
    assert.equal(heatmap.activeDays, 4);
  });

  it("gives long month names more room, so labels never overlap", () => {
    const heatmap = buildHeatmap({}, { ...options, locale: "ar" });

    assert.ok(heatmap.months.length >= 5, `only ${heatmap.months.length} labels`);
    heatmap.months.slice(1).forEach((month, index) => {
      const previous = heatmap.months[index]!;

      assert.ok(month.column - previous.column >= wide(previous.label));
    });
  });

  it("labels months without crowding them", () => {
    const heatmap = buildHeatmap({}, { ...options, locale: "en-US" });

    assert.ok(heatmap.months.length >= 11);
    heatmap.months.slice(1).forEach((month, index) => {
      assert.ok(month.column - (heatmap.months[index]?.column ?? 0) >= 4);
    });
  });
});

describe("searchTabs", () => {
  const view = (id: number, title: string, url: string, openedAt: number, visits = 0): TTabView => ({
    id,
    windowId: 1,
    index: 0,
    title,
    url,
    host: getSiteHost(url),
    favicon: null,
    pinned: false,
    audible: false,
    discarded: false,
    kept: false,
    reminderAt: null,
    openedAt,
    estimated: false,
    visits,
    lastVisitedAt: null,
  });

  const tabs = [
    view(1, "Pull requests", "https://github.com/pulls", 300, 2),
    view(2, "Inbox", "https://mail.example.com/", 100, 9),
    view(3, "GitHub Docs", "https://docs.github.com/", 200),
  ];

  it("matches every term in the title or URL", () => {
    assert.deepEqual(searchTabs(tabs, "github", "oldest").map(tab => tab.id), [3, 1]);
    assert.deepEqual(searchTabs(tabs, "  GITHUB   pulls ", "oldest").map(tab => tab.id), [1]);
    assert.deepEqual(searchTabs(tabs, "nothing", "oldest"), []);
  });

  it("sorts", () => {
    assert.deepEqual(searchTabs(tabs, "", "newest").map(tab => tab.id), [1, 3, 2]);
    assert.deepEqual(searchTabs(tabs, "", "visits").map(tab => tab.id), [2, 1, 3]);
  });

  it("computes medians", () => {
    assert.equal(median([]), 0);
    assert.equal(median([3, 1, 2]), 2);
    assert.equal(median([4, 1, 2, 3]), 2.5);
  });
});

describe("createQueue", () => {
  it("runs tasks one at a time, in order, past failures", async () => {
    const enqueue = createQueue();
    const events: Array<string> = [];

    const slow = enqueue(async () => {
      await new Promise(resolve => setTimeout(resolve, 20));
      events.push("slow");
    });

    const failing = enqueue(async () => {
      events.push("failing");
      throw new Error("boom");
    });

    const fast = enqueue(async () => {
      events.push("fast");
    });

    await assert.rejects(failing, /boom/);
    await Promise.all([slow, fast]);
    assert.deepEqual(events, ["slow", "failing", "fast"]);
  });
});
