import type { TSortMode, TTabView } from "../types/view.type.ts";



/**
 * @description
 * Split a search query into lowercase terms
 *
 * @param query - The search query
 * @returns The terms
 */
export function toTerms(query: string): Array<string> {
  return query.toLowerCase().split(/\s+/).filter(Boolean);
}

/**
 * @description
 * Check if a tab matches every search term, in its title or URL
 *
 * @param tab - The tab
 * @param terms - The lowercase search terms
 * @returns True if the tab matches, false otherwise
 */
export function matchesTerms(tab: Pick<TTabView, "title" | "url">, terms: Array<string>): boolean {
  if (terms.length === 0) {
    return true;
  }

  const haystack = `${tab.title} ${tab.url}`.toLowerCase();

  return terms.every(term => haystack.includes(term));
}

const comparators: Record<TSortMode, (a: TTabView, b: TTabView) => number> = {
  oldest: (a, b) => a.openedAt - b.openedAt,
  newest: (a, b) => b.openedAt - a.openedAt,
  recent: (a, b) => (b.lastVisitedAt ?? 0) - (a.lastVisitedAt ?? 0),
  visits: (a, b) => b.visits - a.visits,
};

/**
 * @description
 * Filter and sort tabs for the tab list
 *
 * @param tabs - The tabs
 * @param query - The search query
 * @param sort - The sort mode
 * @returns The matching tabs, sorted
 */
export function searchTabs(tabs: Array<TTabView>, query: string, sort: TSortMode): Array<TTabView> {
  const terms = toTerms(query);
  const compare = comparators[sort];

  return tabs
    .filter(tab => matchesTerms(tab, terms))
    .sort((a, b) => compare(a, b) || a.openedAt - b.openedAt || a.id - b.id);
}

/**
 * @description
 * Get the median of a list of numbers
 *
 * @param values - The numbers
 * @returns The median, or 0 for an empty list
 */
export function median(values: Array<number>): number {
  if (values.length === 0) {
    return 0;
  }

  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  // Both indexes are within the list, which is not empty.
  const upper = sorted[middle] as number;

  return sorted.length % 2 === 0 ? ((sorted[middle - 1] as number) + upper) / 2 : upper;
}
