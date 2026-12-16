import type { BADGE_MODES, WEEK_STARTS } from "../constants/settings.constant.ts";
import type { THEMES } from "../constants/ui.constant.ts";
import type { TLanguageSetting } from "../i18n/locales.ts";



/**
 * @description
 * The theme setting
 */
export type TThemeSetting = (typeof THEMES)[number];

/**
 * @description
 * The day weeks start on
 */
export type TWeekStart = (typeof WEEK_STARTS)[number];

/**
 * @description
 * What the number on the toolbar button shows
 */
export type TBadgeMode = (typeof BADGE_MODES)[number];

/**
 * @description
 * Everything the user can change, shared by the popup, the options page and the background
 */
export type TSettings = {
  theme: TThemeSetting;
  language: TLanguageSetting;

  /**
   * @description
   * How long a tab goes unlooked at before it counts as forgotten, in milliseconds
   */
  forgottenAfter: number;

  /**
   * @description
   * True when addresses that differ only after # count as the same page
   */
  ignoreHash: boolean;

  /**
   * @description
   * How long a tab goes unlooked at before it is put to sleep, in milliseconds, 0 meaning never
   */
  sleepAfter: number;

  /**
   * @description
   * True when pinned tabs can be put to sleep too
   */
  sleepPinned: boolean;

  /**
   * @description
   * How long without using the computer stops the time count, in milliseconds
   */
  idleAfter: number;

  /**
   * @description
   * True when a tab playing sound keeps counting while the computer is not used
   */
  countAudible: boolean;

  /**
   * @description
   * How many days of the timeline are kept
   */
  timelineDays: number;

  weekStart: TWeekStart;
  badge: TBadgeMode;

  /**
   * @description
   * How many open tabs are too many, 0 meaning no warning
   */
  tabCap: number;

  /**
   * @description
   * True when time limits and reminders show notifications
   */
  notifications: boolean;
};

/**
 * @description
 * Daily time limits in milliseconds, keyed by site
 */
export type TLimits = Record<string, number>;
