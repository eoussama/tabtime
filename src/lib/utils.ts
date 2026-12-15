import type { ClassValue } from "clsx";

import { clsx } from "clsx";
import { twMerge } from "tailwind-merge";



/**
 * @description
 * Join class names, letting later Tailwind classes override earlier ones.
 * Required by the shadcn-svelte components in components/ui.
 *
 * @param inputs - The class names, conditionally applied
 * @returns The merged class names
 */
export function cn(...inputs: Array<ClassValue>): string {
  return twMerge(clsx(inputs));
}

/**
 * @description
 * Props without the `child` snippet
 */
export type WithoutChild<T> = T extends { child?: unknown } ? Omit<T, "child"> : T;

/**
 * @description
 * Props without the `children` snippet
 */
export type WithoutChildren<T> = T extends { children?: unknown } ? Omit<T, "children"> : T;

/**
 * @description
 * Props without the `child` and `children` snippets
 */
export type WithoutChildrenOrChild<T> = WithoutChildren<WithoutChild<T>>;

/**
 * @description
 * Props with a bindable reference to the rendered element
 */
export type WithElementRef<T, U extends HTMLElement = HTMLElement> = T & { ref?: U | null };
