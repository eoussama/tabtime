import type { TNullable } from "@eoussama/core";



/**
 * @description
 * An item taken out of a list, with what is left
 */
export type TTaken<T> = { item: T; rest: Array<T> };

/**
 * @description
 * Take the matching item closest to a target out of a list. The first one wins a tie.
 *
 * @param items - The items to pick from
 * @param matches - Whether an item can be taken at all
 * @param distance - How far an item is from the target
 * @returns The closest matching item and the remaining ones, or null when none matches
 */
export function takeClosest<T>(items: Array<T>, matches: (item: T) => boolean, distance: (item: T) => number): TNullable<TTaken<T>> {
  let best = -1;
  let bestDistance = Infinity;

  items.forEach((item, position) => {
    const gap = matches(item) ? distance(item) : Infinity;

    if (gap < bestDistance) {
      best = position;
      bestDistance = gap;
    }
  });

  return best < 0 ? null : { item: items[best] as T, rest: items.filter((_, position) => position !== best) };
}
