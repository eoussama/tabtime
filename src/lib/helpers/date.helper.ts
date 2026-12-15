import type { TDayKey } from "../types/activity.type.ts";



/**
 * @description
 * Pad a number to two digits
 *
 * @param value - The number to pad
 * @returns The padded number
 */
function pad(value: number): string {
  return String(value).padStart(2, "0");
}

/**
 * @description
 * Get the local calendar day of a date
 *
 * @param date - The date, or a time in milliseconds since the epoch
 * @returns The day, formatted as YYYY-MM-DD
 */
export function toDayKey(date: Date | number): TDayKey {
  const value = typeof date === "number" ? new Date(date) : date;

  return `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}`;
}

/**
 * @description
 * Get the local midnight of a date shifted by a number of days.
 * Works on calendar days, so daylight saving changes do not shift the result.
 *
 * @param date - The reference date
 * @param days - The number of days to add, negative to go back
 * @returns The shifted date, at local midnight
 */
export function addDays(date: Date, days: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

/**
 * @description
 * Get the oldest day kept in history
 *
 * @param now - The current time in milliseconds since the epoch
 * @param historyDays - The number of days kept, today included
 * @returns The oldest day kept
 */
export function getOldestDayKey(now: number, historyDays: number): TDayKey {
  return toDayKey(addDays(new Date(now), 1 - historyDays));
}

/**
 * @description
 * The words used to describe a moment, in the user's language
 */
export type TMomentWords = {
  today: (time: string) => string;
  yesterday: (time: string) => string;
  onDay: (day: string, time: string) => string;
};

const ENGLISH: TMomentWords = {
  today: time => `today at ${time}`,
  yesterday: time => `yesterday at ${time}`,
  onDay: (day, time) => `${day} at ${time}`,
};

/**
 * @description
 * Describe when something happened, relative to today
 *
 * @example
 * formatMoment(Date.now(), Date.now()); // "today at 10:24 AM"
 *
 * @param time - The time to describe, in milliseconds since the epoch
 * @param now - The current time in milliseconds since the epoch
 * @param locale - The language to format dates and times in
 * @param words - The words for today, yesterday and other days, English by default
 * @returns The description
 */
export function formatMoment(time: number, now: number, locale = "en", words: TMomentWords = ENGLISH): string {
  const date = new Date(time);
  const today = new Date(now);
  const clock = date.toLocaleTimeString(locale, { hour: "numeric", minute: "2-digit" });
  const dayKey = toDayKey(date);

  if (dayKey === toDayKey(today)) {
    return words.today(clock);
  }

  if (dayKey === toDayKey(addDays(today, -1))) {
    return words.yesterday(clock);
  }

  const sameYear = date.getFullYear() === today.getFullYear();
  const day = date.toLocaleDateString(locale, {
    weekday: "short",
    month: "short",
    day: "numeric",
    ...(sameYear ? {} : { year: "numeric" }),
  });

  return words.onDay(day, clock);
}
