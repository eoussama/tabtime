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

const pluralRules = new Map<string, Intl.PluralRules>();

/**
 * @description
 * Format a number for a language
 *
 * @param locale - The language
 * @param value - The number
 * @returns The formatted number
 */
export function formatNumber(locale: string, value: number): string {
  return value.toLocaleString(locale);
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
