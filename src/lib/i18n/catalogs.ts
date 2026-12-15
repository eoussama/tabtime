import type { TLocale } from "./locales.ts";
import type { TMessages } from "./messages/en.ts";

import { ar } from "./messages/ar.ts";
import { de } from "./messages/de.ts";
import { en } from "./messages/en.ts";
import { es } from "./messages/es.ts";
import { fr } from "./messages/fr.ts";
import { it } from "./messages/it.ts";
import { ptBR } from "./messages/pt-BR.ts";



/**
 * @description
 * Messages of every language. They are small, so they are bundled rather than loaded on demand,
 * which keeps the popup from waiting on a second file before it can render.
 */
export const CATALOGS: Record<TLocale, TMessages> = {
  "en": en,
  "fr": fr,
  "ar": ar,
  "es": es,
  "de": de,
  "it": it,
  "pt-BR": ptBR,
};
