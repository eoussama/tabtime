import type { TNullable } from "@eoussama/core";



/**
 * @description
 * Local calendar day, formatted as YYYY-MM-DD
 */
export type TDayKey = string;

/**
 * @description
 * What happened on a given day
 */
export type TDayCounts = {
  /**
   * @description
   * Number of times a site was opened, in a new tab or by navigating from another site
   */
  opened: number;

  /**
   * @description
   * Number of times a tab was switched to
   */
  visits: number;
};

/**
 * @description
 * Kind of access counted by Tab Time
 */
export type TAccessKind = keyof TDayCounts;

/**
 * @description
 * Daily counts keyed by day
 */
export type TDays = Record<TDayKey, TDayCounts>;

/**
 * @description
 * Activity of a single site
 */
export type TSite = {
  /**
   * @description
   * Host name, without a leading www.
   */
  host: string;

  /**
   * @description
   * Number of times the site was opened
   */
  opened: number;

  /**
   * @description
   * Number of times a tab on the site was switched to
   */
  visits: number;

  /**
   * @description
   * Last time the site was opened or visited, in milliseconds since the epoch
   */
  lastSeenAt: number;

  /**
   * @description
   * Last known favicon URL
   */
  favicon: TNullable<string>;

  /**
   * @description
   * Daily counts for the site
   */
  days: TDays;
};
