import type { TNullable } from "@eoussama/core";

import type { TClosedRecord, TTabRecord } from "../types/tab.type.ts";

import { CLOSED_LIMIT, CLOSED_TTL } from "../constants/tracking.constant.ts";



/**
 * @description
 * Remember the record of a tab the user closed, so reopening it can bring back its age.
 * The newest records come first; old and extra ones are dropped.
 *
 * @param closed - The remembered records
 * @param record - The record of the closed tab
 * @param now - The current time in milliseconds since the epoch
 * @returns The updated records
 */
export function rememberClosed(closed: Array<TClosedRecord>, record: TTabRecord, now: number): Array<TClosedRecord> {
  return [{ ...record, closedAt: now }, ...closed.filter(entry => now - entry.closedAt < CLOSED_TTL)].slice(0, CLOSED_LIMIT);
}

/**
 * @description
 * Find the record of a closed tab the browser is about to reopen.
 * The browser reports when it closed the tab, so the record must have the same URL and a close time within a few seconds.
 * A new tab on the same URL is never matched, since only explicit reopening calls this.
 *
 * @param closed - The remembered records
 * @param url - The URL of the tab being reopened
 * @param closedAt - When the browser says the tab was closed, in milliseconds since the epoch
 * @returns The matching record and the remaining ones, or null when none matches
 */
export function takeClosed(closed: Array<TClosedRecord>, url: string, closedAt: number): TNullable<{ record: TClosedRecord; rest: Array<TClosedRecord> }> {
  let best = -1;

  closed.forEach((entry, index) => {
    const distance = Math.abs(entry.closedAt - closedAt);
    const current = closed[best];

    if (entry.url === url && distance < 5000 && (!current || distance < Math.abs(current.closedAt - closedAt))) {
      best = index;
    }
  });

  const record = closed[best];

  return record ? { record, rest: closed.filter((_, index) => index !== best) } : null;
}

/**
 * @description
 * Convert the close time the sessions API reports to milliseconds.
 * Chromium browsers report seconds, Firefox reports milliseconds.
 *
 * @param lastModified - The reported close time
 * @returns The close time in milliseconds since the epoch
 */
export function toMilliseconds(lastModified: number): number {
  return lastModified < 1e12 ? lastModified * 1000 : lastModified;
}
