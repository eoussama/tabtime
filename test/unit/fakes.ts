import type { Browser } from "wxt/browser";

import type { TUnitFormatter } from "../../src/lib/helpers/duration.helper.ts";
import type { TLocale } from "../../src/lib/i18n/locales.ts";
import type { TClosedRecord, TTabRecord } from "../../src/lib/types/tab.type.ts";
import type { TTabView } from "../../src/lib/types/view.type.ts";

import { CATALOGS } from "../../src/lib/i18n/catalogs.ts";
import { formatUnit } from "../../src/lib/i18n/format.ts";



/**
 * @description
 * A browser tab, as the extension API reports it
 */
export function browserTab(id: number | undefined, url: string, extra: Partial<Browser.tabs.Tab> = {}): Browser.tabs.Tab {
  return { id, index: 0, url, windowId: 1, incognito: false, active: false, pinned: false, highlighted: false, discarded: false, autoDiscardable: true, frozen: false, groupId: -1, selected: false, ...extra } as Browser.tabs.Tab;
}

/**
 * @description
 * A stored tab record
 */
export function tabRecord(url: string, extra: Partial<TTabRecord> = {}): TTabRecord {
  return { url, index: 0, openedAt: 0, estimated: false, visits: 0, lastVisitedAt: null, ...extra };
}

/**
 * @description
 * A remembered closed tab
 */
export function closedRecord(url: string, closedAt: number, extra: Partial<TTabRecord> = {}): TClosedRecord {
  return { ...tabRecord(url, extra), closedAt };
}

/**
 * @description
 * A tab as the popup shows it
 */
export function tabView(id: number, extra: Partial<TTabView> = {}): TTabView {
  return {
    id,
    windowId: 1,
    index: 0,
    title: `Tab ${id}`,
    url: `https://${id}.com/`,
    host: `${id}.com`,
    favicon: null,
    pinned: false,
    audible: false,
    discarded: false,
    kept: false,
    reminderAt: null,
    openedAt: 0,
    estimated: false,
    visits: 0,
    lastVisitedAt: null,
    ...extra,
  };
}

/**
 * @description
 * Write durations the way a language does
 */
export function unitsOf(locale: TLocale): TUnitFormatter {
  const messages = CATALOGS[locale];

  return (value, unit) => formatUnit(value, unit, messages.units, messages.unitSeparator);
}
