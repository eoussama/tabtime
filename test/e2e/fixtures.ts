import type { BrowserContext, Page } from "@playwright/test";

import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import process from "node:process";
import { test as base, chromium } from "@playwright/test";

import { STARTUP_GRACE } from "../../src/lib/constants/tracking.constant.ts";



const EXTENSION = resolve(import.meta.dirname, "../../.output/chrome-mv3");

/**
 * @description
 * What the tests read from a stored tab record
 */
export type TStoredTab = {
  url: string;
  openedAt: number;
  estimated: boolean;
  visits: number;
  kept?: boolean;
};

type TFixtures = {
  context: BrowserContext;
  extensionId: string;
  openPopup: () => Promise<Page>;
};

// The extension API, as seen from an extension page.
type TChrome = { storage: { local: { get: (keys: null) => Promise<Record<string, any>> } } };

/**
 * @description
 * Tests with a browser that has the built extension loaded.
 * Set E2E_CHANNEL to pick the browser, for example msedge; Playwright's Chromium is used by default.
 */
export const test = base.extend<TFixtures>({
  // eslint-disable-next-line no-empty-pattern
  context: async ({}, use) => {
    if (!existsSync(join(EXTENSION, "manifest.json"))) {
      throw new Error("Build the extension first with pnpm build.");
    }

    const profile = mkdtempSync(join(tmpdir(), "tabtime-e2e-"));
    const context = await chromium.launchPersistentContext(profile, {
      channel: process.env.E2E_CHANNEL ?? "chromium",
      headless: true,
      viewport: { width: 420, height: 580 },
      args: [`--disable-extensions-except=${EXTENSION}`, `--load-extension=${EXTENSION}`],
    });

    await use(context);
    await context.close();
    rmSync(profile, { recursive: true, force: true });
  },

  extensionId: async ({ context }, use) => {
    const worker = context.serviceWorkers()[0] ?? await context.waitForEvent("serviceworker");

    await use(new URL(worker.url()).host);
  },

  // The popup, opened as a page so the test can drive it.
  openPopup: async ({ context, extensionId }, use) => {
    await use(async () => {
      const page = await context.newPage();

      await page.goto(`chrome-extension://${extensionId}/popup.html`);
      await page.waitForSelector("header");

      return page;
    });
  },
});

export { expect } from "@playwright/test";

/**
 * @description
 * Read everything the extension stored, from one of its pages
 */
export async function stored(page: Page): Promise<Record<string, any>> {
  return page.evaluate(async () => (globalThis as unknown as { chrome: TChrome }).chrome.storage.local.get(null));
}

/**
 * @description
 * Read the stored record of the tab whose URL ends with a path
 */
export async function recordOf(page: Page, path: string): Promise<TStoredTab | undefined> {
  const tabs = (await stored(page)).tabs as Record<string, TStoredTab>;

  return Object.values(tabs).find(record => record.url.endsWith(`/${path}`));
}

/**
 * @description
 * Open a page of the test server in a new tab
 */
export async function openSite(context: BrowserContext, path: string): Promise<Page> {
  const page = await context.newPage();

  await page.goto(`http://localhost:4179/${path}`);

  return page;
}

/**
 * @description
 * Wait past the startup grace, during which the browser's own tab activations are not counted as visits
 */
export async function pastStartup(page: Page): Promise<void> {
  await page.waitForTimeout(STARTUP_GRACE + 500);
}
