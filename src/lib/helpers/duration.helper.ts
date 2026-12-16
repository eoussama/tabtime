import type { TDurationUnit } from "../i18n/format.ts";



import { DAY, HOUR, MINUTE, SECOND, WEEK, YEAR } from "../constants/time.constant.ts";



/**
 * @description
 * How old something is, used to style ages
 */
export type TAgeLevel = "fresh" | "hours" | "days" | "weeks";

/**
 * @description
 * Write a value with its unit
 */
export type TUnitFormatter = (value: number, unit: TDurationUnit) => string;

/**
 * @description
 * Format a duration compactly, with at most two units
 *
 * @example
 * formatDuration(3 * HOUR + 12 * MINUTE, (value, unit) => `${value}${unit}`); // "3h 12m"
 *
 * @param ms - The duration in milliseconds
 * @param unit - Writes a value with its unit, in the user's language
 * @returns The formatted duration
 */
export function formatDuration(ms: number, unit: TUnitFormatter): string {
  const value = Number.isFinite(ms) ? Math.max(0, ms) : 0;
  const join = (major: string, minor: number, minorUnit: TDurationUnit): string => (minor > 0 ? `${major} ${unit(minor, minorUnit)}` : major);

  if (value < MINUTE) {
    return unit(Math.floor(value / SECOND), "s");
  }

  if (value < HOUR) {
    return unit(Math.floor(value / MINUTE), "m");
  }

  if (value < DAY) {
    return join(unit(Math.floor(value / HOUR), "h"), Math.floor((value % HOUR) / MINUTE), "m");
  }

  const days = Math.floor(value / DAY);

  if (days < 10) {
    return join(unit(days, "d"), Math.floor((value % DAY) / HOUR), "h");
  }

  if (value < YEAR) {
    return unit(days, "d");
  }

  return join(unit(Math.floor(value / YEAR), "y"), Math.floor((value % YEAR) / DAY), "d");
}

/**
 * @description
 * Format a duration in its largest unit only, short enough for the toolbar button
 *
 * @example
 * formatCompact(3 * HOUR + 12 * MINUTE, unit); // "3h"
 *
 * @param ms - The duration in milliseconds
 * @param unit - Formats a value with its unit
 * @returns The formatted duration
 */
export function formatCompact(ms: number, unit: TUnitFormatter): string {
  const value = Number.isFinite(ms) ? Math.max(0, ms) : 0;

  if (value < HOUR) {
    return unit(Math.floor(value / MINUTE), "m");
  }

  if (value < DAY) {
    return unit(Math.floor(value / HOUR), "h");
  }

  if (value < YEAR) {
    return unit(Math.floor(value / DAY), "d");
  }

  return unit(Math.floor(value / YEAR), "y");
}

/**
 * @description
 * Classify a duration, used to color ages
 *
 * @param ms - The duration in milliseconds
 * @returns The age level
 */
export function getAgeLevel(ms: number): TAgeLevel {
  if (ms < HOUR) {
    return "fresh";
  }

  if (ms < DAY) {
    return "hours";
  }

  if (ms < WEEK) {
    return "days";
  }

  return "weeks";
}
