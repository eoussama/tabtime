import type { TClosedRecord } from "../../src/lib/types/tab.type.ts";
import type { TTabView } from "../../src/lib/types/view.type.ts";

import { describe, expect, it } from "vitest";

import { getTotal } from "../../src/lib/helpers/activity.helper.ts";
import { takeClosed } from "../../src/lib/helpers/closed.helper.ts";
import { formatMoment } from "../../src/lib/helpers/date.helper.ts";
import { reconcileTabs } from "../../src/lib/helpers/reconcile.helper.ts";
import { searchTabs } from "../../src/lib/helpers/search.helper.ts";
import { getDisplayUrl, getSiteHost, getTitle, isShowableIcon, isStorableIcon } from "../../src/lib/helpers/url.helper.ts";
import { CATALOGS } from "../../src/lib/i18n/catalogs.ts";
import { describeRank } from "../../src/lib/i18n/format.ts";
import { LOCALES } from "../../src/lib/i18n/locales.ts";
import { en } from "../../src/lib/i18n/messages/en.ts";



describe("formatMoment in English", () => {
  const now = new Date(2026, 11, 15, 22, 0).getTime();
  const at = (month: number, day: number, year = 2026) => new Date(year, month, day, 9, 5).getTime();

  it("names today and yesterday, and dates other days", () => {
    expect(formatMoment(at(11, 15), now, "en", en)).toMatch(/^today at 9:05/);
    expect(formatMoment(at(11, 14), now, "en", en)).toMatch(/^yesterday at 9:05/);
    expect(formatMoment(at(11, 9), now, "en", en)).toMatch(/^Wed, Dec 9 at 9:05/);
    expect(formatMoment(at(11, 9, 2025), now, "en", en)).toMatch(/2025 at 9:05/);
  });
});

describe("small helpers", () => {
  it("counts nothing for a day without activity", () => {
    expect(getTotal(undefined)).toBe(0);
    expect(getTotal({ opened: 2, visits: 3 })).toBe(5);
  });

  it("prefers the closed record closest in time when several match", () => {
    const record = (closedAt: number): TClosedRecord => ({ url: "https://a.com/", index: 0, openedAt: 0, estimated: false, visits: 0, lastVisitedAt: null, closedAt });

    expect(takeClosed([record(100_000), record(101_000)], "https://a.com/", 100_500)?.item.closedAt).toBe(100_000);
    expect(takeClosed([record(100_000), record(100_400)], "https://a.com/", 100_500)?.item.closedAt).toBe(100_400);
  });

  it("shortens unusual URLs and filters icons", () => {
    expect(getDisplayUrl("not a url")).toBe("not a url");
    expect(getDisplayUrl("file:///C:/Users/me/My%20notes.txt")).toBe("My notes.txt");
    expect(getDisplayUrl("edge://settings/?search=x")).toBe("edge://settings");
    expect(isShowableIcon(undefined)).toBe(false);
    expect(isShowableIcon("")).toBe(false);
    expect(isStorableIcon(null)).toBe(false);
    expect(isStorableIcon("https://a.com/i.png")).toBe(true);
  });

  it("moves a record to its new position after a restart", () => {
    const result = reconcileTabs({
      live: [{ id: 1, url: "https://a.com/", index: 4 }],
      records: { 1: { url: "https://a.com/", index: 0, openedAt: 5, estimated: false, visits: 0, lastVisitedAt: null } },
      orphans: [],
      now: 10,
      sessionStartedAt: 10,
      sameSession: false,
    });

    expect(result.records[1]).toEqual(expect.objectContaining({ index: 4, openedAt: 5 }));
  });
});

describe("more edges", () => {
  const record = (url: string, index: number) => ({ url, index, openedAt: 5, estimated: false, visits: 0, lastVisitedAt: null });

  it("keeps the closest orphan when another one is farther", () => {
    const result = reconcileTabs({
      live: [{ id: 9, url: "https://a.com/", index: 2 }],
      records: {},
      orphans: [{ ...record("https://a.com/", 2), orphanedAt: 10 }, { ...record("https://a.com/", 8), openedAt: 7, orphanedAt: 10 }],
      now: 10,
      sessionStartedAt: 10,
      sameSession: false,
    });

    expect(result.records[9]?.openedAt).toBe(5);
  });

  it("reports no change after a restart when every tab matches, and a change when an orphan expires", () => {
    const input = { live: [{ id: 1, url: "https://a.com/", index: 0 }], records: { 1: record("https://a.com/", 0) }, now: 10, sessionStartedAt: 10, sameSession: false };

    expect(reconcileTabs({ ...input, orphans: [] }).changed).toBe(false);
    expect(reconcileTabs({ ...input, orphans: [{ ...record("https://b.com/", 0), orphanedAt: -1e9 }], sessionStartedAt: -1e9 }).changed).toBe(true);
  });

  it("names a tab by its title, else its URL, else a fallback", () => {
    expect(getTitle("Inbox", "https://a.com/", "New tab")).toBe("Inbox");
    expect(getTitle("", "https://a.com/", "New tab")).toBe("https://a.com/");
    expect(getTitle("", "", "New tab")).toBe("New tab");
  });

  it("finds no site for a host that is only www", () => {
    expect(getSiteHost("https://www./")).toBeNull();
  });
});

describe("searchTabs sorting", () => {
  const view = (id: number, openedAt: number, visits: number, lastVisitedAt: number | null): TTabView => ({
    id,
    windowId: 1,
    index: 0,
    title: `Tab ${id}`,
    url: `https://${id}.com/`,
    host: `${id}.com`,
    favicon: null,
    pinned: false,
    audible: false,
    discarded: false,
    kept: false,
    reminderAt: null,
    openedAt,
    estimated: false,
    visits,
    lastVisitedAt,
  });

  const tabs = [view(1, 100, 2, null), view(2, 100, 5, 300), view(3, 50, 2, null), view(4, 100, 5, 300)];
  const ids = (sort: "oldest" | "newest" | "recent" | "visits") => searchTabs(tabs, "", sort).map(tab => tab.id);

  it("sorts, breaking ties by age and then by id", () => {
    expect(ids("oldest")).toEqual([3, 1, 2, 4]);
    expect(ids("newest")).toEqual([3, 1, 2, 4].reverse().sort((a, b) => (a === 3 ? 1 : b === 3 ? -1 : a - b)));
    expect(ids("recent")).toEqual([2, 4, 3, 1]);
    expect(ids("visits")).toEqual([2, 4, 3, 1]);
  });
});

describe("ranks in every language", () => {
  it.each(LOCALES)("%s describes the only, oldest, newest and middle tabs", (locale) => {
    const rank = (position: number, count: number) => describeRank(locale, position, count, CATALOGS[locale].rankWords);
    const results = [rank(1, 1), rank(1, 5), rank(5, 5), rank(3, 5)];

    expect(new Set(results.map(result => result.rank)).size).toBe(4);
    results.forEach(result => expect(result.rank && result.among).toBeTruthy());
  });
});
