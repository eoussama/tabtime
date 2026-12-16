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

  /**
   * @description
   * Time spent with a site in front, in milliseconds. Missing on days from before time was counted.
   */
  time?: number;

  /**
   * @description
   * Most tabs open at once, checked every minute. Only kept in the overall activity, not per site.
   */
  peak?: number;
};

/**
 * @description
 * Kind of access counted by TabTime
 */
export type TAccessKind = "opened" | "visits";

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
   * Time spent with the site in front, in milliseconds. Missing on sites from before time was counted.
   */
  time?: number;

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

/**
 * @description
 * A stretch of time with a site in front: the site, then when the stretch started and ended,
 * in milliseconds since the epoch. Kept short, since a day can hold hundreds of them.
 */
export type TStretch = [host: string, start: number, end: number];

/**
 * @description
 * The stretches of a day, in order
 */
export type TTimeline = Array<TStretch>;

/**
 * @description
 * The site in front right now, and since when
 */
export type TFocus = {
  tabId: number;
  windowId: number;
  host: string;

  /**
   * @description
   * When the site came to the front, in milliseconds since the epoch
   */
  startedAt: number;

  /**
   * @description
   * Last time the background saw the site still in front, in milliseconds since the epoch.
   * A long gap since then means the computer slept or the browser quit.
   */
  seenAt: number;
};
