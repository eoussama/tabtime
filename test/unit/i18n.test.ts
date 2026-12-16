import type { TClosedRecord } from "../../src/lib/types/tab.type.ts";

import assert from "node:assert/strict";
import { describe, expect, it, vi } from "vitest";

import { CLOSED_LIMIT, CLOSED_TTL } from "../../src/lib/constants/tracking.constant.ts";
import { rememberClosed, takeClosed, toMilliseconds } from "../../src/lib/helpers/closed.helper.ts";
import { formatMoment } from "../../src/lib/helpers/date.helper.ts";
import { formatCompact, formatDuration } from "../../src/lib/helpers/duration.helper.ts";
import { CATALOGS } from "../../src/lib/i18n/catalogs.ts";
import { describeRank, formatChange, formatNumber, formatUnit, getDateFormat, plural } from "../../src/lib/i18n/format.ts";
import { getDirection, LANGUAGE_NAMES, LOCALES, matchLocale, resolveLocale } from "../../src/lib/i18n/locales.ts";
import { en } from "../../src/lib/i18n/messages/en.ts";
import { unitsOf } from "./fakes.ts";



const HOUR = 60 * 60 * 1000;

// Sample arguments for every message that takes some.
const SAMPLES: Record<string, Array<unknown>> = {
  ago: ["5m"],
  today: ["9:05"],
  yesterday: ["9:05"],
  onDay: ["Mon, Dec 14", "9:05"],
  searchPlaceholder: [14],
  noMatch: ["git"],
  closeTabNamed: ["Inbox"],
  opened: ["today at 9:05"],
  openedBefore: ["today at 9:05"],
  visited: [3],
  visitedLast: [3, "today at 9:05"],
  closedNamed: ["Inbox"],
  closedWindow: [3],
  closedWasOpen: ["3h"],
  statWindows: [2],
  heatmapLabel: [120, 40, 30],
  dayActivity: [12, 3],
  siteVisits: [5],
  siteOpened: [5],
  showSite: ["5 tab visits", "github.com"],
  showAllSites: ["5 tab visits"],
  privacyNote: [12],
  languageSystem: ["English"],
  version: ["0.1.0"],
  reopenNamed: ["Inbox"],
  filterForgotten: [7],
  closeForgotten: [3],
  closeCopies: [2],
  closedCount: [3],
  closedNoMatch: ["git"],
  spanMinutes: [30],
  spanHours: [2],
  spanDays: [7],
  tabActions: ["Inbox"],
  toolbarToday: ["github.com", "25m"],
  toolbarTodayLimit: ["github.com", "25m", "1h"],
  toolbarTooMany: [52, 50],
  reminderSet: ["15 minutes"],
  tagReminder: ["12m"],
  dailyLimitFor: ["github.com"],
  limitSaved: ["github.com", "30 minutes"],
  limitReachedTitle: ["github.com"],
  limitReachedMessage: ["32m", "30m"],
  removeLimitNamed: ["github.com"],
  daySummary: ["2h", 3, 1],
  timelineLabel: [4],
  timelineGone: [30],
  weekChange: [25],
  weekTopSite: ["github.com", "2h"],
  weekBusiest: ["Monday"],
  punchHint: [19],
  peakMost: [48],
  peakLabel: [30, 48],
  peakDay: [12],
  siteTime: ["2h"],
  weekAuto: ["Monday"],
};

// Messages that name the # character itself, rather than holding a plural placeholder.
const LITERAL_HASH = new Set(["settingIgnoreHash", "settingIgnoreHashHint"]);

describe("catalogs", () => {
  for (const locale of LOCALES) {
    it(`${locale} has every message, and none is empty or broken`, () => {
      const messages = CATALOGS[locale];

      assert.deepEqual(Object.keys(messages).sort(), Object.keys(en).sort());
      assert.deepEqual(Object.keys(messages.hints).sort(), Object.keys(en.hints).sort());
      assert.ok(messages.madeBy.includes("{author}"), `${locale}.madeBy has no {author}`);

      // Rank words hold plural forms with # placeholders, so they are checked through the ranks they produce.
      const ranks = [[1, 1], [1, 5], [5, 5], [3, 5]].map(([rank, count]) => describeRank(locale, rank!, count!, messages.rankWords));

      for (const [key, value] of Object.entries(messages)) {
        const outputs = typeof value === "function"
          ? [JSON.stringify((value as (...args: Array<unknown>) => unknown)(...(SAMPLES[key] ?? [])))]
          : [JSON.stringify(key === "rankWords" ? ranks : value)];

        for (const output of outputs) {
          assert.ok(output && (output !== "\"\"" || key === "unitSeparator"), `${locale}.${key} is empty`);
          assert.ok(!output.includes("undefined"), `${locale}.${key} contains undefined`);
          assert.ok(!output.includes("#") || LITERAL_HASH.has(key), `${locale}.${key} left a # placeholder`);
        }
      }
    });
  }

  it("keeps the toolbar number within four characters in every language", () => {
    const HOUR = 60 * 60 * 1000;

    for (const locale of LOCALES) {
      const messages = CATALOGS[locale];
      const unit = (value: number, name: Parameters<typeof formatUnit>[1]) => formatUnit(value, name, messages.badgeUnits, "");

      for (const ms of [59 * 60 * 1000, 23 * HOUR, 364 * 24 * HOUR, 9 * 365 * 24 * HOUR]) {
        const text = formatCompact(ms, unit);

        assert.ok([...text].length <= 4, `${locale} badge "${text}" is too long`);
      }
    }
  });

  it("ranks tabs in English", () => {
    const rank = (position: number, count: number) => describeRank("en", position, count, en.rankWords);

    assert.deepEqual(rank(1, 1), { rank: "Only tab", among: "open" });
    assert.deepEqual(rank(1, 14), { rank: "Oldest", among: "of 14 tabs" });
    assert.deepEqual(rank(14, 14), { rank: "Newest", among: "of 14 tabs" });
    assert.deepEqual([2, 3, 4, 11, 12, 13, 21, 22].map(position => rank(position, 30).rank), ["2nd oldest", "3rd oldest", "4th oldest", "11th oldest", "12th oldest", "13th oldest", "21st oldest", "22nd oldest"]);
  });
});

describe("locales", () => {
  it("matches the browser's languages", () => {
    assert.equal(matchLocale(["fr-CA", "en"]), "fr");
    assert.equal(matchLocale(["pt-PT"]), "pt-BR");
    assert.equal(matchLocale(["pt-br"]), "pt-BR");
    assert.equal(matchLocale(["ja", "de-AT"]), "de");
    assert.equal(matchLocale(["ja"]), "en");
    assert.equal(matchLocale([]), "en");
  });

  it("resolves the language setting", () => {
    assert.equal(resolveLocale("system", ["ar-MA"]), "ar");
    assert.equal(resolveLocale("it", ["ar-MA"]), "it");
  });

  it("knows which languages read right to left", () => {
    assert.equal(getDirection("ar"), "rtl");
    assert.equal(getDirection("fr"), "ltr");
  });
});

describe("plural", () => {
  it("follows the rules of each language", () => {
    const forms = { zero: "zero #", one: "one #", two: "two #", few: "few #", many: "many #", other: "other #" };

    assert.deepEqual([0, 1, 2, 3, 11, 100].map(count => plural("ar", count, forms)), ["zero 0", "one 1", "two 2", "few 3", "many 11", "other 100"]);
    assert.equal(plural("fr", 0, { one: "# onglet", other: "# onglets" }), "0 onglet");
    assert.equal(plural("en", 1200, { one: "# tab", other: "# tabs" }), "1,200 tabs");
  });
});

describe("localized formatting", () => {
  it("writes durations with each language's units", () => {
    const ms = 2 * 24 * HOUR + 5 * HOUR;

    assert.equal(formatDuration(ms, unitsOf("fr")), "2j 5h");
    assert.equal(formatDuration(ms, unitsOf("ar")), "2 ي 5 س");
    assert.equal(formatDuration(3 * HOUR + 12 * 60 * 1000, unitsOf("de")), "3h 12min");
  });

  it("describes moments with each language's words", () => {
    const now = new Date(2026, 11, 15, 22, 0).getTime();

    assert.equal(formatMoment(new Date(2026, 11, 15, 21, 5).getTime(), now, "fr", CATALOGS.fr), "aujourd'hui à 21:05");
    assert.equal(formatMoment(new Date(2026, 11, 14, 21, 5).getTime(), now, "de", CATALOGS.de), "gestern um 21:05");
  });
});

describe("closed tabs", () => {
  const record = (url: string, closedAt: number): TClosedRecord => ({ url, index: 0, openedAt: closedAt - HOUR, estimated: false, visits: 2, lastVisitedAt: null, closedAt });

  it("keeps recent records, newest first, up to a limit", () => {
    const now = 10 * CLOSED_TTL;
    let closed: Array<TClosedRecord> = [record("https://old.com/", now - CLOSED_TTL - 1)];

    for (let index = 0; index < CLOSED_LIMIT + 5; index++) {
      closed = rememberClosed(closed, record(`https://${index}.com/`, 0), now);
    }

    assert.equal(closed.length, CLOSED_LIMIT);
    assert.equal(closed[0]?.url, `https://${CLOSED_LIMIT + 4}.com/`);
    assert.ok(!closed.some(entry => entry.url === "https://old.com/"));
  });

  it("finds a closed tab by URL and close time only", () => {
    const closed = [record("https://a.com/", 100_000), record("https://a.com/", 50_000), record("https://b.com/", 100_000)];

    assert.equal(takeClosed(closed, "https://a.com/", 51_000)?.item.closedAt, 50_000);
    assert.equal(takeClosed(closed, "https://a.com/", 60_000), null, "a close time far off never matches");
    assert.equal(takeClosed(closed, "https://c.com/", 100_000), null);
    assert.equal(takeClosed(closed, "https://b.com/", 100_000)?.rest.length, 2);
  });

  it("reads close times in seconds or milliseconds", () => {
    assert.equal(toMilliseconds(1_797_000_000), 1_797_000_000_000);
    assert.equal(toMilliseconds(1_797_000_000_000), 1_797_000_000_000);
  });
});

describe("formatting details", () => {
  it("keeps one format per language and options", () => {
    expect(getDateFormat("sw", { month: "short" })).toBe(getDateFormat("sw", { month: "short" }));
    expect(getDateFormat("sw", { month: "short" })).not.toBe(getDateFormat("sw", { month: "long" }));
  });

  it("builds each number and plural format once per language", () => {
    const numbers = vi.spyOn(Intl, "NumberFormat");
    const rules = vi.spyOn(Intl, "PluralRules");

    formatNumber("sw", 1);
    formatNumber("sw", 2);
    plural("sw", 1, { one: "#", other: "#" });
    plural("sw", 2, { one: "#", other: "#" });
    formatChange("sw", 5);
    formatChange("sw", 6);
    expect(numbers).toHaveBeenCalledTimes(2);
    expect(rules).toHaveBeenCalledTimes(1);
    numbers.mockRestore();
    rules.mockRestore();
  });

  it("writes a change in percent with its sign, in each language", () => {
    assert.equal(formatChange("en", 25), "+25%");
    assert.equal(formatChange("en", -25), "-25%");
    assert.equal(formatChange("en", 0), "0%");
    assert.equal(formatChange("de", 25), "+25\u00A0%");
    assert.equal(formatChange("en", 25), "+25%");
  });

  it("writes the change in percent on a fresh format, whatever was formatted before", async () => {
    vi.resetModules();

    const fresh = await import("../../src/lib/i18n/format.ts");

    assert.equal(fresh.formatChange("en", 25), "+25%");
  });

  it("names every language in itself", () => {
    assert.deepEqual(LANGUAGE_NAMES, { "en": "English", "fr": "Français", "ar": "العربية", "es": "Español", "de": "Deutsch", "it": "Italiano", "pt-BR": "Português (Brasil)" });
    assert.equal(matchLocale(["PT-br"]), "pt-BR");
    assert.equal(matchLocale(["pt"]), "pt-BR");
    assert.equal(matchLocale(["xx", "FR-ca"]), "fr");
  });
});
