import type { CLOSED_FILTERS } from "../constants/ui.constant.ts";

import type { TClosedView, TTabView } from "../types/view.type.ts";
import { TAB_FILTERS } from "../constants/ui.constant.ts";
import { matchesTerms, toTerms } from "./search.helper.ts";



/**
 * @description
 * A way to narrow the open tabs
 */
export type TTabFilter = (typeof TAB_FILTERS)[number];

/**
 * @description
 * A way to narrow the recently closed tabs and windows
 */
export type TClosedFilter = (typeof CLOSED_FILTERS)[number];

/**
 * @description
 * What the tab filters depend on besides the tabs
 */
export type TFilterContext = {
  now: number;

  /**
   * @description
   * How long a tab goes unvisited before it shows under the not visited filter, in milliseconds
   */
  forgottenAfter: number;

  ignoreHash: boolean;
  currentTabId: number | null;
};

/**
 * @description
 * Get the last time a tab was looked at: its last visit, or when it was opened
 *
 * @param tab - The tab
 * @returns The time in milliseconds since the epoch
 */
export function lastLookedAt(tab: TTabView): number {
  return Math.max(tab.lastVisitedAt ?? 0, tab.openedAt);
}

/**
 * @description
 * Get the address that identifies a page, to find duplicates
 *
 * @param url - The tab URL
 * @param ignoreHash - True to ignore the part after #, which only scrolls within a page
 * @returns The page address
 */
export function pageKey(url: string, ignoreHash: boolean): string {
  return ignoreHash ? url.replace(/#.*$/, "") : url;
}

/**
 * @description
 * Group the tabs that show the same page. Tabs without an address are never duplicates.
 *
 * @param tabs - The open tabs
 * @param ignoreHash - True to ignore the part after #
 * @returns The groups of two or more tabs, each from oldest to newest
 */
export function findDuplicates(tabs: ReadonlyArray<TTabView>, ignoreHash: boolean): Array<Array<TTabView>> {
  const groups = new Map<string, Array<TTabView>>();

  for (const tab of tabs) {
    if (tab.url) {
      const key = pageKey(tab.url, ignoreHash);

      groups.set(key, [...(groups.get(key) ?? []), tab]);
    }
  }

  return [...groups.values()]
    .filter(group => group.length > 1)
    .map(group => group.toSorted((a, b) => a.openedAt - b.openedAt || a.id - b.id));
}

/**
 * @description
 * Check if TabTime may close a tab without being asked for that tab in particular.
 * Kept, pinned and current tabs, and tabs playing sound, are always left open.
 *
 * @param tab - The tab
 * @param currentTabId - The tab the user is on
 * @returns True if the tab can be closed in bulk, false otherwise
 */
export function isClosable(tab: TTabView, currentTabId: number | null): boolean {
  return !tab.kept && !tab.pinned && !tab.audible && tab.id !== currentTabId;
}

/**
 * @description
 * Get the extra copies of duplicated pages. In each group, the kept copy stays,
 * else the current one, else the oldest, so the page keeps its longest age.
 *
 * @param groups - The groups of duplicates
 * @param currentTabId - The tab the user is on
 * @returns The copies that can be closed
 */
export function getExtraCopies(groups: ReadonlyArray<ReadonlyArray<TTabView>>, currentTabId: number | null): Array<TTabView> {
  return groups.flatMap((group) => {
    // Groups are never empty, so one of them is always found.
    const keep = (group.find(tab => tab.kept) ?? group.find(tab => tab.id === currentTabId) ?? group[0]) as TTabView;

    return group.filter(tab => tab !== keep && isClosable(tab, currentTabId));
  });
}

/**
 * @description
 * Check if a tab has gone unvisited long enough to show under the not visited filter
 *
 * @param tab - The tab
 * @param context - The filter context
 * @returns True if the tab is forgotten, false otherwise
 */
export function isForgotten(tab: TTabView, context: TFilterContext): boolean {
  return tab.id !== context.currentTabId && context.now - lastLookedAt(tab) >= context.forgottenAfter;
}

/**
 * @description
 * Narrow the open tabs to one filter. Duplicates come grouped by page.
 *
 * @param tabs - The open tabs
 * @param filter - The filter
 * @param context - The filter context
 * @returns The tabs the filter keeps
 */
export function filterTabs(tabs: ReadonlyArray<TTabView>, filter: TTabFilter, context: TFilterContext): Array<TTabView> {
  switch (filter) {
    case "forgotten":
      return tabs.filter(tab => isForgotten(tab, context));

    case "duplicates":
      return findDuplicates(tabs, context.ignoreHash).flat();

    case "kept":
      return tabs.filter(tab => tab.kept);

    case "pinned":
      return tabs.filter(tab => tab.pinned);

    case "audible":
      return tabs.filter(tab => tab.audible);

    case "sleeping":
      return tabs.filter(tab => tab.discarded);

    case "reminders":
      return tabs.filter(tab => tab.reminderAt !== null);

    default:
      return [...tabs];
  }
}

/**
 * @description
 * Count the tabs each filter keeps, so empty filters can be hidden
 *
 * @param tabs - The open tabs
 * @param context - The filter context
 * @returns The count for each filter
 */
export function countTabFilters(tabs: ReadonlyArray<TTabView>, context: TFilterContext): Record<TTabFilter, number> {
  return Object.fromEntries(TAB_FILTERS.map(filter => [filter, filterTabs(tabs, filter, context).length])) as Record<TTabFilter, number>;
}

/**
 * @description
 * Check if a closed tab or window matches a search. A window matches when any of its tabs does.
 *
 * @param item - The closed tab or window
 * @param terms - The search terms
 * @returns True if the item matches, false otherwise
 */
function matchesClosed(item: TClosedView, terms: Array<string>): boolean {
  const tabs = item.kind === "tab" ? [item.tab] : item.tabs;

  return terms.length === 0 || tabs.some(tab => matchesTerms(tab, terms));
}

/**
 * @description
 * Narrow the recently closed tabs and windows to a filter and a search
 *
 * @param items - The closed tabs and windows
 * @param filter - The filter
 * @param query - The search
 * @returns The items that match
 */
export function filterClosed(items: ReadonlyArray<TClosedView>, filter: TClosedFilter, query: string): Array<TClosedView> {
  const terms = toTerms(query);

  return items.filter(item => (filter === "all" || (filter === "tabs") === (item.kind === "tab")) && matchesClosed(item, terms));
}
