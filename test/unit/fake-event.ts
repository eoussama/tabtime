/**
 * @description
 * A browser event for the parts of the extension API the fake browser does not implement
 */
export type TFakeEvent<TArgs extends Array<unknown>> = {
  addListener: (listener: (...args: TArgs) => unknown) => void;
  removeListener: (listener: (...args: TArgs) => unknown) => void;
  hasListener: (listener: (...args: TArgs) => unknown) => boolean;
  trigger: (...args: TArgs) => Promise<Array<unknown>>;
};

/**
 * @description
 * Create a browser event whose listeners tests can trigger
 *
 * @returns The event
 */
export function fakeEvent<TArgs extends Array<unknown>>(): TFakeEvent<TArgs> {
  const listeners = new Set<(...args: TArgs) => unknown>();

  return {
    addListener: listener => listeners.add(listener),
    removeListener: listener => listeners.delete(listener),
    hasListener: listener => listeners.has(listener),
    trigger: async (...args) => Promise.all([...listeners].map(listener => listener(...args))),
  };
}
