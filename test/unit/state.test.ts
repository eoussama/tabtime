import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";



type TListener = (event: { matches: boolean }) => void;

/**
 * @param matches
 * @description
 * Stand in for the system dark mode query, and let tests change it
 */
function mockSystemDark(matches: boolean): { change: (next: boolean) => void } {
  const listeners: Array<TListener> = [];
  const query = { matches, addEventListener: (name: string, listener: TListener) => name === "change" && listeners.push(listener) };

  vi.stubGlobal("matchMedia", vi.fn(() => query));

  return {
    change: (next) => {
      query.matches = next;
      listeners.forEach(listener => listener({ matches: next }));
    },
  };
}

async function load() {
  vi.resetModules();

  const state = await import("../../src/lib/state/settings.svelte.ts");
  // The modules were reset, so the browser has to come from the same fresh graph as the settings.
  const { browser } = await import("wxt/browser");

  return { ...state, browser };
}

const root = () => document.documentElement;

describe("settings", () => {
  beforeEach(() => {
    localStorage.clear();
    root().className = "";
    vi.spyOn(navigator, "languages", "get").mockReturnValue(["en-US"]);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("follows the system theme and the browser's language by default, and saves them", async () => {
    const system = mockSystemDark(false);
    const { initSettings, settings, i18n, browser } = await load();

    await initSettings();
    expect(settings.theme).toBe("system");
    expect(settings.language).toBe("system");
    expect(root().classList.contains("light")).toBe(true);
    expect(root().lang).toBe("en");
    expect(root().dir).toBe("ltr");
    expect(i18n.t.viewTabs).toBe("Tabs");
    expect((await browser.storage.local.get("settings")).settings).toEqual(settings.current);

    system.change(true);
    expect(root().classList.contains("dark")).toBe(true);
  });

  it("keeps the theme and language chosen before settings were shared", async () => {
    mockSystemDark(false);
    localStorage.setItem("tabtime:theme", "dark");
    localStorage.setItem("tabtime:language", "fr");

    const { initSettings, browser } = await load();

    await initSettings();
    expect((await browser.storage.local.get("settings")).settings).toEqual(expect.objectContaining({ theme: "dark", language: "fr" }));
  });

  it("applies and saves a chosen theme over the system one", async () => {
    mockSystemDark(true);
    localStorage.setItem("tabtime:theme", "light");

    const { initSettings, settings, browser } = await load();

    await initSettings();
    expect(root().classList.contains("light")).toBe(true);

    settings.setTheme("dark");
    expect(root().classList.contains("dark")).toBe(true);
    expect(localStorage.getItem("tabtime:theme")).toBe("dark");
    expect(settings.theme).toBe("dark");
    await vi.waitFor(async () => expect(((await browser.storage.local.get("settings")).settings as { theme: string }).theme).toBe("dark"));
  });

  it("uses the saved settings over the cached ones, and follows changes made elsewhere", async () => {
    mockSystemDark(false);
    localStorage.setItem("tabtime:theme", "light");

    const { initSettings, settings, browser } = await load();

    await browser.storage.local.set({ settings: { theme: "dark", badge: "off" } });
    await initSettings();
    expect(root().classList.contains("dark")).toBe(true);
    expect(settings.current.badge).toBe("off");
    expect(localStorage.getItem("tabtime:theme")).toBe("dark");

    await browser.storage.local.set({ settings: { ...settings.current, theme: "light", tabCap: 50 } });
    await vi.waitFor(() => expect(settings.current.tabCap).toBe(50));
    expect(root().classList.contains("light")).toBe(true);
  });

  it("keeps the cached settings when the saved ones cannot be read", async () => {
    mockSystemDark(false);
    vi.spyOn(console, "error").mockImplementation(() => undefined);

    const { initSettings, settings, browser } = await load();

    vi.spyOn(browser.storage.local, "get").mockRejectedValueOnce(new Error("storage is gone"));
    await initSettings();
    expect(settings.theme).toBe("system");
    expect(console.error).toHaveBeenCalledWith("[TabTime] loading settings failed:", expect.any(Error));
  });

  it("applies a chosen language, with its direction and week start", async () => {
    mockSystemDark(false);
    vi.spyOn(navigator, "languages", "get").mockReturnValue(["fr-CA"]);
    localStorage.setItem("tabtime:language", "ar");

    const { initSettings, settings, i18n, fmt } = await load();

    await initSettings();
    expect(root().lang).toBe("ar");
    expect(root().dir).toBe("rtl");
    expect(i18n.locale).toBe("ar");
    expect(settings.systemLocale).toBe("fr");
    expect(settings.weekStart).toBe(6);

    settings.setLanguage("system");
    expect(localStorage.getItem("tabtime:language")).toBe("system");
    expect(root().lang).toBe("fr");
    expect(settings.weekStart).toBe(1);
    expect(i18n.t.viewTabs).toBe("Onglets");
    expect(fmt.duration(2 * 60 * 60 * 1000)).toBe("2h");
    expect(fmt.compact(26 * 60 * 60 * 1000)).toBe("1j");
    expect(fmt.span(2 * 60 * 60 * 1000)).toBe("2 heures");
    expect(fmt.number(12345)).toBe((12345).toLocaleString("fr"));
    expect(fmt.moment(Date.now(), Date.now())).toMatch(/^aujourd'hui à /);
    expect(fmt.rank(2, 5)).toEqual({ rank: "2e plus ancien", among: "sur 5 onglets" });

    settings.update({ weekStart: "sunday" });
    expect(settings.weekStart).toBe(0);
  });

  it("ignores invalid cached values", async () => {
    mockSystemDark(false);
    localStorage.setItem("tabtime:theme", "purple");
    localStorage.setItem("tabtime:language", "xx");

    const { settings } = await load();

    expect(settings.theme).toBe("system");
    expect(settings.language).toBe("system");
  });

  it("copes without a system theme query or browser languages", async () => {
    vi.stubGlobal("matchMedia", undefined);
    vi.stubGlobal("navigator", undefined);

    const { initSettings, i18n } = await load();

    await initSettings();
    expect(root().classList.contains("light")).toBe(true);
    expect(i18n.locale).toBe("en");
  });

  it("copes with a browser that lists no languages", async () => {
    mockSystemDark(false);
    vi.stubGlobal("navigator", {});

    const { i18n } = await load();

    expect(i18n.locale).toBe("en");
  });
});

describe("preferences", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("reads and writes allowed values", async () => {
    const { readPreference, writePreference } = await import("../../src/lib/helpers/preference.helper.ts");

    expect(readPreference("view", ["tabs", "activity"], "tabs")).toBe("tabs");
    writePreference("view", "activity");
    expect(readPreference("view", ["tabs", "activity"], "tabs")).toBe("activity");
    writePreference("view", "other");
    expect(readPreference("view", ["tabs", "activity"], "tabs")).toBe("tabs");
  });

  it("falls back when local storage is unavailable", async () => {
    const { readPreference, writePreference } = await import("../../src/lib/helpers/preference.helper.ts");

    const denied = (): never => {
      throw new Error("denied");
    };

    vi.stubGlobal("localStorage", { getItem: denied, setItem: denied });

    expect(() => writePreference("view", "activity")).not.toThrow();
    expect(readPreference("view", ["tabs", "activity"], "tabs")).toBe("tabs");
  });
});

describe("toast", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("shows one message at a time and hides it after a while", async () => {
    const { toast } = await import("../../src/entrypoints/popup/toast.svelte.ts");

    toast.show("first");
    toast.show("second");
    expect(toast.current?.message).toBe("second");

    vi.advanceTimersByTime(6000);
    expect(toast.current).toBeNull();
  });

  it("runs its action once, after hiding", async () => {
    const { toast } = await import("../../src/entrypoints/popup/toast.svelte.ts");
    const run = vi.fn(() => expect(toast.current).toBeNull());

    toast.show("closed", { label: "Undo", run });
    toast.act();
    toast.act();
    expect(run).toHaveBeenCalledTimes(1);

    toast.show("no action");
    toast.act();
    toast.dismiss();
    expect(toast.current).toBeNull();
  });
});

describe("small modules", () => {
  it("shares one tooltip tether", async () => {
    const { tooltip } = await import("../../src/entrypoints/popup/tooltip.ts");

    expect(tooltip).toBeDefined();
  });

  it("merges class names, later ones winning", async () => {
    const { cn } = await import("../../src/lib/utils.ts");

    expect(cn("px-2 text-sm", false && "hidden", "px-4")).toBe("text-sm px-4");
  });

  it("starts the background services", async () => {
    vi.resetModules();
    vi.doMock("../../src/lib/services/tracker.service.ts", () => ({ startTracker: vi.fn() }));
    vi.doMock("../../src/lib/services/sleep.service.ts", () => ({ startSleep: vi.fn() }));
    vi.doMock("../../src/lib/services/focus.service.ts", () => ({ startFocus: vi.fn() }));
    vi.doMock("../../src/lib/services/toolbar.service.ts", () => ({ startToolbar: vi.fn() }));
    vi.doMock("../../src/lib/services/limits.service.ts", () => ({ startLimits: vi.fn() }));
    vi.doMock("../../src/lib/services/commands.service.ts", () => ({ startCommands: vi.fn() }));

    const { startTracker } = await import("../../src/lib/services/tracker.service.ts");
    const { startSleep } = await import("../../src/lib/services/sleep.service.ts");
    const { startFocus } = await import("../../src/lib/services/focus.service.ts");
    const { startToolbar } = await import("../../src/lib/services/toolbar.service.ts");
    const { startLimits } = await import("../../src/lib/services/limits.service.ts");
    const { startCommands } = await import("../../src/lib/services/commands.service.ts");
    const background = (await import("../../src/entrypoints/background.ts")).default as unknown as { main: () => void };

    background.main();
    expect(startTracker).toHaveBeenCalledTimes(1);
    expect(startSleep).toHaveBeenCalledTimes(1);
    expect(startFocus).toHaveBeenCalledTimes(1);
    expect(startToolbar).toHaveBeenCalledTimes(1);
    expect(startLimits).toHaveBeenCalledTimes(1);
    expect(startCommands).toHaveBeenCalledTimes(1);
    vi.doUnmock("../../src/lib/services/tracker.service.ts");
    vi.doUnmock("../../src/lib/services/sleep.service.ts");
    vi.doUnmock("../../src/lib/services/focus.service.ts");
    vi.doUnmock("../../src/lib/services/toolbar.service.ts");
    vi.doUnmock("../../src/lib/services/limits.service.ts");
    vi.doUnmock("../../src/lib/services/commands.service.ts");
  });
});

describe("settings details", () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.className = "";
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("asks the browser for the dark mode query", async () => {
    mockSystemDark(false);

    await load();
    expect(globalThis.matchMedia).toHaveBeenCalledWith("(prefers-color-scheme: dark)");
  });
});

describe("toast details", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("restarts the clock for each message, gives each its own id, and stops it when dismissed", async () => {
    const { toast } = await import("../../src/entrypoints/popup/toast.svelte.ts");

    toast.show("first");

    const first = toast.current?.id;

    vi.advanceTimersByTime(5000);
    toast.show("second");
    expect(toast.current?.id).toBe((first as number) + 1);
    vi.advanceTimersByTime(2000);
    expect(toast.current?.message).toBe("second");
    vi.advanceTimersByTime(4000);
    expect(toast.current).toBeNull();

    toast.show("third");
    toast.dismiss();
    expect(vi.getTimerCount()).toBe(0);
  });
});
