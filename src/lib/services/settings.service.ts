import type { TNullable } from "@eoussama/core";

import type { TLimits, TSettings } from "../types/settings.type.ts";

import { browser } from "wxt/browser";

import { STORAGE_KEYS } from "../constants/tracking.constant.ts";
import { parseLimits, parseSettings } from "../helpers/settings.helper.ts";



/**
 * @description
 * Read the stored settings, or null when none were ever saved
 *
 * @returns The settings, or null
 */
export async function readStoredSettings(): Promise<TNullable<TSettings>> {
  const data = await browser.storage.local.get(STORAGE_KEYS.settings);

  const stored = data[STORAGE_KEYS.settings];

  return stored === undefined ? null : parseSettings(stored);
}

/**
 * @description
 * Read the settings, with defaults for anything never saved
 *
 * @returns The settings
 */
export async function readSettings(): Promise<TSettings> {
  return (await readStoredSettings()) ?? parseSettings(null);
}

// The background reads the settings often, so it keeps them until they change.
let cached: TNullable<Promise<TSettings>> = null;

/**
 * @description
 * Read the settings once, until they change. Watch the settings with forgetSettings to keep this fresh.
 *
 * @returns The settings
 */
export async function getSettings(): Promise<TSettings> {
  cached ??= readSettings().catch((error: unknown) => {
    cached = null;
    throw error;
  });

  return cached;
}

/**
 * @description
 * Drop the settings read by getSettings, so the next call reads them again
 */
export function forgetSettings(): void {
  cached = null;
}

/**
 * @description
 * Save the settings
 *
 * @param settings - The settings
 * @returns A promise that resolves once they are saved
 */
export async function writeSettings(settings: TSettings): Promise<void> {
  await browser.storage.local.set({ [STORAGE_KEYS.settings]: settings });
}

/**
 * @description
 * Read the daily time limits
 *
 * @returns The limits, keyed by site
 */
export async function readLimits(): Promise<TLimits> {
  const data = await browser.storage.local.get(STORAGE_KEYS.limits);

  return parseLimits(data[STORAGE_KEYS.limits]);
}

/**
 * @description
 * Set or remove the daily time limit of a site
 *
 * @param host - The site
 * @param limit - The limit in milliseconds, or null to remove it
 * @returns A promise that resolves once the limit is saved
 */
export async function writeLimit(host: string, limit: TNullable<number>): Promise<void> {
  const { [host]: _, ...limits } = await readLimits();

  await browser.storage.local.set({ [STORAGE_KEYS.limits]: limit === null ? limits : { ...limits, [host]: limit } });
}

/**
 * @description
 * Call a function whenever the settings change, wherever they were changed
 *
 * @param callback - The function to call with the new settings
 * @returns A function that stops watching
 */
export function watchSettings(callback: (settings: TSettings) => void): () => void {
  const listener = (changes: Record<string, { newValue?: unknown }>, area: string): void => {
    const change = changes[STORAGE_KEYS.settings];

    if (area === "local" && change) {
      callback(parseSettings(change.newValue));
    }
  };

  browser.storage.onChanged.addListener(listener);

  return () => browser.storage.onChanged.removeListener(listener);
}
