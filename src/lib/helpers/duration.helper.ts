import type { TDurationUnit } from "../i18n/format.ts";



const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const WEEK = 7 * DAY;
const YEAR = 365 * DAY;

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

const compact: TUnitFormatter = (value, unit) => `${value}${unit}`;

/**
 * @description
 * Format a duration compactly, with at most two units
 *
 * @example
 * formatDuration(3 * 60 * 60 * 1000 + 12 * 60 * 1000); // "3h 12m"
 *
 * @param ms - The duration in milliseconds
 * @param unit - Writes a value with its unit, in the user's language; compact English by default
 * @returns The formatted duration
 */
export function formatDuration(ms: number, unit: TUnitFormatter = compact): string {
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
