import type { TKeyEvent } from "../../src/lib/helpers/keyboard.helper.ts";

import assert from "node:assert/strict";
import { describe, it } from "vitest";

import { isSearchShortcut, isTypingTarget } from "../../src/lib/helpers/keyboard.helper.ts";



function element(tagName: string, options: { editable?: boolean; inListbox?: boolean } = {}): EventTarget {
  return {
    tagName,
    isContentEditable: options.editable ?? false,
    closest: (selector: string) => (selector === "[role='listbox']" && options.inListbox ? {} : null),
  } as unknown as EventTarget;
}

function key(value: string, target: EventTarget | null, modifiers: Partial<TKeyEvent> = {}): TKeyEvent {
  return { key: value, ctrlKey: false, metaKey: false, altKey: false, target, ...modifiers };
}

describe("isTypingTarget", () => {
  it("recognizes elements that take typed keys", () => {
    assert.equal(isTypingTarget(element("INPUT")), true);
    assert.equal(isTypingTarget(element("TEXTAREA")), true);
    assert.equal(isTypingTarget(element("DIV", { editable: true })), true);
    assert.equal(isTypingTarget(element("DIV", { inListbox: true })), true);
    assert.equal(isTypingTarget(element("BUTTON")), false);
    assert.equal(isTypingTarget(element("BODY")), false);
    assert.equal(isTypingTarget(null), false);
  });
});

describe("isSearchShortcut", () => {
  it("is a slash typed outside of a text field", () => {
    assert.equal(isSearchShortcut(key("/", element("BODY"))), true);
    assert.equal(isSearchShortcut(key("/", element("BUTTON"))), true);
  });

  it("leaves slashes typed in a text field alone", () => {
    assert.equal(isSearchShortcut(key("/", element("INPUT"))), false);
  });

  it("ignores other keys and modified slashes", () => {
    assert.equal(isSearchShortcut(key("a", element("BODY"))), false);
    assert.equal(isSearchShortcut(key("/", element("BODY"), { ctrlKey: true })), false);
    assert.equal(isSearchShortcut(key("/", element("BODY"), { metaKey: true })), false);
    assert.equal(isSearchShortcut(key("/", element("BODY"), { altKey: true })), false);
  });
});
