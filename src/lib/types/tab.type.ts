import type { TNullable } from "@eoussama/core";



/**
 * @description
 * What TabTime remembers about an open tab
 */
export type TTabRecord = {
  /**
   * @description
   * Last known URL, empty while the tab has not committed a URL yet
   */
  url: string;

  /**
   * @description
   * Position of the tab in its window, used to tell apart restored tabs that share a URL
   */
  index: number;

  /**
   * @description
   * When the tab was opened, in milliseconds since the epoch
   */
  openedAt: number;

  /**
   * @description
   * True when the tab was already open before TabTime saw it, which makes openedAt the latest it could have been opened
   */
  estimated: boolean;

  /**
   * @description
   * Number of times the tab was switched to
   */
  visits: number;

  /**
   * @description
   * When the tab was last switched to, in milliseconds since the epoch
   */
  lastVisitedAt: TNullable<number>;

  /**
   * @description
   * True when the user keeps the tab. Missing in records saved before tabs could be kept.
   */
  kept?: boolean;
};

/**
 * @description
 * Tab records keyed by tab id
 */
export type TTabRecords = Record<string, TTabRecord>;

/**
 * @description
 * Record of a tab that disappeared without being closed by the user,
 * kept for a short while so a restored tab can take it back
 */
export type TOrphan = TTabRecord & {
  /**
   * @description
   * When the record lost its tab, in milliseconds since the epoch
   */
  orphanedAt: number;
};

/**
 * @description
 * The parts of a browser tab needed to reconcile records
 */
export type TLiveTab = {
  id: number;

  /**
   * @description
   * Committed URL, empty while the first page is loading
   */
  url: string;

  /**
   * @description
   * URL being loaded, if any
   */
  pendingUrl?: string;

  index: number;
  lastAccessed?: number;
};

/**
 * @description
 * Record of a tab the user closed, kept for a while so reopening the tab brings back its age
 */
export type TClosedRecord = TTabRecord & {
  /**
   * @description
   * When the tab was closed, in milliseconds since the epoch
   */
  closedAt: number;
};
