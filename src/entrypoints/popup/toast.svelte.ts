import type { TNullable } from "@eoussama/core";



/**
 * @description
 * A short message at the bottom of the popup, with an optional action
 */
export type TToast = {
  id: number;
  message: string;
  action?: { label: string; run: () => void };
};

const DURATION = 6000;

let current = $state<TNullable<TToast>>(null);
let timer: ReturnType<typeof setTimeout> | undefined;
let nextId = 0;

/**
 * @description
 * The toast shown at the bottom of the popup. A new toast replaces the previous one.
 */
export const toast = {
  get current(): TNullable<TToast> {
    return current;
  },

  show(message: string, action?: TToast["action"]): void {
    clearTimeout(timer);
    nextId += 1;
    current = { id: nextId, message, action };
    timer = setTimeout(() => (current = null), DURATION);
  },

  dismiss(): void {
    clearTimeout(timer);
    current = null;
  },

  /**
   * @description
   * Run the toast's action and hide it. The action is read before hiding, since hiding clears it.
   */
  act(): void {
    const action = current?.action;

    this.dismiss();
    action?.run();
  },
};
