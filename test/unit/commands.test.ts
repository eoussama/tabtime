import { describe, expect, it, vi } from "vitest";
import { browser } from "wxt/browser";

import { settled } from "../../src/lib/services/background.service.ts";
import { findPrevious, loadShortcuts, openShortcutSettings, startCommands, switchToPrevious } from "../../src/lib/services/commands.service.ts";
import { fakeEvent } from "./fake-event.ts";
import { browserTab as tab, tabRecord } from "./fakes.ts";



describe("keyboard shortcuts", () => {
  it("finds the tab used before the current one, never mixing private and regular tabs", () => {
    const current = tab(1, "https://a.com/", { lastAccessed: 100 });
    const tabs = [current, tab(2, "", { lastAccessed: 50 }), tab(3, "", { lastAccessed: 10 }), tab(4, "", { lastAccessed: 90, incognito: true }), tab(undefined, "")];

    expect(findPrevious(tabs, current, {})?.id).toBe(2);
    // TabTime's own count wins when it is more recent than the browser's.
    expect(findPrevious(tabs, current, { 3: tabRecord("", { lastVisitedAt: 80 }) })?.id).toBe(3);
    expect(findPrevious(tabs, tabs[3]!, {})).toBeNull();
    expect(findPrevious([tab(5, "")], null, {})?.id).toBe(5);
    expect(findPrevious([], null, {})).toBeNull();
    expect(findPrevious([tab(6, ""), tab(7, "", { lastAccessed: 1 })], null, {})?.id).toBe(7);
  });

  it("switches to the previous tab when its shortcut is pressed", async () => {
    const onCommand = fakeEvent<[string]>();

    vi.spyOn(browser.commands.onCommand, "addListener").mockImplementation(onCommand.addListener as never);
    vi.spyOn(browser.tabs, "query").mockImplementation((async (query: { active?: boolean }) => (query.active ? [tab(1, "", { lastAccessed: 9 })] : [tab(1, "", { lastAccessed: 9 }), tab(2, "", { lastAccessed: 5, windowId: 3 })])) as never);
    const update = vi.spyOn(browser.tabs, "update").mockResolvedValue(undefined as never);
    const focus = vi.spyOn(browser.windows, "update").mockResolvedValue(undefined as never);

    startCommands();
    await onCommand.trigger("other");
    await onCommand.trigger("previous-tab");
    await settled();
    expect(update).toHaveBeenCalledWith(2, { active: true });
    expect(focus).toHaveBeenCalledWith(3, { focused: true });

    // Nothing happens with a single tab.
    vi.spyOn(browser.tabs, "query").mockResolvedValue([] as never);
    await switchToPrevious();
    expect(update).toHaveBeenCalledTimes(1);
  });

  it("opens the browser's shortcut settings", async () => {
    const create = vi.spyOn(browser.tabs, "create").mockResolvedValue(undefined as never);

    await openShortcutSettings();
    expect(create).toHaveBeenLastCalledWith({ url: "chrome://extensions/shortcuts" });

    vi.spyOn(navigator, "userAgent", "get").mockReturnValue("Mozilla/5.0 Chrome/140 Edg/140");
    await openShortcutSettings();
    expect(create).toHaveBeenLastCalledWith({ url: "edge://extensions/shortcuts" });

    vi.stubGlobal("navigator", undefined);
    await openShortcutSettings();
    expect(create).toHaveBeenLastCalledWith({ url: "chrome://extensions/shortcuts" });

    const open = vi.fn(async () => undefined);

    (browser.commands as unknown as { openShortcutSettings?: unknown }).openShortcutSettings = open;
    await openShortcutSettings();
    expect(open).toHaveBeenCalledTimes(1);
    delete (browser.commands as unknown as { openShortcutSettings?: unknown }).openShortcutSettings;
  });

  it("lists the shortcuts with their keys", async () => {
    vi.spyOn(browser.commands, "getAll").mockResolvedValue([{ name: "_execute_action", shortcut: "Alt+Shift+Y" }, { name: "previous-tab", shortcut: "" }, { description: "nameless" }] as never);

    expect(await loadShortcuts()).toEqual([{ name: "_execute_action", keys: "Alt+Shift+Y" }, { name: "previous-tab", keys: "" }]);

    vi.spyOn(browser.commands, "getAll").mockResolvedValue([{ name: "previous-tab" }] as never);
    expect(await loadShortcuts()).toEqual([{ name: "previous-tab", keys: "" }]);
  });
});

describe("keyboard shortcut details", () => {
  it("keeps the first of two tabs looked at at the same time", () => {
    expect(findPrevious([tab(1, "", { lastAccessed: 5 }), tab(2, "", { lastAccessed: 5 })], tab(9, ""), {})?.id).toBe(1);
  });

  it("looks for the active tab of the last focused window, and answers only its own shortcut", async () => {
    const onCommand = fakeEvent<[string]>();

    vi.spyOn(browser.commands.onCommand, "addListener").mockImplementation(onCommand.addListener as never);

    const query = vi.spyOn(browser.tabs, "query").mockImplementation((async (options: { active?: boolean }) => (options.active ? [tab(1, "", { lastAccessed: 9 })] : [tab(1, "", { lastAccessed: 9 }), tab(2, "", { lastAccessed: 5 })])) as never);
    const update = vi.spyOn(browser.tabs, "update").mockResolvedValue(undefined as never);

    startCommands();
    await onCommand.trigger("other");
    await settled();
    expect(update).not.toHaveBeenCalled();

    await onCommand.trigger("previous-tab");
    await settled();
    expect(query).toHaveBeenCalledWith({ active: true, lastFocusedWindow: true });
    expect(query).toHaveBeenCalledWith({});
  });
});
