import { describe, expect, it } from "vitest";

import { HOUR, MINUTE } from "../../src/lib/constants/time.constant.ts";
import { buildPunchCard, changeOf, hueOf, layoutStrip, peakSeries, startOfWeek, sumDays, summarizeDay, summarizeWeek } from "../../src/lib/helpers/insights.helper.ts";



// A Wednesday.
const TODAY = new Date(2026, 11, 16);
const at = (day: number, hour: number, minute = 0) => new Date(2026, 11, day, hour, minute).getTime();
const site = (host: string, days: Record<string, { opened: number; visits: number; time?: number }>) => ({ host, opened: 0, visits: 0, lastSeenAt: 0, favicon: null, days });

describe("weeks", () => {
  it("finds the first day of a week, whatever day weeks start on", () => {
    expect(startOfWeek(TODAY, 0).getDate()).toBe(13);
    expect(startOfWeek(TODAY, 1).getDate()).toBe(14);
    expect(startOfWeek(TODAY, 6).getDate()).toBe(12);
  });

  it("adds up a run of days", () => {
    const days = { "2026-12-14": { opened: 1, visits: 2, time: 3 }, "2026-12-15": { opened: 0, visits: 0 }, "2026-12-16": { opened: 1, visits: 0 } };

    expect(sumDays(days, new Date(2026, 11, 13), 4)).toEqual({ time: 3, opened: 2, visits: 2, activeDays: 2 });
  });

  it("recaps this week so far next to the same days of the last, with the top site and the busiest day", () => {
    const days = {
      "2026-12-08": { opened: 5, visits: 5, time: HOUR },
      // Later in last week than today is in this one, so it is left out of the comparison.
      "2026-12-11": { opened: 50, visits: 50, time: 9 * HOUR },
      "2026-12-14": { opened: 2, visits: 3, time: 2 * HOUR },
      "2026-12-15": { opened: 9, visits: 9 },
      "2026-12-16": { opened: 1, visits: 1, time: 3 * HOUR },
    };
    const sites = [
      site("a.com", { "2026-12-14": { opened: 1, visits: 1, time: 2 * HOUR }, "2026-12-01": { opened: 1, visits: 0, time: 9 * HOUR } }),
      site("b.com", { "2026-12-16": { opened: 1, visits: 1, time: 3 * HOUR }, "2026-12-15": { opened: 1, visits: 0 } }),
      site("c.com", {}),
    ];

    const recap = summarizeWeek(days, sites, TODAY, 1);

    expect(recap.current).toEqual({ time: 5 * HOUR, opened: 12, visits: 13, activeDays: 3 });
    expect(recap.previous).toEqual({ time: HOUR, opened: 5, visits: 5, activeDays: 1 });
    expect(recap.topSite).toEqual({ host: "b.com", time: 3 * HOUR, visits: 1 });
    expect(recap.busiestDay?.day).toBe("2026-12-16");

    // Without time counted, visits and opens decide.
    const counts = summarizeWeek({ "2026-12-15": { opened: 9, visits: 9 }, "2026-12-16": { opened: 1, visits: 1 } }, [site("a.com", { "2026-12-15": { opened: 2, visits: 1 } })], TODAY, 1);

    expect(counts.busiestDay?.day).toBe("2026-12-15");
    expect(counts.topSite).toEqual({ host: "a.com", time: 0, visits: 1 });
    expect(summarizeWeek({}, [], TODAY, 1)).toEqual(expect.objectContaining({ topSite: null, busiestDay: null }));
  });

  it("tells the change from one number to the next", () => {
    expect(changeOf(0, 5)).toBeNull();
    expect(changeOf(4, 5)).toBe(25);
    expect(changeOf(4, 3)).toBe(-25);
  });
});

describe("days", () => {
  it("details a day's sites, the most time first", () => {
    const sites = [
      site("a.com", { "2026-12-16": { opened: 3, visits: 1 } }),
      site("b.com", { "2026-12-16": { opened: 0, visits: 0, time: HOUR } }),
      site("c.com", { "2026-12-16": { opened: 0, visits: 0 } }),
      site("d.com", { "2026-12-16": { opened: 1, visits: 3 } }),
      site("e.com", {}),
    ];

    const summary = summarizeDay("2026-12-16", { "2026-12-16": { opened: 4, visits: 4, time: HOUR } }, sites);

    expect(summary.counts).toEqual({ opened: 4, visits: 4, time: HOUR });
    expect(summary.sites.map(entry => entry.host)).toEqual(["b.com", "a.com", "d.com"]);
    expect(summarizeDay("2026-01-01", {}, []).counts).toEqual({ opened: 0, visits: 0 });
  });

  it("lays out a day's timeline from its first to its last hour", () => {
    expect(layoutStrip([], "2026-12-16")).toBeNull();

    const strip = layoutStrip([["a.com", at(16, 9, 30), at(16, 10)], ["b.com", at(16, 10, 30), at(16, 10, 45)]], "2026-12-16")!;

    expect(strip.hours).toEqual([9, 10, 11]);
    expect(strip.from).toBe(at(16, 9));
    expect(strip.to).toBe(at(16, 11));
    expect(strip.blocks.map(block => [block.left, block.width])).toEqual([[25, 25], [75, 12.5]]);

    const point = layoutStrip([["a.com", at(16, 9), at(16, 9)]], "2026-12-16")!;

    expect(point.hours).toEqual([9, 10]);
  });

  it("adds up time per weekday and hour, splitting stretches at each hour", () => {
    const grid = buildPunchCard({ "2026-12-16": [["a.com", at(16, 9, 30), at(16, 10, 15)]] }, 1);

    // Wednesday is the third day of a week starting on Monday.
    expect(grid[2]?.[9]).toBe(30 * MINUTE);
    expect(grid[2]?.[10]).toBe(15 * MINUTE);
    expect(grid.flat().reduce((sum, value) => sum + value, 0)).toBe(45 * MINUTE);
  });

  it("lists the most tabs open on each of the last days", () => {
    expect(peakSeries({ "2026-12-15": { opened: 0, visits: 0, peak: 12 } }, TODAY, 3)).toEqual([
      { day: "2026-12-14", peak: null },
      { day: "2026-12-15", peak: 12 },
      { day: "2026-12-16", peak: null },
    ]);
  });

  it("gives each site a steady hue", () => {
    expect(hueOf("github.com")).toBe(hueOf("github.com"));
    expect(hueOf("github.com")).toBeGreaterThanOrEqual(0);
    expect(hueOf("github.com")).toBeLessThan(360);
  });
});
