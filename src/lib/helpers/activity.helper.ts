import type { TNullable, TUnsafe } from "@eoussama/core";

import type { TAccessKind, TDayCounts, TDayKey, TDays, TSite } from "../types/activity.type.ts";



/**
 * @description
 * Total accesses of a day
 *
 * @param counts - The day counts
 * @returns The number of opens and visits
 */
export function getTotal(counts: TUnsafe<TDayCounts>): number {
  return counts ? counts.opened + counts.visits : 0;
}

/**
 * @description
 * Count an access on a day, in place
 *
 * @param days - The daily counts to update
 * @param day - The day of the access
 * @param kind - The kind of access
 */
export function countDay(days: TDays, day: TDayKey, kind: TAccessKind): void {
  const counts = days[day] ?? { opened: 0, visits: 0 };

  // Replace the counts rather than mutate them, they may be shared with a copied map.
  days[day] = { ...counts, [kind]: counts[kind] + 1 };
}

/**
 * @description
 * Count an access to a site
 *
 * @param site - The stored site, if any
 * @param host - The site host
 * @param day - The day of the access
 * @param kind - The kind of access
 * @param now - The current time in milliseconds since the epoch
 * @returns The updated site
 */
export function countSite(site: TUnsafe<TSite>, host: string, day: TDayKey, kind: TAccessKind, now: number): TSite {
  const next: TSite = site
    ? { ...site, days: { ...site.days } }
    : { host, opened: 0, visits: 0, lastSeenAt: now, favicon: null, days: {} };

  next[kind] += 1;
  next.lastSeenAt = now;
  countDay(next.days, day, kind);

  return next;
}

/**
 * @description
 * Drop the days older than a given day
 *
 * @param days - The daily counts
 * @param oldest - The oldest day to keep
 * @returns The kept days
 */
export function pruneDays(days: TDays, oldest: TDayKey): TDays {
  return Object.fromEntries(Object.entries(days).filter(([day]) => day >= oldest));
}

/**
 * @description
 * Drop the history of a site older than a given day
 *
 * @param site - The site
 * @param oldest - The oldest day to keep
 * @returns The pruned site, or null when it has no history left
 */
export function pruneSite(site: TSite, oldest: TDayKey): TNullable<TSite> {
  const days = pruneDays(site.days, oldest);

  if (Object.keys(days).length === 0) {
    return null;
  }

  return { ...site, days };
}
