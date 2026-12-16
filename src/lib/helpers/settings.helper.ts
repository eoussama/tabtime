import type { TLocale } from "../i18n/locales.ts";
import type { TLimits, TSettings, TWeekStart } from "../types/settings.type.ts";

import { isObject } from "@eoussama/core";

import {
  BADGE_MODES,
  DEFAULT_SETTINGS,
  FORGOTTEN_CHOICES,
  IDLE_CHOICES,
  LANGUAGES,
  MAX_CUSTOM_MINUTES,
  SLEEP_CHOICES,
  TAB_CAP_CHOICES,
  TIMELINE_CHOICES,
  WEEK_STARTS,
} from "../constants/settings.constant.ts";
import { MINUTE } from "../constants/time.constant.ts";
import { THEMES } from "../constants/ui.constant.ts";



/**
 * @description
 * Day index of a week start, 0 being Sunday as in Date.getDay
 */
export type TWeekDay = 0 | 1 | 6;

// The day weeks usually start on where each language is spoken.
const LOCALE_WEEK_STARTS: Record<TLocale, TWeekDay> = {
  "en": 0,
  "fr": 1,
  "ar": 6,
  "es": 1,
  "de": 1,
  "it": 1,
  "pt-BR": 0,
};

const WEEK_DAYS: Record<Exclude<TWeekStart, "auto">, TWeekDay> = { sunday: 0, monday: 1, saturday: 6 };

/**
 * @description
 * Pick a value when it is one of the allowed ones
 *
 * @param value - The stored value
 * @param allowed - The accepted values
 * @param fallback - The value used otherwise
 * @returns The value, or the fallback
 */
function pick<T>(value: unknown, allowed: ReadonlyArray<T>, fallback: T): T {
  return allowed.includes(value as T) ? (value as T) : fallback;
}

/**
 * @description
 * Read a stored switch
 *
 * @param value - The stored value
 * @param fallback - The value used when it is not a boolean
 * @returns The value, or the fallback
 */
function flag(value: unknown, fallback: boolean): boolean {
  return typeof value === "boolean" ? value : fallback;
}

/**
 * @description
 * Read stored settings, keeping only valid values. Anything missing or invalid takes its default,
 * so settings saved by an older version, or edited by hand, never break the extension.
 *
 * @param raw - The stored settings
 * @returns The settings
 */
export function parseSettings(raw: unknown): TSettings {
  const value = isObject(raw) ? raw : {};
  const fallback = DEFAULT_SETTINGS;

  return {
    theme: pick(value.theme, THEMES, fallback.theme),
    language: pick(value.language, LANGUAGES, fallback.language),
    forgottenAfter: pick(value.forgottenAfter, FORGOTTEN_CHOICES, fallback.forgottenAfter),
    ignoreHash: flag(value.ignoreHash, fallback.ignoreHash),
    sleepAfter: pick(value.sleepAfter, SLEEP_CHOICES, fallback.sleepAfter),
    sleepPinned: flag(value.sleepPinned, fallback.sleepPinned),
    idleAfter: pick(value.idleAfter, IDLE_CHOICES, fallback.idleAfter),
    countAudible: flag(value.countAudible, fallback.countAudible),
    timelineDays: pick(value.timelineDays, TIMELINE_CHOICES, fallback.timelineDays),
    weekStart: pick(value.weekStart, WEEK_STARTS, fallback.weekStart),
    badge: pick(value.badge, BADGE_MODES, fallback.badge),
    tabCap: pick(value.tabCap, TAB_CAP_CHOICES, fallback.tabCap),
    notifications: flag(value.notifications, fallback.notifications),
  };
}

/**
 * @description
 * Check if a duration is a valid custom limit or reminder: whole minutes, from one minute to a day
 *
 * @param ms - The duration in milliseconds
 * @returns True if the duration can be used, false otherwise
 */
export function isValidSpan(ms: unknown): ms is number {
  return typeof ms === "number" && Number.isInteger(ms / MINUTE) && ms >= MINUTE && ms <= MAX_CUSTOM_MINUTES * MINUTE;
}

/**
 * @description
 * Read stored daily limits, dropping invalid ones
 *
 * @param raw - The stored limits
 * @returns The limits, keyed by site
 */
export function parseLimits(raw: unknown): TLimits {
  if (!isObject(raw)) {
    return {};
  }

  return Object.fromEntries(Object.entries(raw).filter((entry): entry is [string, number] => entry[0].length > 0 && isValidSpan(entry[1])));
}

/**
 * @description
 * Get the day weeks start on
 *
 * @param setting - The week start setting
 * @param locale - The language in use, followed when the setting is auto
 * @returns The day index, 0 being Sunday
 */
export function resolveWeekStart(setting: TWeekStart, locale: TLocale): TWeekDay {
  return setting === "auto" ? LOCALE_WEEK_STARTS[locale] : WEEK_DAYS[setting];
}
