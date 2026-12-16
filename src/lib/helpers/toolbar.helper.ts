import type { TNullable } from "@eoussama/core";

import type { TLocale } from "../i18n/locales.ts";
import type { TMessages } from "../i18n/messages/en.ts";
import type { TBadgeMode } from "../types/settings.type.ts";
import type { TTabRecord } from "../types/tab.type.ts";

import { MINUTE } from "../constants/time.constant.ts";
import { formatUnit } from "../i18n/format.ts";
import { formatMoment } from "./date.helper.ts";
import { formatCompact, formatDuration } from "./duration.helper.ts";



/**
 * @description
 * What the toolbar button says about a tab
 */
export type TToolbarInput = {
  record: TNullable<TTabRecord>;
  host: TNullable<string>;

  /**
   * @description
   * Time spent on the tab's site today, in milliseconds
   */
  timeToday: number;

  /**
   * @description
   * The site's daily time limit, in milliseconds
   */
  limit: TNullable<number>;

  /**
   * @description
   * Number of tabs open, outside private windows
   */
  count: number;

  /**
   * @description
   * Most tabs that can be open before the button warns, 0 for no warning
   */
  tabCap: number;

  badge: TBadgeMode;
  now: number;
  locale: TLocale;
  messages: TMessages;
};

/**
 * @description
 * The number on the toolbar button, and whether it warns
 */
export type TBadge = {
  text: string;
  warning: boolean;
};

/**
 * @description
 * Format durations the way a language does
 *
 * @param messages - The language's messages
 * @returns The long and the short formatters
 */
function durations(messages: TMessages): { long: (ms: number) => string; short: (ms: number) => string } {
  const unit = (value: number, name: Parameters<typeof formatUnit>[1]): string => formatUnit(value, name, messages.units, messages.unitSeparator);
  const badgeUnit = (value: number, name: Parameters<typeof formatUnit>[1]): string => formatUnit(value, name, messages.badgeUnits, "");

  // The button is refreshed once a minute, so it never shows seconds, which would look stuck.
  return { long: ms => (ms < MINUTE ? messages.lessThanMinute : formatDuration(ms, unit)), short: ms => formatCompact(ms, badgeUnit) };
}

/**
 * @description
 * Check if the site in the tab went over its daily time limit
 *
 * @param input - The toolbar input
 * @returns True if the limit is reached, false otherwise
 */
export function isOverLimit(input: Pick<TToolbarInput, "limit" | "timeToday">): boolean {
  return input.limit !== null && input.timeToday >= input.limit;
}

/**
 * @description
 * Write the tooltip of the toolbar button: the tab's age, when it was opened, its visits,
 * and the time spent on its site today, with the site's limit
 *
 * @param input - The toolbar input
 * @returns The tooltip, one fact per line
 */
export function buildTitle(input: TToolbarInput): string {
  const { record, host, messages: t, now, locale } = input;
  const { long } = durations(t);
  const lines = ["TabTime"];

  if (record) {
    const moment = formatMoment(record.openedAt, now, locale, t);

    lines.push(`${record.estimated ? t.openForAtLeast : t.openFor} ${long(now - record.openedAt)}`);
    lines.push(record.estimated ? t.openedBefore(moment) : t.opened(moment));

    if (record.visits === 0 || record.lastVisitedAt === null) {
      lines.push(record.visits === 0 ? t.notVisited : t.visited(record.visits));
    }
    else {
      lines.push(t.visitedLast(record.visits, formatMoment(record.lastVisitedAt, now, locale, t)));
    }
  }

  if (host) {
    lines.push(input.limit === null ? t.toolbarToday(host, long(input.timeToday)) : t.toolbarTodayLimit(host, long(input.timeToday), long(input.limit)));
  }

  if (input.tabCap > 0 && input.count > input.tabCap) {
    lines.push(t.toolbarTooMany(input.count, input.tabCap));
  }

  return lines.join("\n");
}

/**
 * @description
 * Get the number on the toolbar button. A site over its daily limit shows its time today, and too many
 * open tabs show their count, both as warnings; otherwise the button shows what the settings ask for.
 *
 * @param input - The toolbar input
 * @returns The badge
 */
export function buildBadge(input: TToolbarInput): TBadge {
  const { short } = durations(input.messages);

  if (isOverLimit(input)) {
    return { text: short(input.timeToday), warning: true };
  }

  if (input.tabCap > 0 && input.count > input.tabCap) {
    return { text: String(input.count), warning: true };
  }

  switch (input.badge) {
    case "age":
      return { text: input.record ? short(input.now - input.record.openedAt) : "", warning: false };

    case "today":
      return { text: input.host ? short(input.timeToday) : "", warning: false };

    case "count":
      return { text: String(input.count), warning: false };

    default:
      return { text: "", warning: false };
  }
}
