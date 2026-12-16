import type { TNullable } from "@eoussama/core";
import type { Browser } from "wxt/browser";

import type { TFocus } from "../types/activity.type.ts";

import { isDefined, tryCatch } from "@eoussama/core";
import { browser } from "wxt/browser";

import { STORAGE_KEYS } from "../constants/tracking.constant.ts";
import { getTimeToday } from "../helpers/focus.helper.ts";
import { buildBadge, buildTitle } from "../helpers/toolbar.helper.ts";
import { getSiteHost } from "../helpers/url.helper.ts";
import { CATALOGS } from "../i18n/catalogs.ts";
import { resolveLocale } from "../i18n/locales.ts";
import { run } from "./background.service.ts";
import { onFocus } from "./focus.service.ts";
import { getSettings, readLimits, watchSettings } from "./settings.service.ts";
import { watchStorage } from "./snapshot.service.ts";
import { readFocus, readSite, readTabs } from "./storage.service.ts";



const NEUTRAL = "#475569";
const WARNING = "#d97706";

/**
 * @description
 * The toolbar button API: action in Manifest V3, browserAction in Firefox's Manifest V2
 *
 * @returns The API
 */
export function getAction(): typeof browser.action {
  return browser.action ?? (browser as unknown as { browserAction: typeof browser.action }).browserAction;
}

/**
 * @description
 * Update the toolbar button for the tab in front of each window: its tooltip tells the tab's age,
 * when it was opened, its visits and the time spent on its site today; the number follows the settings,
 * and turns amber when a site is over its daily limit or too many tabs are open.
 *
 * @param focus - The site in front, for its running time
 * @param now - The current time in milliseconds since the epoch
 * @returns A promise that resolves once every button is updated
 */
export async function refreshToolbar(focus: TNullable<TFocus>, now: number): Promise<void> {
  const [settings, tabs, records, limits] = await Promise.all([getSettings(), browser.tabs.query({}), readTabs(), readLimits()]);
  const visible = tabs.filter(tab => !tab.incognito);
  const locale = resolveLocale(settings.language, [browser.i18n.getUILanguage()]);
  const action = getAction();

  const update = async (tab: Browser.tabs.Tab & { id: number }): Promise<void> => {
    const host = getSiteHost(tab.url);
    const site = host ? await readSite(host) : null;
    const input = {
      record: records[String(tab.id)] ?? null,
      host,
      timeToday: host ? getTimeToday(host, site, focus, now) : 0,
      limit: host ? (limits[host] ?? null) : null,
      count: visible.length,
      tabCap: settings.tabCap,
      badge: settings.badge,
      now,
      locale,
      messages: CATALOGS[locale],
    };
    const badge = buildBadge(input);

    await Promise.all([
      action.setTitle({ tabId: tab.id, title: buildTitle(input) }),
      action.setBadgeText({ tabId: tab.id, text: badge.text }),
      action.setBadgeBackgroundColor({ tabId: tab.id, color: badge.warning ? WARNING : NEUTRAL }),
    ]);
  };

  // A tab that closed in the meantime is skipped.
  await Promise.all(visible
    .filter((tab): tab is Browser.tabs.Tab & { id: number } => tab.active && isDefined(tab.id))
    .map(async tab => tryCatch(update(tab))));
}

/**
 * @description
 * Refresh the toolbar button with the site in front as last recorded
 *
 * @returns A promise that resolves once the buttons are updated
 */
async function refreshNow(): Promise<void> {
  await refreshToolbar(await readFocus(), Date.now());
}

/**
 * @description
 * Keep the toolbar button up to date. Listeners are registered synchronously.
 */
export function startToolbar(): void {
  // Stryker disable next-line StringLiteral: the label only names the task in the log
  const refresh = (): void => run("toolbar", refreshNow);

  onFocus(refreshToolbar);

  // White text reads on both badge colors. Older browsers keep their own color.
  // Stryker disable next-line OptionalChaining: a browser without it throws inside tryCatch, with the same result
  void tryCatch(async () => getAction().setBadgeTextColor?.({ color: "#ffffff" }));

  browser.tabs.onCreated.addListener(refresh);
  browser.tabs.onRemoved.addListener(refresh);

  // A tab that loads a page loses what the button said about it in some browsers.
  browser.tabs.onUpdated.addListener((_tabId, info, tab) => {
    if (tab.active && info.status === "complete") {
      refresh();
    }
  });

  watchSettings(refresh);
  watchStorage((keys) => {
    if (keys.includes(STORAGE_KEYS.limits) || keys.includes(STORAGE_KEYS.tabs)) {
      refresh();
    }
  });
}
