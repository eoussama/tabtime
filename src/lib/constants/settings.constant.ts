import type { TSettings } from "../types/settings.type.ts";

import { LOCALES } from "../i18n/locales.ts";
import { DAY, HOUR, MINUTE } from "./time.constant.ts";
import { THEMES } from "./ui.constant.ts";



/**
 * @description
 * Language settings: the browser's language, or one TabTime is translated into
 */
export const LANGUAGES = ["system", ...LOCALES] as const;

/**
 * @description
 * How long a tab goes unlooked at before it counts as forgotten, in milliseconds
 */
export const FORGOTTEN_CHOICES = [DAY, 3 * DAY, 7 * DAY, 14 * DAY, 30 * DAY] as const;

/**
 * @description
 * How long a tab goes unlooked at before it is put to sleep, in milliseconds, 0 meaning never
 */
export const SLEEP_CHOICES = [0, 30 * MINUTE, HOUR, 2 * HOUR, 4 * HOUR, 8 * HOUR, DAY] as const;

/**
 * @description
 * How long without using the computer stops the time count, in milliseconds
 */
export const IDLE_CHOICES = [MINUTE, 2 * MINUTE, 5 * MINUTE, 10 * MINUTE, 15 * MINUTE] as const;

/**
 * @description
 * How many days of the timeline are kept
 */
export const TIMELINE_CHOICES = [7, 30, 90, 365] as const;

/**
 * @description
 * The day weeks start on; auto follows the language
 */
export const WEEK_STARTS = ["auto", "monday", "sunday", "saturday"] as const;

/**
 * @description
 * What the number on the toolbar button shows
 */
export const BADGE_MODES = ["age", "today", "count", "off"] as const;

/**
 * @description
 * How many open tabs are too many, 0 meaning no warning
 */
export const TAB_CAP_CHOICES = [0, 20, 30, 50, 100, 200] as const;

/**
 * @description
 * Daily time limits offered for a site, in milliseconds
 */
export const LIMIT_CHOICES = [15 * MINUTE, 30 * MINUTE, HOUR, 2 * HOUR, 4 * HOUR] as const;

/**
 * @description
 * Reminder delays offered for a tab, in milliseconds
 */
export const REMINDER_CHOICES = [5 * MINUTE, 15 * MINUTE, 30 * MINUTE, HOUR, 2 * HOUR] as const;

/**
 * @description
 * Longest custom limit or reminder, in minutes
 */
export const MAX_CUSTOM_MINUTES = 24 * 60;

/**
 * @description
 * The settings of a fresh install
 */
export const DEFAULT_SETTINGS: TSettings = {
  theme: THEMES[0],
  language: "system",
  forgottenAfter: 7 * DAY,
  ignoreHash: true,
  sleepAfter: 0,
  sleepPinned: false,
  idleAfter: 5 * MINUTE,
  countAudible: true,
  timelineDays: 30,
  weekStart: "auto",
  badge: "age",
  tabCap: 0,
  notifications: true,
};
