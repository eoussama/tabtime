import type { TMessage, TMessageResponse } from "../types/message.type.ts";

import { tryCatch } from "@eoussama/core";
import { browser } from "wxt/browser";



/**
 * @description
 * Ask the background to do something; it runs the work in its queue
 *
 * @param message - The request
 * @returns True if the background did it, false otherwise
 */
export async function sendToBackground(message: TMessage): Promise<boolean> {
  const [error, response] = await tryCatch<Error, TMessageResponse>(browser.runtime.sendMessage(message));

  return !error && response?.ok === true;
}
