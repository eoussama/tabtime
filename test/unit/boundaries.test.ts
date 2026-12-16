import type { TClosedView } from "../../src/lib/types/view.type.ts";

import { describe, expect, it } from "vitest";

import { DAY, HOUR, MINUTE, SECOND, WEEK, YEAR } from "../../src/lib/constants/time.constant.ts";
import { MAX_FAVICON_LENGTH, MAX_SILENCE, STRETCH_MERGE_GAP } from "../../src/lib/constants/tracking.constant.ts";
import { pruneDays } from "../../src/lib/helpers/activity.helper.ts";
import { parseBackup, parseDays, parseSite, toCsv } from "../../src/lib/helpers/backup.helper.ts";
import { forgetExpired, takeClosed, toMilliseconds } from "../../src/lib/helpers/closed.helper.ts";
import { describeSpan, formatCompact, formatDuration, getAgeLevel } from "../../src/lib/helpers/duration.helper.ts";
import { filterClosed, filterTabs, findDuplicates, pageKey } from "../../src/lib/helpers/filter.helper.ts";
import { addStretch, getStretchEnd, getTimeToday, parseFocus, parseTimeline, withRunning } from "../../src/lib/helpers/focus.helper.ts";
import { buildHeatmap } from "../../src/lib/helpers/heatmap.helper.ts";
import { buildPunchCard, hueOf, sumDays, summarizeDay, summarizeWeek } from "../../src/lib/helpers/insights.helper.ts";
import { isSearchShortcut, isTypingTarget } from "../../src/lib/helpers/keyboard.helper.ts";
import { estimateRecord, isBlankPage, reconcileTabs } from "../../src/lib/helpers/reconcile.helper.ts";
import { searchTabs, toTerms } from "../../src/lib/helpers/search.helper.ts";
import { isValidSpan } from "../../src/lib/helpers/settings.helper.ts";
import { buildBadge, buildTitle, isOverLimit } from "../../src/lib/helpers/toolbar.helper.ts";
import { getDisplayUrl, getSiteHost, isShowableIcon, isStorableIcon } from "../../src/lib/helpers/url.helper.ts";
import { en } from "../../src/lib/i18n/messages/en.ts";
import { closedRecord, tabRecord, tabView, unitsOf } from "./fakes.ts";



const en_ = unitsOf("en");
const NOON = new Date(2026, 5, 15, 12).getTime();
const site = (host: string, days: Record<string, { opened: number; visits: number; time?: number }> = {}) => ({ host, opened: 0, visits: 0, lastSeenAt: 0, favicon: null, days });

describe("durations at their boundaries", () => {
  it("switches unit exactly at each limit", () => {
    expect(formatDuration(MINUTE - 1, en_)).toBe("59s");
    expect(formatDuration(MINUTE, en_)).toBe("1m");
    expect(formatDuration(HOUR - 1, en_)).toBe("59m");
    expect(formatDuration(HOUR, en_)).toBe("1h");
    expect(formatDuration(DAY - 1, en_)).toBe("23h 59m");
    expect(formatDuration(DAY, en_)).toBe("1d");
    expect(formatDuration(10 * DAY - 1, en_)).toBe("9d 23h");
    expect(formatDuration(10 * DAY, en_)).toBe("10d");
    expect(formatDuration(10 * DAY + 5 * HOUR, en_)).toBe("10d");
    expect(formatDuration(YEAR - 1, en_)).toBe("364d");
    expect(formatDuration(YEAR, en_)).toBe("1y");
  });

  it("keeps the largest unit only in the compact form", () => {
    expect(formatCompact(HOUR - 1, en_)).toBe("59m");
    expect(formatCompact(HOUR, en_)).toBe("1h");
    expect(formatCompact(DAY - 1, en_)).toBe("23h");
    expect(formatCompact(DAY, en_)).toBe("1d");
    expect(formatCompact(YEAR - 1, en_)).toBe("364d");
    expect(formatCompact(YEAR, en_)).toBe("1y");
  });

  it("classifies ages exactly at each limit", () => {
    expect(getAgeLevel(HOUR - 1)).toBe("fresh");
    expect(getAgeLevel(HOUR)).toBe("hours");
    expect(getAgeLevel(DAY - 1)).toBe("hours");
    expect(getAgeLevel(DAY)).toBe("days");
    expect(getAgeLevel(WEEK - 1)).toBe("days");
    expect(getAgeLevel(WEEK)).toBe("weeks");
  });

  it("writes a span in the largest unit it fills exactly", () => {
    expect(describeSpan(DAY, en)).toBe("1 day");
    expect(describeSpan(DAY + HOUR, en)).toBe("25 hours");
    expect(describeSpan(HOUR, en)).toBe("1 hour");
    expect(describeSpan(HOUR + MINUTE, en)).toBe("61 minutes");
    expect(describeSpan(30 * MINUTE, en)).toBe("30 minutes");
    expect(describeSpan(2 * DAY, en)).toBe("2 days");
    expect(describeSpan(0, en)).toBe("0 minutes");
  });
});

describe("history and closed tabs at their boundaries", () => {
  it("keeps the oldest day and a closed tab only while it is recent", () => {
    expect(Object.keys(pruneDays({ "2026-01-01": { opened: 1, visits: 0 }, "2025-12-31": { opened: 1, visits: 0 } }, "2026-01-01"))).toEqual(["2026-01-01"]);

    const now = 10 * DAY;

    expect(forgetExpired([closedRecord("https://a.com/", now - DAY), closedRecord("https://b.com/", now - DAY + 1)], now).map(entry => entry.url)).toEqual(["https://b.com/"]);
  });

  it("matches a reopened tab only when it closed within five seconds", () => {
    const closed = [closedRecord("https://a.com/", 100 * SECOND)];

    expect(takeClosed(closed, "https://a.com/", 105 * SECOND - 1)).not.toBeNull();
    expect(takeClosed(closed, "https://a.com/", 105 * SECOND)).toBeNull();
    expect(takeClosed(closed, "https://a.com/", 95 * SECOND)).toBeNull();
  });

  it("reads times from 1e12 as milliseconds, and smaller ones as seconds", () => {
    expect(toMilliseconds(1e12)).toBe(1e12);
    expect(toMilliseconds(1e12 - 1)).toBe((1e12 - 1) * 1000);
  });
});

describe("search and filters", () => {
  it("splits a search into its words", () => {
    expect(toTerms("  Git   Hub ")).toEqual(["git", "hub"]);
    expect(toTerms("")).toEqual([]);
    expect(toTerms("   ")).toEqual([]);
  });

  it("orders tabs that tie by when they opened, then by id", () => {
    const tabs = [tabView(5, { openedAt: 20 }), tabView(3, { openedAt: 10 }), tabView(4, { openedAt: 10 }), tabView(6, { openedAt: 20 })];

    expect(searchTabs(tabs, "", "visits").map(tab => tab.id)).toEqual([3, 4, 5, 6]);
    expect(searchTabs([...tabs].reverse(), "", "visits").map(tab => tab.id)).toEqual([3, 4, 5, 6]);
  });

  it("lists duplicates by when they opened, then by id", () => {
    const copy = (id: number, openedAt: number) => tabView(id, { url: "https://x.com/", openedAt });

    expect(findDuplicates([copy(3, 20), copy(1, 30), copy(2, 10)], true)[0]?.map(tab => tab.id)).toEqual([2, 3, 1]);
    expect(findDuplicates([copy(9, 5), copy(8, 5)], true)[0]?.map(tab => tab.id)).toEqual([8, 9]);
  });

  it("ignores only what follows the first #", () => {
    expect(pageKey("https://a.com/x#y#z", true)).toBe("https://a.com/x");
  });

  it("calls a tab forgotten exactly when it has gone unvisited long enough", () => {
    const context = { now: 100 * DAY, forgottenAfter: 7 * DAY, ignoreHash: true, currentTabId: null };

    expect(filterTabs([tabView(1, { openedAt: 93 * DAY }), tabView(2, { openedAt: 93 * DAY + 1 })], "forgotten", context).map(tab => tab.id)).toEqual([1]);
  });

  it("filters pinned tabs apart from playing ones", () => {
    const context = { now: 0, forgottenAfter: DAY, ignoreHash: true, currentTabId: null };
    const tabs = [tabView(1, { pinned: true }), tabView(2, { audible: true }), tabView(3)];

    expect(filterTabs(tabs, "pinned", context).map(tab => tab.id)).toEqual([1]);
    expect(filterTabs(tabs, "audible", context).map(tab => tab.id)).toEqual([2]);
  });

  it("keeps a window with no tabs when nothing is searched for", () => {
    const empty: TClosedView = { kind: "window", sessionId: "w", closedAt: 1, tabs: [] };

    expect(filterClosed([empty], "all", "")).toEqual([empty]);
    expect(filterClosed([empty], "all", "x")).toEqual([]);
  });
});

describe("active time at its boundaries", () => {
  it("merges a stretch that starts within the gap, and no later", () => {
    const start = NOON;

    expect(addStretch([["a.com", start - HOUR, start]], "a.com", start + STRETCH_MERGE_GAP, start + MINUTE)).toEqual([["a.com", start - HOUR, start + MINUTE]]);
    expect(addStretch([["a.com", start - HOUR, start]], "a.com", start + STRETCH_MERGE_GAP + 1, start + MINUTE)).toHaveLength(2);
    expect(addStretch([["a.com", start - HOUR, start]], "a.com", start + STRETCH_MERGE_GAP - 1, start + MINUTE)).toHaveLength(1);
    expect(addStretch([["a.com", start - HOUR, start + MINUTE]], "a.com", start, start + 10)).toEqual([["a.com", start - HOUR, start + MINUTE]]);
  });

  it("goes back to the last sighting only after more than the longest silence", () => {
    const focus = { tabId: 1, windowId: 1, host: "a.com", startedAt: NOON - HOUR, seenAt: NOON - MAX_SILENCE };

    expect(getStretchEnd(focus, NOON)).toBe(NOON);
    expect(getStretchEnd(focus, NOON + 1)).toBe(NOON - MAX_SILENCE);
  });

  it("reads a stored focus only when every field has its type", () => {
    const focus = { tabId: 1, windowId: 2, host: "a.com", startedAt: 3, seenAt: 4 };

    expect(parseFocus(focus)).toEqual(focus);

    for (const bad of [{ tabId: "1" }, { windowId: "2" }, { host: 5 }, { startedAt: "3" }, { seenAt: "4" }]) {
      expect(parseFocus({ ...focus, ...bad })).toBeNull();
    }
  });

  it("keeps only well-formed stretches, including empty ones", () => {
    const arrayLike = { 0: "a.com", 1: 1, 2: 2, length: 3 };

    expect(parseTimeline([arrayLike, ["a.com", 1, 2, 3], ["a.com", 5, 5]])).toEqual([["a.com", 5, 5]]);
  });

  it("counts today's running time for a site with no record for today", () => {
    const record = { ...site("a.com"), days: { "2020-01-01": { opened: 1, visits: 1, time: 5 } } };
    const focus = { tabId: 1, windowId: 1, host: "a.com", startedAt: NOON - HOUR, seenAt: NOON };

    expect(getTimeToday("a.com", record, focus, NOON)).toBe(HOUR);
    expect(getTimeToday("a.com", site("a.com"), null, NOON)).toBe(0);
  });

  it("starts today's timeline with the running stretch, leaving other days alone", () => {
    const live = withRunning({ activity: {}, sites: [], timelines: { "2020-01-01": [["z.com", 1, 2]] } }, { tabId: 1, windowId: 1, host: "a.com", startedAt: NOON - HOUR, seenAt: NOON }, NOON);

    expect(live.timelines["2026-06-15"]).toEqual([["a.com", NOON - HOUR, NOON]]);
    expect(live.timelines["2020-01-01"]).toEqual([["z.com", 1, 2]]);
  });
});

describe("heatmap details", () => {
  const options = { end: new Date(2026, 5, 15), today: new Date(2026, 5, 15), weekCount: 20, locale: "en", weekStart: 0, labelColumns: (label: string) => Math.max(4, label.length + 1) };

  it("levels days by their size, whatever order they come in", () => {
    const days = { "2026-06-01": { opened: 100, visits: 0 }, "2026-06-02": { opened: 3, visits: 0 }, "2026-06-03": { opened: 2, visits: 0 }, "2026-06-04": { opened: 1, visits: 0 } };
    const levels = buildHeatmap(days, options).weeks.flat().filter(cell => cell.total > 0).map(cell => [cell.total, cell.level]);

    expect(levels).toEqual([[100, 4], [3, 3], [2, 2], [1, 1]]);
  });

  it("gives days with nothing level 0, and counts neither future days nor opens alone", () => {
    const empty = buildHeatmap({}, options);

    expect(empty.weeks.flat().every(cell => cell.level === 0)).toBe(true);

    const days = { "2026-06-01": { opened: 2, visits: 5 }, "2026-06-20": { opened: 9, visits: 9 } };

    expect(buildHeatmap(days, options).counts).toEqual({ opened: 2, visits: 5 });
  });

  it("labels each month where it starts", () => {
    const months = buildHeatmap({}, options).months.map(month => [month.label, month.column]);

    expect(months).toEqual([["Feb", 0], ["Mar", 4], ["Apr", 9], ["May", 13], ["Jun", 18]]);
  });

  it("lets a month cut off at the edge give way to the next", () => {
    // The first week starts on January 25, and February follows right after it.
    const heatmap = buildHeatmap({}, { ...options, end: new Date(2026, 1, 20), today: new Date(2026, 1, 20), weekCount: 4 });

    expect(heatmap.months.map(month => [month.label, month.column])).toEqual([["Feb", 1]]);
  });
});

describe("insights details", () => {
  const TODAY = new Date(2026, 11, 16);

  it("adds up exactly the days asked for", () => {
    const days = { "2026-12-14": { opened: 1, visits: 0 }, "2026-12-15": { opened: 10, visits: 0 } };

    expect(sumDays(days, new Date(2026, 11, 14), 1).opened).toBe(1);
    expect(sumDays(days, new Date(2026, 11, 14), 2).opened).toBe(11);
  });

  it("picks the first of equal sites and days, and none when nothing happened", () => {
    const day = { opened: 1, visits: 1, time: HOUR };
    const days = { "2026-12-14": day, "2026-12-15": day };
    const sites = [site("a.com", { "2026-12-14": day }), site("b.com", { "2026-12-14": day })];
    const recap = summarizeWeek(days, sites, TODAY, 1);

    expect(recap.topSite?.host).toBe("a.com");

    // More time beats more activity, whichever comes first.
    const long = { opened: 0, visits: 0, time: 3 * HOUR };
    const busy = { opened: 9, visits: 9, time: HOUR };

    expect(summarizeWeek({}, [site("long.com", { "2026-12-14": long }), site("busy.com", { "2026-12-14": busy })], TODAY, 1).topSite?.host).toBe("long.com");
    expect(recap.busiestDay?.day).toBe("2026-12-14");
    expect(summarizeWeek({}, [site("a.com"), site("b.com", { "2026-12-14": { opened: 0, visits: 0 } })], TODAY, 1).topSite).toBeNull();
  });

  it("orders a day's sites by time, then activity, then name", () => {
    const sites = [
      site("c.com", { "2026-12-16": { opened: 1, visits: 1 } }),
      site("b.com", { "2026-12-16": { opened: 2, visits: 3 } }),
      site("a.com", { "2026-12-16": { opened: 1, visits: 1 } }),
      site("d.com", { "2026-12-16": { opened: 0, visits: 0, time: 1 } }),
    ];

    expect(summarizeDay("2026-12-16", {}, sites).sites.map(entry => entry.host)).toEqual(["d.com", "b.com", "a.com", "c.com"]);
  });

  it("gives a site the same hue every time, and different sites different ones", () => {
    expect(hueOf("github.com")).toBe(hueOf("github.com"));
    expect(hueOf("")).toBe(7);
    expect(hueOf("a")).toBe((7 * 31 + 97) % 360);
    expect(hueOf("ab")).toBe((((7 * 31 + 97) % 360) * 31 + 98) % 360);
    expect(hueOf("github.com")).not.toBe(hueOf("gitlab.com"));
  });

  it("counts a stretch in the hour and weekday it falls in", () => {
    expect(buildPunchCard({ "2026-12-16": [["a.com", new Date(2026, 11, 16, 9).getTime(), new Date(2026, 11, 16, 9, 10).getTime()]] }, 0)[3]?.[9]).toBe(10 * MINUTE);
  });
});

describe("keyboard targets", () => {
  it("only treats text fields and lists as typing targets", () => {
    expect(isTypingTarget(null)).toBe(false);
    expect(isTypingTarget({} as EventTarget)).toBe(false);

    const make = (tagName: string) => ({ tagName, closest: () => null, isContentEditable: false }) as unknown as EventTarget;

    for (const tag of ["INPUT", "TEXTAREA", "SELECT"]) {
      expect(isTypingTarget(make(tag))).toBe(true);
    }

    expect(isTypingTarget(make("DIV"))).toBe(false);
    expect(isTypingTarget(make(""))).toBe(false);
    expect(isSearchShortcut({ key: "/", ctrlKey: false, metaKey: false, altKey: false, target: make("DIV") })).toBe(true);
  });
});

describe("blank pages and estimated records", () => {
  it("matches blank pages whole, and nothing that merely contains one", () => {
    for (const url of ["about:blank", "about:newtab", "about:home", "about:privatebrowsing", "edge://newtab", "edge://newtab/", "chrome://new-tab-page/", "Chrome://NewTab", "chrome-search://local-ntp", "opera://newtab"]) {
      expect(isBlankPage(url), url).toBe(true);
    }

    for (const url of ["about:blankx", "xabout:blank", "edge://newtab/extra", "xedge://newtab", "https://a.com/?u=about:blank", "https://a.com/chrome-search:", "edge://newtabs", "about:"]) {
      expect(isBlankPage(url), url).toBe(false);
    }
  });

  it("dates an estimated tab from its last access, when there is one", () => {
    expect(estimateRecord({ id: 1, url: "", index: 0, lastAccessed: 1000 }, NOON).openedAt).toBe(1000);
    expect(estimateRecord({ id: 1, url: "", index: 0, lastAccessed: 0 }, NOON).openedAt).toBe(NOON);
    expect(estimateRecord({ id: 1, url: "", index: 0, lastAccessed: -5 }, NOON).openedAt).toBe(NOON);
    expect(estimateRecord({ id: 1, url: "", index: 0 }, NOON).openedAt).toBe(NOON);
    expect(estimateRecord({ id: 1, url: "", index: 0, lastAccessed: NOON + 5 }, NOON).openedAt).toBe(NOON);
  });

  it("keeps a record as it is when its tab did not move, and keeps adoptable orphans within a session", () => {
    const record = tabRecord("https://a.com/");
    const orphan = { ...tabRecord("https://b.com/"), orphanedAt: NOON - SECOND };
    const old = { ...tabRecord("https://c.com/"), orphanedAt: 0 };
    const result = reconcileTabs({ live: [{ id: 1, url: "https://a.com/", index: 0 }], records: { 1: record }, orphans: [orphan, old], now: NOON, sessionStartedAt: 0, sameSession: false });

    expect(result.records[1]).toBe(record);
    expect(reconcileTabs({ live: [], records: {}, orphans: [orphan, old], now: NOON, sessionStartedAt: 0, sameSession: true }).orphans).toEqual([orphan]);
  });
});

describe("backups, spans and toolbars", () => {
  it("reads counts of zero, and strings and unsafe values as nothing", () => {
    expect(parseDays({ "2026-01-01": { opened: 0, visits: 0 } })).toEqual({ "2026-01-01": { opened: 0, visits: 0 } });
    expect(parseSite({ host: 5, opened: 0, visits: 0, lastSeenAt: 0, days: {} })).toBeNull();
    expect(parseSite({ host: "a.com", opened: 0, visits: 0, lastSeenAt: 0, days: {}, favicon: { toString: () => "https://a.com/i.png" } })?.favicon).toBeNull();
    expect(parseBackup("")).toBeNull();
  });

  it("only writes a leading formula character as text", () => {
    expect(toCsv([{ ...site("my-site.com"), days: { "2026-01-01": { opened: 1, visits: 0 } } }])).toContain("2026-01-01,my-site.com,");
    expect(toCsv([{ ...site("+x"), days: { "2026-01-01": { opened: 1, visits: 0 } } }])).toContain("2026-01-01,'+x,");
  });

  it("takes only whole minutes as a span", () => {
    expect(isValidSpan("60000")).toBe(false);
    expect(isValidSpan(MINUTE)).toBe(true);
  });

  it("tells a limit is reached only when the time is, and a tab warning only above the cap", () => {
    expect(isOverLimit({ limit: 100, timeToday: 99 })).toBe(false);
    expect(isOverLimit({ limit: 100, timeToday: 100 })).toBe(true);
    expect(isOverLimit({ limit: null, timeToday: 100 })).toBe(false);

    const base = { record: tabRecord("https://a.com/", { openedAt: NOON - MINUTE, visits: 0, lastVisitedAt: NOON - HOUR }), host: "a.com", timeToday: 5 * MINUTE, limit: null, count: 12, tabCap: 0, badge: "off" as const, now: NOON, locale: "en" as const, messages: en };

    expect(buildTitle(base)).toContain("Open for 1m");
    expect(buildTitle(base)).toContain("Not visited yet");
    expect(buildTitle({ ...base, record: { ...base.record, visits: 4, lastVisitedAt: null } }).split("\n")).toContain("Visited 4 times");
    expect(buildTitle(base)).not.toContain("more than");
    expect(buildTitle({ ...base, tabCap: 12 })).not.toContain("more than");
    expect(buildTitle({ ...base, tabCap: 11 })).toContain("more than 11");
    expect(buildBadge(base)).toEqual({ text: "", warning: false });
    expect(buildBadge({ ...base, tabCap: 12 })).toEqual({ text: "", warning: false });
    expect(buildBadge({ ...base, tabCap: 11 })).toEqual({ text: "12", warning: true });
  });
});

describe("addresses and icons", () => {
  it("reads sites, but not hosts that only contain www.", () => {
    expect(getSiteHost("https://awww.example.com/")).toBe("awww.example.com");
    expect(getSiteHost("https://www.example.com/")).toBe("example.com");
    expect(getSiteHost(undefined)).toBeNull();
    expect(getSiteHost("")).toBeNull();
  });

  it("shows http and https addresses without www and the trailing slash", () => {
    expect(getDisplayUrl("http://www.example.com/a/")).toBe("example.com/a");
    expect(getDisplayUrl("https://awww.example.com/")).toBe("awww.example.com");
    expect(getDisplayUrl("edge://settings/a?b=1#c")).toBe("edge://settings/a");
  });

  it("shows icons from web addresses and inline images only", () => {
    const text = (value: string) => ({ toString: () => value }) as unknown as string;

    expect(isShowableIcon("http://a.com/i.png")).toBe(true);
    expect(isShowableIcon("data:image/png;base64,AAAA")).toBe(true);
    expect(isShowableIcon("x https://a.com/i.png")).toBe(false);
    expect(isShowableIcon("xdata:image/png")).toBe(false);
    expect(isShowableIcon(text("https://a.com/i.png"))).toBe(false);
  });

  it("stores icons from short web addresses only", () => {
    const text = (value: string) => ({ toString: () => value, length: 5 }) as unknown as string;

    expect(isStorableIcon("http://a.com/i.png")).toBe(true);
    expect(isStorableIcon("https://a.com/i.png")).toBe(true);
    expect(isStorableIcon("x https://a.com/i.png")).toBe(false);
    expect(isStorableIcon(`https://a.com/${"x".repeat(MAX_FAVICON_LENGTH - 14)}`)).toBe(true);
    expect(isStorableIcon(`https://a.com/${"x".repeat(MAX_FAVICON_LENGTH - 13)}`)).toBe(false);
    expect(isStorableIcon(text("https://a.com/i.png"))).toBe(false);
  });
});
