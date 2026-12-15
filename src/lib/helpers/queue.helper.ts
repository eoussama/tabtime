/**
 * @description
 * Run a task after every task queued before it
 */
export type TQueue = <T>(task: () => Promise<T>) => Promise<T>;

/**
 * @description
 * Create a queue that runs tasks one at a time, in order.
 * Storage updates read, change and write values, so running them one at a time keeps them from overwriting each other.
 * A failing task does not stop the ones after it.
 *
 * @returns The queue
 */
export function createQueue(): TQueue {
  let tail: Promise<unknown> = Promise.resolve();

  return <T>(task: () => Promise<T>): Promise<T> => {
    const run = tail.then(task);

    tail = run.catch(() => undefined);

    return run;
  };
}
