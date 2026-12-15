import type { TRank } from "../i18n/format.ts";
import type { TLanguageSetting, TLocale } from "../i18n/locales.ts";
import type { TMessages } from "../i18n/messages/en.ts";

import { THEMES } from "../constants/ui.constant.ts";
import { formatMoment } from "../helpers/date.helper.ts";
import { formatDuration } from "../helpers/duration.helper.ts";
import { readPreference, writePreference } from "../helpers/preference.helper.ts";
import { CATALOGS } from "../i18n/catalogs.ts";
import { describeRank, formatNumber, formatUnit } from "../i18n/format.ts";
import { getDirection, LOCALES, resolveLocale } from "../i18n/locales.ts";



/**
 * @description
 * The theme setting
 */
export type TThemeSetting = (typeof THEMES)[number];

const LANGUAGES = ["system", ...LOCALES] as const;
const darkQuery = globalThis.matchMedia?.("(prefers-color-scheme: dark)");

// Read synchronously from local storage, so the first frame already has the right theme and language.
let theme = $state<TThemeSetting>(readPreference("theme", THEMES, "system"));
let language = $state<TLanguageSetting>(readPreference("language", LANGUAGES, "system"));

/**
 * @description
 * The browser's languages, in order of preference
 *
 * @returns The language tags
 */
function browserLanguages(): ReadonlyArray<string> {
  return globalThis.navigator?.languages ?? [];
}

/**
 * @description
 * Apply the theme to the page, with a class the dark variant of the styles follows
 */
function applyTheme(): void {
  const dark = theme === "dark" || (theme === "system" && Boolean(darkQuery?.matches));
  const root = document.documentElement;

  root.classList.toggle("dark", dark);
  root.classList.toggle("light", !dark);
}

/**
 * @description
 * Apply the language and its writing direction to the page
 */
function applyLanguage(): void {
  const locale = resolveLocale(language, browserLanguages());

  document.documentElement.lang = locale;
  document.documentElement.dir = getDirection(locale);
}

/**
 * @description
 * The user's settings. Reading them from a component re-renders it when they change.
 */
export const settings = {
  get theme(): TThemeSetting {
    return theme;
  },

  get language(): TLanguageSetting {
    return language;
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

  setTheme(next: TThemeSetting): void {
    theme = next;
    writePreference("theme", next);
    applyTheme();
  },

  setLanguage(next: TLanguageSetting): void {
    language = next;
    writePreference("language", next);
    applyLanguage();
  },
};

/**
 * @description
 * The current language and its messages
 */
export const i18n = {
  get locale(): TLocale {
    return resolveLocale(language, browserLanguages());
  },

  get t(): TMessages {
    return CATALOGS[this.locale];
  },
};

/**
 * @description
 * Apply the settings to the page, and follow the system theme while it is the one in use.
 * Call it before mounting the interface.
 */
export function initSettings(): void {
  applyTheme();
  applyLanguage();

  darkQuery?.addEventListener("change", applyTheme);
}

/**
 * @description
 * Formatting in the current language
 */
export const fmt = {
  duration: (ms: number): string => formatDuration(ms, (value, unit) => formatUnit(value, unit, i18n.t.units, i18n.t.unitSeparator)),
  moment: (time: number, now: number): string => formatMoment(time, now, i18n.locale, i18n.t),
  number: (value: number): string => formatNumber(i18n.locale, value),
  rank: (rank: number, count: number): TRank => describeRank(i18n.locale, rank, count, i18n.t.rankWords),
};
