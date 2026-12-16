/**
 * @description
 * Plural forms of a message, where # stands for the formatted count.
 * Only "other" is required; languages fall back to it for the forms they do not list.
 */
export type TPluralForms = Partial<Record<Intl.LDMLPluralRule, string>> & { other: string };

/**
 * @description
 * Unit of a duration
 */
export type TDurationUnit = "s" | "m" | "h" | "d" | "y";

/**
 * @description
 * The words a language uses to place a tab among the others, from the oldest
 */
export type TRankWords = {
  only: string;
  onlyAmong: string;
  oldest: string;
  newest: string;
  among: TPluralForms;
  nth: (rank: number) => string;
};

/**
 * @description
 * Where a tab ranks among open tabs, in words
 */
export type TRank = { rank: string; among: string };

// Intl objects are slow to create and fast to reuse, so each is built once per language and options.
const pluralRules = new Map<string, Intl.PluralRules>();
const numberFormats = new Map<string, Intl.NumberFormat>();
const dateFormats = new Map<string, Intl.DateTimeFormat>();

/**
 * @description
 * Get a date formatter, built once for each language and set of options
 *
 * @param locale - The language
 * @param options - The formatting options
 * @returns The formatter
 */
export function getDateFormat(locale: string, options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  const key = `${locale}|${JSON.stringify(options)}`;
  let format = dateFormats.get(key);

  if (!format) {
    format = new Intl.DateTimeFormat(locale, options);
    dateFormats.set(key, format);
  }

  return format;
}

/**
 * @description
 * Get a cached number format, creating it the first time
 *
 * @param key - The cache key
 * @param create - Creates the format
 * @returns The format
 */
function getNumberFormat(key: string, create: () => Intl.NumberFormat): Intl.NumberFormat {
  let format = numberFormats.get(key);

  if (!format) {
    format = create();
    numberFormats.set(key, format);
  }

  return format;
}

/**
 * @description
 * Format a change in percent for a language, with its sign
 *
 * @example
 * formatChange("en", 25); // "+25%"
 *
 * @param locale - The language
 * @param percent - The change, in percent
 * @returns The formatted change
 */
export function formatChange(locale: string, percent: number): string {
  return getNumberFormat(`${locale}:change`, () => new Intl.NumberFormat(locale, { style: "percent", signDisplay: "exceptZero" })).format(percent / 100);
}

/**
 * @description
 * Format a number for a language
 *
 * @param locale - The language
 * @param value - The number
 * @returns The formatted number
 */
export function formatNumber(locale: string, value: number): string {
  return getNumberFormat(locale, () => new Intl.NumberFormat(locale)).format(value);
}


/**
 * @description
 * Pick the plural form of a message for a count, following the rules of the language
 *
 * @example
 * plural("en", 3, { one: "# tab", other: "# tabs" }); // "3 tabs"
 *
 * @param locale - The language
 * @param count - The count
 * @param forms - The plural forms
 * @returns The message, with # replaced by the count
 */
export function plural(locale: string, count: number, forms: TPluralForms): string {
  let rules = pluralRules.get(locale);

  if (!rules) {
    rules = new Intl.PluralRules(locale);
    pluralRules.set(locale, rules);
  }

  const template = forms[rules.select(count)] ?? forms.other;

  return template.replaceAll("#", formatNumber(locale, count));
}

/**
 * @description
 * Describe where a tab ranks among open tabs, from the oldest
 *
 * @example
 * describeRank("en", 3, 14, en.rankWords); // { rank: "3rd oldest", among: "of 14 tabs" }
 *
 * @param locale - The language
 * @param rank - The position of the tab from the oldest, starting at 1
 * @param count - The number of open tabs
 * @param words - The words of the language
 * @returns The rank and what it is among
 */
export function describeRank(locale: string, rank: number, count: number, words: TRankWords): TRank {
  if (count <= 1) {
    return { rank: words.only, among: words.onlyAmong };
  }

  const among = plural(locale, count, words.among);

  if (rank === 1) {
    return { rank: words.oldest, among };
  }

  return { rank: rank === count ? words.newest : words.nth(rank), among };
}

/**
 * @description
 * Write a value with a duration unit, the way a language abbreviates it
 *
 * @param value - The value
 * @param unit - The unit
 * @param units - The language's abbreviations
 * @param separator - What goes between the value and the unit
 * @returns The value and its unit
 */
export function formatUnit(value: number, unit: TDurationUnit, units: Record<TDurationUnit, string>, separator: string): string {
  return `${value}${separator}${units[unit]}`;
}
