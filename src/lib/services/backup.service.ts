import type { TBackup, TBackupData } from "../helpers/backup.helper.ts";

import { browser } from "wxt/browser";

import { buildBackup, toCsv } from "../helpers/backup.helper.ts";
import { sendToBackground } from "./message.service.ts";
import { readLimits, readSettings } from "./settings.service.ts";
import { readAll } from "./storage.service.ts";



/**
 * @description
 * Gather the history and the settings into a backup
 *
 * @returns The backup
 */
export async function createBackup(): Promise<TBackup> {
  const [{ activity, sites, timelines }, settings, limits] = await Promise.all([readAll(), readSettings(), readLimits()]);

  return buildBackup({ settings, limits, activity, sites, timelines }, browser.runtime.getManifest().version, Date.now());
}

/**
 * @description
 * Gather each site's days as a spreadsheet
 *
 * @returns The CSV text
 */
export async function createCsv(): Promise<string> {
  return toCsv((await readAll()).sites);
}

/**
 * @description
 * Ask the background to replace the history and the settings with a backup's
 *
 * @param data - The backup data
 * @returns True if the backup is in place, false otherwise
 */
export async function restoreBackup(data: TBackupData): Promise<boolean> {
  return sendToBackground({ type: "import-data", data });
}
