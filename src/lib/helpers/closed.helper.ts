import type { TNullable } from "@eoussama/core";

import type { TClosedRecord, TTabRecord } from "../types/tab.type.ts";

import type { TTaken } from "./closest.helper.ts";

import { SECOND } from "../constants/time.constant.ts";
import { CLOSED_LIMIT, CLOSED_TTL } from "../constants/tracking.constant.ts";
import { takeClosest } from "./closest.helper.ts";



/**
 * @description
 * Drop the records of tabs closed too long ago to be reopened with their age
 *
 * @param closed - The remembered records
 * @param now - The current time in milliseconds since the epoch
 * @returns The records still worth keeping
 */
export function forgetExpired(closed: Array<TClosedRecord>, now: number): Array<TClosedRecord> {
  return closed.filter(entry => now - entry.closedAt < CLOSED_TTL);
}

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
  return [{ ...record, closedAt: now }, ...forgetExpired(closed, now)].slice(0, CLOSED_LIMIT);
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
export function takeClosed(closed: Array<TClosedRecord>, url: string, closedAt: number): TNullable<TTaken<TClosedRecord>> {
  return takeClosest(closed, entry => entry.url === url && Math.abs(entry.closedAt - closedAt) < 5 * SECOND, entry => Math.abs(entry.closedAt - closedAt));
}

/**
 * @description
 * Turn a closed record back into a record for the tab reopening it
 *
 * @param entry - The closed record
 * @param index - The position of the reopened tab
 * @returns The record
 */
export function fromClosed(entry: TClosedRecord, index: number): TTabRecord {
  const { closedAt: _, ...record } = entry;

  return { ...record, index };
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
