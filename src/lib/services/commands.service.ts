import type { TNullable } from "@eoussama/core";
import type { Browser } from "wxt/browser";

import type { TTabRecords } from "../types/tab.type.ts";

import { isDefined } from "@eoussama/core";
import { browser } from "wxt/browser";

import { run } from "./background.service.ts";
import { readTabs } from "./storage.service.ts";



/**
 * @description
 * Names of the keyboard shortcuts TabTime adds
 */
export const COMMANDS = {
  previousTab: "previous-tab",
} as const;

/**
 * @description
 * Get the last time a tab was looked at, by TabTime's count or the browser's
 *
 * @param tab - The browser tab
 * @param records - The tab records
 * @returns The time in milliseconds since the epoch, 0 when never
 */
function lastLookedAt(tab: Browser.tabs.Tab, records: TTabRecords): number {
  return Math.max(records[String(tab.id)]?.lastVisitedAt ?? 0, tab.lastAccessed ?? 0);
}

/**
 * @description
 * Find the tab the user was on before the current one. Private and regular tabs never mix.
 *
 * @param tabs - The open tabs
 * @param current - The current tab
 * @param records - The tab records
 * @returns The previous tab, or null when there is none
 */
export function findPrevious(tabs: ReadonlyArray<Browser.tabs.Tab>, current: TNullable<Browser.tabs.Tab>, records: TTabRecords): TNullable<Browser.tabs.Tab & { id: number }> {
  const candidates = tabs.filter((tab): tab is Browser.tabs.Tab & { id: number } => isDefined(tab.id) && tab.id !== current?.id && tab.incognito === (current?.incognito ?? false));

  return candidates.reduce<TNullable<Browser.tabs.Tab & { id: number }>>((best, tab) => (!best || lastLookedAt(tab, records) > lastLookedAt(best, records) ? tab : best), null);
}

/**
 * @description
 * Switch to the tab the user was on before the current one, in whichever window it is
 *
 * @returns A promise that resolves once the tab is in front
 */
export async function switchToPrevious(): Promise<void> {
  const [tabs, [current], records] = await Promise.all([browser.tabs.query({}), browser.tabs.query({ active: true, lastFocusedWindow: true }), readTabs()]);
  const previous = findPrevious(tabs, current ?? null, records);

  if (previous) {
    await browser.tabs.update(previous.id, { active: true });
    await browser.windows.update(previous.windowId, { focused: true });
  }
}

/**
 * @description
 * Start answering TabTime's keyboard shortcuts. Opening the popup is handled by the browser.
 */
export function startCommands(): void {
  browser.commands.onCommand.addListener((command) => {
    if (command === COMMANDS.previousTab) {
      // Stryker disable next-line StringLiteral: the label only names the task in the log
      run("previous tab", switchToPrevious);
    }
  });
}

/**
 * @description
 * Open the browser's page for changing extension shortcuts
 *
 * @returns A promise that resolves once the page is open
 */
export async function openShortcutSettings(): Promise<void> {
  const commands = browser.commands as typeof browser.commands & { openShortcutSettings?: () => Promise<void> };

  // Firefox has its own way there; Chromium browsers have a page for it.
  if (commands.openShortcutSettings) {
    await commands.openShortcutSettings();

    return;
  }

  const edge = globalThis.navigator?.userAgent.includes("Edg/") ?? false;

  await browser.tabs.create({ url: edge ? "edge://extensions/shortcuts" : "chrome://extensions/shortcuts" });
}

/**
 * @description
 * A keyboard shortcut and the keys it uses
 */
export type TShortcut = {
  name: string;

  /**
   * @description
   * The keys, empty when none are set
   */
  keys: string;
};

/**
 * @description
 * List TabTime's keyboard shortcuts with their keys
 *
 * @returns The shortcuts
 */
export async function loadShortcuts(): Promise<Array<TShortcut>> {
  const commands = await browser.commands.getAll();

  return commands.filter(command => isDefined(command.name)).map(command => ({ name: command.name as string, keys: command.shortcut ?? "" }));
}
