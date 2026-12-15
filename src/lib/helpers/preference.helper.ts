import { tryCatchSync } from "@eoussama/core";



/**
 * @description
 * Read a popup preference from local storage.
 * Local storage is synchronous, so the popup renders with the right preference on its first frame.
 *
 * @param key - The preference key
 * @param allowed - The accepted values
 * @param fallback - The value used when nothing valid is stored
 * @returns The stored preference, or the fallback
 */
export function readPreference<T extends string>(key: string, allowed: ReadonlyArray<T>, fallback: T): T {
  const [error, value] = tryCatchSync(() => globalThis.localStorage.getItem(`tabtime:${key}`));

  return !error && allowed.includes(value as T) ? (value as T) : fallback;
}

/**
 * @description
 * Save a popup preference to local storage, ignoring failures
 *
 * @param key - The preference key
 * @param value - The value to save
 */
export function writePreference(key: string, value: string): void {
  tryCatchSync(() => globalThis.localStorage.setItem(`tabtime:${key}`, value));
}
