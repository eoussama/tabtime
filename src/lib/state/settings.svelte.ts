import type { TRank } from "../i18n/format.ts";
import type { TLanguageSetting, TLocale } from "../i18n/locales.ts";
import type { TMessages } from "../i18n/messages/en.ts";
import type { TSettings, TThemeSetting } from "../types/settings.type.ts";

import { tryCatch } from "@eoussama/core";

import { DEFAULT_SETTINGS, LANGUAGES } from "../constants/settings.constant.ts";
import { THEMES } from "../constants/ui.constant.ts";
import { formatMoment } from "../helpers/date.helper.ts";
import { describeSpan, formatCompact, formatDuration } from "../helpers/duration.helper.ts";
import { readPreference, writePreference } from "../helpers/preference.helper.ts";
import { resolveWeekStart } from "../helpers/settings.helper.ts";
import { CATALOGS } from "../i18n/catalogs.ts";
import { describeRank, formatNumber, formatUnit } from "../i18n/format.ts";
import { getDirection, resolveLocale } from "../i18n/locales.ts";
import { readStoredSettings, watchSettings, writeSettings } from "../services/settings.service.ts";



const darkQuery = globalThis.matchMedia?.("(prefers-color-scheme: dark)");

// Theme and language are also cached in local storage, which is synchronous,
// so the first frame already has the right colors and direction.
let current = $state<TSettings>({
  ...DEFAULT_SETTINGS,
  theme: readPreference("theme", THEMES, DEFAULT_SETTINGS.theme),
  language: readPreference("language", LANGUAGES, DEFAULT_SETTINGS.language),
});

/**
 * @description
 * The browser's languages, in order of preference
 *
 * @returns The language tags
 */
function browserLanguages(): ReadonlyArray<string> {
  // Stryker disable next-line ArrayDeclaration: any language nothing matches resolves to English, as none does
  return globalThis.navigator?.languages ?? [];
}

/**
 * @description
 * Apply the theme to the page, with a class the dark variant of the styles follows
 */
function applyTheme(): void {
  const dark = current.theme === "dark" || (current.theme === "system" && Boolean(darkQuery?.matches));
  const root = document.documentElement;

  root.classList.toggle("dark", dark);
  root.classList.toggle("light", !dark);
}

/**
 * @description
 * Apply the language and its writing direction to the page
 */
function applyLanguage(): void {
  const locale = resolveLocale(current.language, browserLanguages());

  document.documentElement.lang = locale;
  document.documentElement.dir = getDirection(locale);
}

/**
 * @description
 * Use new settings, caching the theme and language for the next first frame
 *
 * @param next - The settings
 */
function adopt(next: TSettings): void {
  current = next;
  writePreference("theme", next.theme);
  writePreference("language", next.language);
  applyTheme();
  applyLanguage();
}

/**
 * @description
 * The user's settings. Reading them from a component re-renders it when they change.
 */
export const settings = {
  get current(): TSettings {
    return current;
  },

  get theme(): TThemeSetting {
    return current.theme;
  },

  get language(): TLanguageSetting {
    return current.language;
  },

  /**
   * @description
   * The language the browser would pick, shown next to the system option
   *
   * @returns The browser's language
   */
  get systemLocale(): TLocale {
    return resolveLocale("system", browserLanguages());
  },

  /**
   * @description
   * The day weeks start on, 0 being Sunday
   *
   * @returns The day index
   */
  get weekStart(): number {
    return resolveWeekStart(current.weekStart, resolveLocale(current.language, browserLanguages()));
  },

  /**
   * @description
   * Change some settings, applying and saving them right away
   *
   * @param patch - The settings to change
   */
  update(patch: Partial<TSettings>): void {
    adopt({ ...current, ...patch });
    void writeSettings(current);
  },

  setTheme(next: TThemeSetting): void {
    this.update({ theme: next });
  },

  setLanguage(next: TLanguageSetting): void {
    this.update({ language: next });
  },
};

/**
 * @description
 * The current language and its messages
 */
export const i18n = {
  get locale(): TLocale {
    return resolveLocale(current.language, browserLanguages());
  },

  get t(): TMessages {
    return CATALOGS[this.locale];
  },
};

/**
 * @description
 * Apply the settings to the page, load the saved ones, and follow changes made elsewhere,
 * such as in the options page while the popup is open. Await it before mounting the interface.
 *
 * @returns A promise that resolves once the saved settings are in use
 */
export async function initSettings(): Promise<void> {
  applyTheme();
  applyLanguage();
  darkQuery?.addEventListener("change", applyTheme);

  const [error, stored] = await tryCatch(readStoredSettings());

  if (error) {
    console.error("[TabTime] loading settings failed:", error);
  }
  else if (stored) {
    adopt(stored);
  }
  else {
    // Settings from before they were shared: keep the theme and language chosen in the popup.
    void writeSettings(current);
  }

  watchSettings(adopt);
}

/**
 * @description
 * Formatting in the current language
 */
export const fmt = {
  duration: (ms: number): string => formatDuration(ms, (value, unit) => formatUnit(value, unit, i18n.t.units, i18n.t.unitSeparator)),
  span: (ms: number): string => describeSpan(ms, i18n.t),
  compact: (ms: number): string => formatCompact(ms, (value, unit) => formatUnit(value, unit, i18n.t.units, i18n.t.unitSeparator)),
  moment: (time: number, now: number): string => formatMoment(time, now, i18n.locale, i18n.t),
  number: (value: number): string => formatNumber(i18n.locale, value),
  rank: (rank: number, count: number): TRank => describeRank(i18n.locale, rank, count, i18n.t.rankWords),
};
