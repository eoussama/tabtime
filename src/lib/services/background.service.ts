import type { TNullable } from "@eoussama/core";

import { tryCatch } from "@eoussama/core";

import { createQueue } from "../helpers/queue.helper.ts";
import { readSession } from "./storage.service.ts";



/**
 * @description
 * When the browser session started, and whether it started with this background
 */
export type TSession = { startedAt: number; isNew: boolean };

/**
 * @description
 * Run background work one task at a time, so tasks never read and write the same storage at once
 */
export const enqueue = createQueue();

// When the browser session started does not change while the background runs, so it is read once.
let session: TNullable<Promise<TSession>> = null;

/**
 * @description
 * Get when the browser session started, reading it once per background start
 *
 * @param now - The current time in milliseconds since the epoch
 * @returns When the session started, and whether it started with this background
 */
export async function getSession(now: number): Promise<TSession> {
  // A failed read is not kept, so the next task tries again.
  session ??= readSession(now).catch((error: unknown) => {
    session = null;
    throw error;
  });

  return session;
}

/**
 * @description
 * Forget the session read so far, for a background that starts again
 */
export function resetSession(): void {
  session = null;
}

/**
 * @description
 * Queue a task, logging its failure without stopping the queue
 *
 * @param name - The task name, used in logs
 * @param task - The task
 */
export function run(name: string, task: () => Promise<void>): void {
  void enqueue(async () => {
    const [error] = await tryCatch(task);

    if (error) {
      console.error(`[TabTime] ${name} failed:`, error);
    }
  });
}

/**
 * @description
 * Wait until every task queued so far has run, so the stored state is consistent
 *
 * @returns A promise that resolves once the queue is idle
 */
export async function settled(): Promise<void> {
  await enqueue(async () => undefined);
}
