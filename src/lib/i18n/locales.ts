/**
 * @description
 * Languages Tab Time is translated into
 */
export const LOCALES = ["en", "fr", "ar", "es", "de", "it", "pt-BR"] as const;

/**
 * @description
 * A supported language
 */
export type TLocale = (typeof LOCALES)[number];

/**
 * @description
 * The language setting: a supported language, or the browser's language
 */
export type TLanguageSetting = TLocale | "system";

/**
 * @description
 * Language names, each written in its own language
 */
export const LANGUAGE_NAMES: Record<TLocale, string> = {
  "en": "English",
  "fr": "Français",
  "ar": "العربية",
  "es": "Español",
  "de": "Deutsch",
  "it": "Italiano",
  "pt-BR": "Português (Brasil)",
};

/**
 * @description
 * Languages written from right to left
 */
const RTL_LOCALES: ReadonlySet<TLocale> = new Set(["ar"]);

/**
 * @description
 * Check if a value is a supported language
 *
 * @param value - The value to check
 * @returns True if the value is a supported language, false otherwise
 */
export function isLocale(value: unknown): value is TLocale {
  return LOCALES.includes(value as TLocale);
}

/**
 * @description
 * Get the writing direction of a language
 *
 * @param locale - The language
 * @returns "rtl" for right-to-left languages, "ltr" otherwise
 */
export function getDirection(locale: TLocale): "ltr" | "rtl" {
  return RTL_LOCALES.has(locale) ? "rtl" : "ltr";
}

/**
 * @description
 * Pick the supported language closest to one of the user's languages.
 * An exact match wins, then a match on the base language, so pt-PT and fr-CA still get Portuguese and French.
 *
 * @example
 * matchLocale(["fr-CA", "en"]); // "fr"
 *
 * @param languages - The user's languages, in order of preference
 * @returns The best supported language, English when none matches
 */
export function matchLocale(languages: ReadonlyArray<string>): TLocale {
  for (const language of languages) {
    const exact = LOCALES.find(locale => locale.toLowerCase() === language.toLowerCase());

    if (exact) {
      return exact;
    }

    const base = language.split("-")[0]?.toLowerCase();
    const partial = LOCALES.find(locale => locale.split("-")[0] === base);

    if (partial) {
      return partial;
    }
  }

  return "en";
}

/**
 * @description
 * Resolve the language setting to a supported language
 *
 * @param setting - The language setting
 * @param languages - The browser's languages, used for the system setting
 * @returns The language to show
 */
export function resolveLocale(setting: TLanguageSetting, languages: ReadonlyArray<string>): TLocale {
  return setting === "system" ? matchLocale(languages) : setting;
}
