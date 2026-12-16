import type { TNullable } from "@eoussama/core";

import type { TLiveTab, TOrphan, TTabRecord, TTabRecords } from "../types/tab.type.ts";
import type { TTaken } from "./closest.helper.ts";

import { ORPHAN_TTL } from "../constants/tracking.constant.ts";
import { takeClosest } from "./closest.helper.ts";



/**
 * @description
 * Input of a reconciliation
 */
export type TReconcileInput = {
  /**
   * @description
   * Tabs that are open right now
   */
  live: Array<TLiveTab>;

  /**
   * @description
   * Stored tab records
   */
  records: TTabRecords;

  /**
   * @description
   * Stored orphans
   */
  orphans: Array<TOrphan>;

  /**
   * @description
   * Current time in milliseconds since the epoch
   */
  now: number;

  /**
   * @description
   * When the current browser session started, in milliseconds since the epoch
   */
  sessionStartedAt: number;

  /**
   * @description
   * True when the records were written during the current browser session,
   * in which case the event handlers keep them up to date
   */
  sameSession: boolean;
};

/**
 * @description
 * Output of a reconciliation
 */
export type TReconcileResult = {
  records: TTabRecords;
  orphans: Array<TOrphan>;
  changed: boolean;
};

/**
 * @description
 * Create the record of a tab that was just opened
 *
 * @param url - The tab URL, empty when not known yet
 * @param index - The tab position in its window
 * @param now - The current time in milliseconds since the epoch
 * @returns The new record
 */
export function createRecord(url: string, index: number, now: number): TTabRecord {
  return { url, index, openedAt: now, estimated: false, visits: 0, lastVisitedAt: null };
}

/**
 * @description
 * Create the record of a tab that was open before TabTime saw it.
 * A tab cannot be opened after it was last accessed, so that time is the latest it could have opened,
 * and the real age is at least the one shown.
 *
 * @param tab - The live tab
 * @param now - The current time in milliseconds since the epoch
 * @returns The estimated record
 */
export function estimateRecord(tab: TLiveTab, now: number): TTabRecord {
  const accessed = tab.lastAccessed ?? 0;
  const lastAccessed = accessed > 0 ? Math.floor(Math.min(accessed, now)) : null;

  return {
    url: tab.url,
    index: tab.index,
    openedAt: lastAccessed ?? now,
    estimated: true,
    visits: 0,
    lastVisitedAt: lastAccessed,
  };
}

/**
 * @description
 * Turn a record into an orphan
 *
 * @param record - The record that lost its tab
 * @param now - The current time in milliseconds since the epoch
 * @returns The orphan
 */
export function toOrphan(record: TTabRecord, now: number): TOrphan {
  return { ...record, orphanedAt: now };
}

/**
 * @description
 * Turn an orphan back into a record for the tab that takes it
 *
 * @param orphan - The orphan
 * @param index - The position of the tab taking it
 * @returns The record
 */
export function fromOrphan(orphan: TOrphan, index: number): TTabRecord {
  const { orphanedAt: _, ...record } = orphan;

  return { ...record, index };
}

/**
 * @description
 * Check if an orphan can still be taken back by a restored tab.
 * Orphans stay available for a while after they lose their tab, and for a while after the browser starts,
 * so tabs closed when the browser quit can be matched whenever the browser starts again.
 *
 * @param orphan - The orphan
 * @param now - The current time in milliseconds since the epoch
 * @param sessionStartedAt - When the current browser session started
 * @returns True if the orphan can be adopted, false otherwise
 */
export function isAdoptable(orphan: TOrphan, now: number, sessionStartedAt: number): boolean {
  return now - Math.max(orphan.orphanedAt, sessionStartedAt) < ORPHAN_TTL;
}

/**
 * @description
 * Check if a URL is a blank or new tab page. Every session has some,
 * so matching them by URL would hand a fresh new tab the age of an old one.
 *
 * @param url - The tab URL
 * @returns True if the URL is a blank or new tab page, false otherwise
 */
export function isBlankPage(url: string): boolean {
  return /^(?:about:(?:blank|newtab|home|privatebrowsing)$|(?:chrome|edge|brave|vivaldi|opera):\/\/(?:newtab|new-tab-page)\/?$|chrome-search:)/i.test(url);
}

/**
 * @description
 * Take the orphan that best matches a tab: same URL, closest position.
 * Blank and new tab pages never match.
 *
 * @param orphans - The orphans to pick from
 * @param url - The tab URL
 * @param index - The tab position in its window
 * @returns The matching orphan and the remaining ones, or null when none matches
 */
export function takeOrphan(orphans: Array<TOrphan>, url: string, index: number): TNullable<TTaken<TOrphan>> {
  if (!url || isBlankPage(url)) {
    return null;
  }

  return takeClosest(orphans, orphan => orphan.url === url, orphan => Math.abs(orphan.index - index));
}

/**
 * @description
 * Keep the records of a running session as they are, only following tabs that moved.
 * The background often wakes up because a tab was just opened or closed, and that event
 * is handled right after the reconciliation. Estimating or orphaning those tabs here would
 * take their lifecycle away from the event handlers, so unknown and missing tabs are left to them.
 *
 * @param input - The live tabs and the stored state
 * @returns The reconciled records and orphans
 */
function reconcileSession(input: TReconcileInput): TReconcileResult {
  const { live, records, orphans, now, sessionStartedAt } = input;
  const next: TTabRecords = { ...records };
  let changed = false;

  for (const tab of live) {
    const key = String(tab.id);
    const record = records[key];

    if (record && record.index !== tab.index) {
      next[key] = { ...record, index: tab.index };
      changed = true;
    }
  }

  const pool = orphans.filter(orphan => isAdoptable(orphan, now, sessionStartedAt));

  return { records: next, orphans: pool, changed: changed || pool.length !== orphans.length };
}

/**
 * @description
 * Make the stored records match the tabs that are open right now.
 *
 * Within a running session, records are kept as they are, see reconcileSession.
 * When a browser session starts:
 *
 * - A record whose tab id and URL both match is kept, since tab ids are reused across sessions.
 * - Restored tabs get new ids, so unmatched tabs take an orphan or a leftover record with the same URL.
 * - Tabs that match nothing were open before TabTime saw them, and get an estimated record.
 * - Leftover records become orphans, and orphans that can no longer be adopted are dropped.
 *
 * @param input - The live tabs and the stored state
 * @returns The reconciled records and orphans
 */
export function reconcileTabs(input: TReconcileInput): TReconcileResult {
  if (input.sameSession) {
    return reconcileSession(input);
  }

  const { live, records, orphans, now, sessionStartedAt } = input;
  const next: TTabRecords = {};
  const matched = new Set<string>();
  const unmatched: Array<TLiveTab> = [];

  for (const tab of live) {
    const key = String(tab.id);
    const record = records[key];

    // Every session opens on a new tab page, so a matching blank page says nothing about its age.
    if (record && record.url === tab.url && !isBlankPage(tab.url)) {
      next[key] = record.index === tab.index ? record : { ...record, index: tab.index };
      matched.add(key);
    }
    else {
      unmatched.push(tab);
    }
  }

  const leftovers = Object.entries(records)
    .filter(([key]) => !matched.has(key))
    .map(([, record]) => toOrphan(record, now));

  let pool = [...leftovers, ...orphans.filter(orphan => isAdoptable(orphan, now, sessionStartedAt))];

  for (const tab of unmatched) {
    // Stryker disable next-line StringLiteral: an address nothing matches finds no orphan, as an empty one does
    const taken = takeOrphan(pool, tab.url || tab.pendingUrl || "", tab.index);

    if (taken) {
      pool = taken.rest;
      next[String(tab.id)] = fromOrphan(taken.item, tab.index);
    }
    else {
      next[String(tab.id)] = estimateRecord(tab, now);
    }
  }

  const changed = JSON.stringify(next) !== JSON.stringify(records) || JSON.stringify(pool) !== JSON.stringify(orphans);

  return { records: next, orphans: pool, changed };
}
