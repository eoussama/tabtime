import type { TLiveTab, TOrphan, TTabRecord } from "../../src/lib/types/tab.type.ts";

import assert from "node:assert/strict";
import { describe, it } from "vitest";

import { ORPHAN_TTL } from "../../src/lib/constants/tracking.constant.ts";
import { estimateRecord, isAdoptable, isBlankPage, reconcileTabs, takeOrphan, toOrphan } from "../../src/lib/helpers/reconcile.helper.ts";



const NOW = 1_800_000_000_000;
const HOUR = 60 * 60 * 1000;

function record(url: string, index: number, openedAt: number, extra: Partial<TTabRecord> = {}): TTabRecord {
  return { url, index, openedAt, estimated: false, visits: 0, lastVisitedAt: null, ...extra };
}

function orphan(url: string, index: number, openedAt: number, orphanedAt: number): TOrphan {
  return { ...record(url, index, openedAt), orphanedAt };
}

function tab(id: number, url: string, index: number, extra: Partial<TLiveTab> = {}): TLiveTab {
  return { id, url, index, ...extra };
}

describe("reconcileTabs", () => {
  it("keeps records whose tab is still open", () => {
    const records = { 1: record("https://a.com/", 0, NOW - HOUR) };
    const result = reconcileTabs({ live: [tab(1, "https://a.com/", 0)], records, orphans: [], now: NOW, sessionStartedAt: NOW - HOUR, sameSession: true });

    assert.deepEqual(result.records, records);
    assert.deepEqual(result.orphans, []);
    assert.equal(result.changed, false);
  });

  it("keeps a record by id within a session, even when its tab navigated since", () => {
    const records = { 1: record("https://a.com/", 0, NOW - HOUR) };
    const result = reconcileTabs({ live: [tab(1, "https://b.com/", 0)], records, orphans: [], now: NOW, sessionStartedAt: NOW - 2 * HOUR, sameSession: true });

    assert.equal(result.records[1]?.openedAt, NOW - HOUR);
    assert.equal(result.records[1]?.url, "https://a.com/");
  });

  it("leaves new and closed tabs to the event handlers within a session", () => {
    const records = { 1: record("https://a.com/", 0, NOW - HOUR), 2: record("https://b.com/", 1, NOW - HOUR) };
    const result = reconcileTabs({ live: [tab(1, "https://a.com/", 0), tab(9, "https://c.com/", 1)], records, orphans: [], now: NOW, sessionStartedAt: NOW - 2 * HOUR, sameSession: true });

    assert.equal(result.records[9], undefined, "the new tab is recorded by onCreated, not estimated");
    assert.deepEqual(result.records[2], records[2], "the closed tab is handled by onRemoved, not orphaned");
    assert.deepEqual(result.orphans, []);
    assert.equal(result.changed, false);
  });

  it("updates the index of a tab that moved", () => {
    const records = { 1: record("https://a.com/", 0, NOW - HOUR) };
    const result = reconcileTabs({ live: [tab(1, "https://a.com/", 3)], records, orphans: [], now: NOW, sessionStartedAt: NOW - HOUR, sameSession: true });

    assert.equal(result.records[1]?.index, 3);
    assert.equal(result.changed, true);
  });

  it("matches restored tabs by URL after a restart, when tab ids changed", () => {
    const records = {
      1: record("https://a.com/", 0, NOW - 48 * HOUR),
      2: record("https://b.com/", 1, NOW - 24 * HOUR),
    };

    const result = reconcileTabs({
      live: [tab(7, "https://a.com/", 0), tab(8, "https://b.com/", 1)],
      records,
      orphans: [],
      now: NOW,
      sessionStartedAt: NOW,
      sameSession: false,
    });

    assert.equal(result.records[7]?.openedAt, NOW - 48 * HOUR);
    assert.equal(result.records[8]?.openedAt, NOW - 24 * HOUR);
    assert.equal(result.records[7]?.estimated, false);
    assert.deepEqual(result.orphans, []);
  });

  it("does not trust a reused tab id with a different URL after a restart", () => {
    const records = { 1: record("https://a.com/", 0, NOW - 48 * HOUR) };
    const result = reconcileTabs({ live: [tab(1, "https://b.com/", 0)], records, orphans: [], now: NOW, sessionStartedAt: NOW, sameSession: false });

    assert.equal(result.records[1]?.estimated, true);
    assert.equal(result.orphans.length, 1);
    assert.equal(result.orphans[0]?.url, "https://a.com/");
  });

  it("does not trust a reused tab id on a new tab page after a restart", () => {
    const records = { 1: record("edge://newtab/", 0, NOW - 48 * HOUR) };
    const result = reconcileTabs({ live: [tab(1, "edge://newtab/", 0)], records, orphans: [], now: NOW, sessionStartedAt: NOW, sameSession: false });

    assert.equal(result.records[1]?.estimated, true);
    assert.equal(result.records[1]?.openedAt, NOW);
  });

  it("tells apart restored tabs that share a URL by their position", () => {
    const records = {
      1: record("https://a.com/", 0, NOW - 3 * HOUR),
      2: record("https://a.com/", 5, NOW - 9 * HOUR),
    };

    const result = reconcileTabs({
      live: [tab(10, "https://a.com/", 5), tab(11, "https://a.com/", 0)],
      records,
      orphans: [],
      now: NOW,
      sessionStartedAt: NOW,
      sameSession: false,
    });

    assert.equal(result.records[10]?.openedAt, NOW - 9 * HOUR);
    assert.equal(result.records[11]?.openedAt, NOW - 3 * HOUR);
  });

  it("matches a restored tab that is still loading by its pending URL", () => {
    const records = { 1: record("https://a.com/", 0, NOW - 5 * HOUR) };
    const result = reconcileTabs({
      live: [tab(4, "", 0, { pendingUrl: "https://a.com/" })],
      records,
      orphans: [],
      now: NOW,
      sessionStartedAt: NOW,
      sameSession: false,
    });

    assert.equal(result.records[4]?.openedAt, NOW - 5 * HOUR);
  });

  it("adopts orphans left by a window closed when the browser quit, days ago", () => {
    const orphans = [orphan("https://a.com/", 0, NOW - 72 * HOUR, NOW - 48 * HOUR)];
    const result = reconcileTabs({ live: [tab(3, "https://a.com/", 0)], records: {}, orphans, now: NOW, sessionStartedAt: NOW, sameSession: false });

    assert.equal(result.records[3]?.openedAt, NOW - 72 * HOUR);
    assert.deepEqual(result.orphans, []);
  });

  it("drops orphans that can no longer be adopted", () => {
    const orphans = [orphan("https://a.com/", 0, NOW - 72 * HOUR, NOW - 48 * HOUR)];
    const result = reconcileTabs({ live: [], records: {}, orphans, now: NOW, sessionStartedAt: NOW - HOUR, sameSession: true });

    assert.deepEqual(result.orphans, []);
    assert.equal(result.changed, true);
  });

  it("estimates tabs it has never seen from when they were last accessed", () => {
    const result = reconcileTabs({
      live: [tab(1, "https://a.com/", 0, { lastAccessed: NOW - 6 * HOUR }), tab(2, "https://b.com/", 1)],
      records: {},
      orphans: [],
      now: NOW,
      sessionStartedAt: NOW,
      sameSession: false,
    });

    assert.deepEqual(result.records[1], { url: "https://a.com/", index: 0, openedAt: NOW - 6 * HOUR, estimated: true, visits: 0, lastVisitedAt: NOW - 6 * HOUR });
    assert.equal(result.records[2]?.openedAt, NOW);
    assert.equal(result.records[2]?.estimated, true);
  });
});

describe("takeOrphan", () => {
  it("never matches an empty URL", () => {
    assert.equal(takeOrphan([orphan("", 0, NOW, NOW)], "", 0), null);
  });

  it("never matches blank or new tab pages", () => {
    for (const url of ["about:blank", "about:newtab", "edge://newtab/", "chrome://newtab/", "chrome://new-tab-page/"]) {
      assert.equal(isBlankPage(url), true, url);
      assert.equal(takeOrphan([orphan(url, 0, NOW - HOUR, NOW)], url, 0), null, url);
    }

    assert.equal(isBlankPage("edge://settings/"), false);
    assert.equal(isBlankPage("https://newtab.example.com/"), false);
  });

  it("returns the remaining orphans", () => {
    const orphans = [orphan("https://a.com/", 0, NOW, NOW), orphan("https://b.com/", 1, NOW, NOW)];
    const taken = takeOrphan(orphans, "https://b.com/", 1);

    assert.equal(taken?.item.url, "https://b.com/");
    assert.deepEqual(taken?.rest.map(item => item.url), ["https://a.com/"]);
  });
});

describe("isAdoptable", () => {
  it("counts from the orphaning or the session start, whichever is later", () => {
    const old = orphan("https://a.com/", 0, NOW - 10 * HOUR, NOW - 5 * HOUR);

    assert.equal(isAdoptable(old, NOW, NOW - 1000), true);
    assert.equal(isAdoptable(old, NOW, NOW - ORPHAN_TTL), false);
    assert.equal(isAdoptable(toOrphan(record("https://a.com/", 0, NOW - HOUR), NOW - 1000), NOW, NOW - HOUR), true);
  });
});

describe("estimateRecord", () => {
  it("never puts the open time in the future", () => {
    assert.equal(estimateRecord(tab(1, "https://a.com/", 0, { lastAccessed: NOW + HOUR }), NOW).openedAt, NOW);
  });
});
