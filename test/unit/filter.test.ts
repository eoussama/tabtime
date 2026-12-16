import type { TClosedView } from "../../src/lib/types/view.type.ts";

import { describe, expect, it } from "vitest";

import { DAY, HOUR, MINUTE } from "../../src/lib/constants/time.constant.ts";
import { describeSpan } from "../../src/lib/helpers/duration.helper.ts";
import {
  countTabFilters,
  filterClosed,
  filterTabs,
  findDuplicates,
  getExtraCopies,
  isClosable,
  lastLookedAt,
  pageKey,
} from "../../src/lib/helpers/filter.helper.ts";
import { en } from "../../src/lib/i18n/messages/en.ts";
import { tabView } from "./fakes.ts";



const NOW = 100 * DAY;
const context = { now: NOW, forgottenAfter: 7 * DAY, ignoreHash: true, currentTabId: 1 };

describe("tab filters", () => {
  const tabs = [
    tabView(1, { url: "https://a.com/", openedAt: NOW - 30 * DAY }),
    tabView(2, { url: "https://a.com/#top", openedAt: NOW - 20 * DAY, lastVisitedAt: NOW - 8 * DAY }),
    tabView(3, { url: "https://b.com/", openedAt: NOW - DAY, pinned: true, audible: true }),
    tabView(4, { url: "https://c.com/", openedAt: NOW - 10 * DAY, kept: true, discarded: true }),
    tabView(5, { url: "", openedAt: NOW, reminderAt: NOW + HOUR }),
    tabView(6, { url: "", openedAt: NOW }),
  ];

  it("finds when a tab was last looked at", () => {
    expect(lastLookedAt(tabView(1, { openedAt: 5, lastVisitedAt: 9 }))).toBe(9);
    expect(lastLookedAt(tabView(1, { openedAt: 5 }))).toBe(5);
  });

  it("treats addresses that differ after # as one page, unless told otherwise", () => {
    expect(pageKey("https://a.com/x#y", true)).toBe("https://a.com/x");
    expect(pageKey("https://a.com/x#y", false)).toBe("https://a.com/x#y");
    expect(findDuplicates(tabs, false)).toEqual([]);
    expect(findDuplicates(tabs, true).map(group => group.map(tab => tab.id))).toEqual([[1, 2]]);
    // Copies opened at the same moment keep a stable order.
    expect(findDuplicates([tabView(9, { url: "https://x.com/" }), tabView(8, { url: "https://x.com/" })], true)[0]?.map(tab => tab.id)).toEqual([8, 9]);
  });

  it("narrows the tabs to each filter", () => {
    const ids = (filter: Parameters<typeof filterTabs>[1]) => filterTabs(tabs, filter, context).map(tab => tab.id);

    expect(ids("all")).toEqual([1, 2, 3, 4, 5, 6]);
    expect(ids("forgotten")).toEqual([2, 4]);
    expect(ids("duplicates")).toEqual([1, 2]);
    expect(ids("kept")).toEqual([4]);
    expect(ids("pinned")).toEqual([3]);
    expect(ids("audible")).toEqual([3]);
    expect(ids("sleeping")).toEqual([4]);
    expect(ids("reminders")).toEqual([5]);
    expect(countTabFilters(tabs, context)).toEqual({ all: 6, forgotten: 2, duplicates: 2, kept: 1, pinned: 1, audible: 1, sleeping: 1, reminders: 1 });
  });

  it("never closes kept, pinned, current or playing tabs in bulk", () => {
    expect(isClosable(tabView(2), 1)).toBe(true);
    expect(isClosable(tabView(1), 1)).toBe(false);
    expect(isClosable(tabView(2, { kept: true }), 1)).toBe(false);
    expect(isClosable(tabView(2, { pinned: true }), 1)).toBe(false);
    expect(isClosable(tabView(2, { audible: true }), 1)).toBe(false);
  });

  it("keeps the kept, else the current, else the oldest copy of a page", () => {
    const page = (id: number, extra = {}) => tabView(id, { url: "https://p.com/", ...extra });

    expect(getExtraCopies([[page(1, { openedAt: 1 }), page(2, { openedAt: 2 }), page(3, { openedAt: 3 })]], null).map(tab => tab.id)).toEqual([2, 3]);
    expect(getExtraCopies([[page(1, { openedAt: 1 }), page(2, { openedAt: 2 })]], 2).map(tab => tab.id)).toEqual([1]);
    expect(getExtraCopies([[page(1, { openedAt: 1 }), page(2, { openedAt: 2, kept: true }), page(3, { pinned: true })]], null).map(tab => tab.id)).toEqual([1]);
  });
});

describe("closed filters", () => {
  const tab = (url: string, title: string) => ({ url, title, host: null, favicon: null });
  const items: Array<TClosedView> = [
    { kind: "tab", sessionId: "t1", closedAt: 1, tab: tab("https://a.com/", "Alpha"), openFor: null },
    { kind: "window", sessionId: "w1", closedAt: 2, tabs: [tab("https://b.com/", "Beta"), tab("https://c.com/", "Gamma")] },
  ];

  it("narrows by kind and search, a window matching through any of its tabs", () => {
    const ids = (filter: Parameters<typeof filterClosed>[1], query: string) => filterClosed(items, filter, query).map(item => item.sessionId);

    expect(ids("all", "")).toEqual(["t1", "w1"]);
    expect(ids("tabs", "")).toEqual(["t1"]);
    expect(ids("windows", "")).toEqual(["w1"]);
    expect(ids("all", "gamma")).toEqual(["w1"]);
    expect(ids("all", "alpha")).toEqual(["t1"]);
    expect(ids("tabs", "beta")).toEqual([]);
  });
});

describe("describeSpan", () => {
  it("uses the largest unit the span fills exactly", () => {
    expect(describeSpan(DAY, en)).toBe("1 day");
    expect(describeSpan(7 * DAY, en)).toBe("7 days");
    expect(describeSpan(2 * HOUR, en)).toBe("2 hours");
    expect(describeSpan(90 * MINUTE, en)).toBe("90 minutes");
    expect(describeSpan(30 * MINUTE, en)).toBe("30 minutes");
  });
});
