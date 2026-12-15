import type { TNullable } from "@eoussama/core";
import type { Browser } from "wxt/browser";

import type { TMessage, TMessageResponse } from "../types/message.type.ts";
import type { TClosedTab, TClosedView } from "../types/view.type.ts";

import { isDefined, tryCatch } from "@eoussama/core";
import { browser } from "wxt/browser";

import { takeClosed, toMilliseconds } from "../helpers/closed.helper.ts";
import { getSiteHost, isShowableIcon } from "../helpers/url.helper.ts";
import { readClosed } from "./storage.service.ts";



/**
 * @description
 * Keep the parts of a closed tab the popup shows
 *
 * @param tab - The closed tab
 * @returns The closed tab
 */
function toClosedTab(tab: Browser.tabs.Tab): TClosedTab {
  const url = tab.url ?? "";

  return {
    title: tab.title ?? "",
    url,
    host: getSiteHost(url),
    favicon: isShowableIcon(tab.favIconUrl) ? tab.favIconUrl : null,
  };
}

/**
 * @description
 * Load the tabs and windows closed recently, newest first.
 * Tabs Tab Time tracked come with how long they were open.
 *
 * @returns The closed tabs and windows
 */
export async function loadClosed(): Promise<Array<TClosedView>> {
  const [sessions, records] = await Promise.all([browser.sessions.getRecentlyClosed({ maxResults: 25 }), readClosed()]);

  return sessions
    .map((session): TNullable<TClosedView> => {
      const closedAt = toMilliseconds(session.lastModified);

      if (session.tab?.sessionId && !session.tab.incognito) {
        const tab = toClosedTab(session.tab);
        const record = tab.url ? takeClosed(records, tab.url, closedAt)?.record : null;

        return { kind: "tab", sessionId: session.tab.sessionId, closedAt, tab, openFor: record ? closedAt - record.openedAt : null };
      }

      if (session.window?.sessionId && !session.window.incognito) {
        return { kind: "window", sessionId: session.window.sessionId, closedAt, tabs: (session.window.tabs ?? []).map(toClosedTab) };
      }

      return null;
    })
    .filter(isDefined);
}

/**
 * @description
 * Find the session of a tab closed a moment ago, to undo closing it
 *
 * @param url - The URL of the closed tab
 * @returns The session id, or null when the browser no longer lists the tab
 */
export async function findClosedTab(url: string): Promise<TNullable<string>> {
  const sessions = await browser.sessions.getRecentlyClosed({ maxResults: 10 });

  return sessions.find(session => session.tab?.url === url)?.tab?.sessionId ?? null;
}

/**
 * @description
 * Reopen a closed tab or window, through the background so the tab gets its age back
 *
 * @param sessionId - The session id
 * @returns True if it was reopened, false otherwise
 */
export async function restoreSession(sessionId: string): Promise<boolean> {
  const message: TMessage = { type: "restore-session", sessionId };
  const [error, response] = await tryCatch<Error, TMessageResponse>(browser.runtime.sendMessage(message));

  return !error && response?.ok === true;
}

/**
 * @description
 * Call a function when the list of closed tabs and windows changes
 *
 * @param callback - The function to call
 * @returns A function that stops watching
 */
export function watchClosed(callback: () => void): () => void {
  browser.sessions.onChanged.addListener(callback);

  return () => browser.sessions.onChanged.removeListener(callback);
}
