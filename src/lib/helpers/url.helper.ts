import type { TNullable, TUnsafe } from "@eoussama/core";
import { tryCatchSync } from "@eoussama/core";

import { MAX_FAVICON_LENGTH } from "../constants/tracking.constant.ts";



/**
 * @description
 * Parse a URL without throwing
 *
 * @param url - The URL to parse
 * @returns The parsed URL, or null when it is invalid
 */
function parseUrl(url: string): TNullable<URL> {
  const [error, parsed] = tryCatchSync(() => new URL(url));

  return error ? null : parsed;
}

/**
 * @description
 * Get the site of a web page, the host without a leading www.
 * Only http and https pages count as sites.
 *
 * @example
 * getSiteHost("https://www.github.com/eoussama"); // "github.com"
 * getSiteHost("chrome://extensions"); // null
 *
 * @param url - The page URL
 * @returns The site host, or null when the page is not a website
 */
export function getSiteHost(url: TUnsafe<string>): TNullable<string> {
  // A missing address cannot be parsed, so it is no site either.
  const parsed = parseUrl(url as string);

  if (!parsed || (parsed.protocol !== "http:" && parsed.protocol !== "https:")) {
    return null;
  }

  return parsed.hostname.replace(/^www\./, "") || null;
}

/**
 * @description
 * Get the name to show for a tab: its title, else its URL, else a fallback such as "New tab"
 *
 * @param title - The tab title
 * @param url - The tab URL
 * @param fallback - The name for a tab with neither
 * @returns The name to show
 */
export function getTitle(title: string, url: string, fallback: string): string {
  return title || url || fallback;
}

/**
 * @description
 * Get a short, readable form of a URL, for display
 *
 * @example
 * getDisplayUrl("https://www.github.com/eoussama?tab=repositories"); // "github.com/eoussama"
 *
 * @param url - The page URL
 * @returns The readable URL
 */
export function getDisplayUrl(url: string): string {
  const parsed = parseUrl(url);

  if (!parsed) {
    return url;
  }

  if (parsed.protocol === "http:" || parsed.protocol === "https:") {
    const path = parsed.pathname.replace(/\/$/, "");

    return `${parsed.hostname.replace(/^www\./, "")}${path}`;
  }

  if (parsed.protocol === "file:") {
    const name = parsed.pathname.slice(parsed.pathname.lastIndexOf("/") + 1);
    const [error, decoded] = tryCatchSync(() => decodeURIComponent(name));

    // A stray "%" that starts no escape cannot be decoded, so the name is shown as it is.
    return error ? name : decoded;
  }

  // Browser pages (about:blank, edge://settings/…) read best as they are.
  return url.replace(/[?#].*/, "").replace(/\/$/, "");
}

/**
 * @description
 * Check if a favicon URL can be shown in an extension page.
 * Browser-internal icons (chrome://, edge://…) cannot.
 *
 * @param url - The favicon URL
 * @returns True if the icon can be shown, false otherwise
 */
export function isShowableIcon(url: TUnsafe<string>): url is string {
  return typeof url === "string" && /^(?:https?:|data:image\/)/.test(url);
}

/**
 * @description
 * Check if a favicon URL is worth keeping in storage.
 * Inline images can be large, so only short web URLs are kept.
 *
 * @param url - The favicon URL
 * @returns True if the icon should be stored, false otherwise
 */
export function isStorableIcon(url: TUnsafe<string>): url is string {
  return typeof url === "string" && /^https?:/.test(url) && url.length <= MAX_FAVICON_LENGTH;
}
