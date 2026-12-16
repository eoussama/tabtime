import { DAY, MINUTE, SECOND } from "./time.constant.ts";



/**
 * @description
 * How long a record that lost its tab can be taken back by a restored tab, in milliseconds.
 * Counted from when the record lost its tab, or from the start of the browser session, whichever is later.
 * Kept short since a match is only by URL: a window reopened later than this gives its tabs new ages.
 */
export const ORPHAN_TTL = 10 * MINUTE;

/**
 * @description
 * How long the record of a closed tab is kept, so reopening it brings back its age, in milliseconds
 */
export const CLOSED_TTL = DAY;

/**
 * @description
 * Most records of closed tabs kept at once
 */
export const CLOSED_LIMIT = 25;

/**
 * @description
 * How long after the browser starts tab activations are ignored, in milliseconds.
 * The browser activates a restored tab on its own, which is not a visit.
 */
export const STARTUP_GRACE = 5 * SECOND;

/**
 * @description
 * Number of weeks shown in the activity heatmap
 */
export const HEATMAP_WEEKS = 53;

/**
 * @description
 * Number of days of activity history kept in storage
 */
export const HISTORY_DAYS = HEATMAP_WEEKS * 7;

/**
 * @description
 * Longest favicon URL worth keeping, longer ones are usually inline images
 */
export const MAX_FAVICON_LENGTH = 512;

/**
 * @description
 * Keys used in extension storage
 */
export const STORAGE_KEYS = {
  tabs: "tabs",
  orphans: "orphans",
  closed: "closed",
  activity: "activity",
  sitePrefix: "site:",
  timelinePrefix: "timeline:",
  sessionStartedAt: "sessionStartedAt",
  settings: "settings",
  limits: "limits",
  limitsReached: "limitsReached",
  focus: "focus",
} as const;

/**
 * @description
 * Names of the background alarms
 */
export const ALARMS = {
  sleep: "sleep",
  tick: "tick",
  limit: "limit",
  reminderPrefix: "remind:",
} as const;

/**
 * @description
 * How often tabs are checked for sleep, in minutes
 */
export const SLEEP_CHECK_MINUTES = 5;

/**
 * @description
 * How often the background checks on the site in front and refreshes the toolbar button, in minutes
 */
export const TICK_MINUTES = 1;

/**
 * @description
 * Longest the background can go without seeing the site in front before the time since is not counted,
 * in milliseconds. Longer gaps mean the computer slept or the browser quit.
 */
export const MAX_SILENCE = 3 * MINUTE;

/**
 * @description
 * Stretches of the same site this close together are merged in the timeline, in milliseconds
 */
export const STRETCH_MERGE_GAP = 5 * SECOND;

/**
 * @description
 * Shortest stretch worth recording, in milliseconds
 */
export const MIN_STRETCH = SECOND;
