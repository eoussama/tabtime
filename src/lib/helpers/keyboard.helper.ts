import type { TNullable } from "@eoussama/core";



/**
 * @description
 * The parts of a key event needed to recognize shortcuts
 */
export type TKeyEvent = {
  key: string;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
  target: TNullable<EventTarget>;
};

/**
 * @description
 * Check if an element takes text input, or is a list that reacts to typed characters,
 * in which case typed keys belong to it rather than to shortcuts
 *
 * @param target - The element that has focus
 * @returns True if typed keys belong to the element, false otherwise
 */
export function isTypingTarget(target: TNullable<EventTarget>): boolean {
  if (!target || typeof (target as Partial<Element>).closest !== "function") {
    return false;
  }

  const element = target as HTMLElement;

  return element.isContentEditable === true
    || ["INPUT", "TEXTAREA", "SELECT"].includes(element.tagName)
    || element.closest("[role='listbox']") !== null;
}

/**
 * @description
 * Check if a key event is the search shortcut: a slash typed outside of a text field
 *
 * @param event - The key event
 * @returns True if the event should move focus to the search, false otherwise
 */
export function isSearchShortcut(event: TKeyEvent): boolean {
  return event.key === "/" && !event.ctrlKey && !event.metaKey && !event.altKey && !isTypingTarget(event.target);
}
