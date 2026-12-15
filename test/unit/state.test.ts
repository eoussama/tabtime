import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";



type TListener = (event: { matches: boolean }) => void;

/**
 * @param matches
 * @description
 * Stand in for the system dark mode query, and let tests change it
 */
function mockSystemDark(matches: boolean): { change: (next: boolean) => void } {
  const listeners: Array<TListener> = [];
  const query = { matches, addEventListener: (_: string, listener: TListener) => listeners.push(listener) };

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

  return import("../../src/lib/state/settings.svelte.ts");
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

  it("follows the system theme and the browser's language by default", async () => {
    const system = mockSystemDark(false);
    const { initSettings, settings, i18n } = await load();

    initSettings();
    expect(settings.theme).toBe("system");
    expect(settings.language).toBe("system");
    expect(root().classList.contains("light")).toBe(true);
    expect(root().lang).toBe("en");
    expect(root().dir).toBe("ltr");
    expect(i18n.t.viewTabs).toBe("Tabs");

    system.change(true);
    expect(root().classList.contains("dark")).toBe(true);
  });

  it("applies and remembers a chosen theme over the system one", async () => {
    mockSystemDark(true);
    localStorage.setItem("tabtime:theme", "light");

    const { initSettings, settings } = await load();

    initSettings();
    expect(root().classList.contains("light")).toBe(true);

    settings.setTheme("dark");
    expect(root().classList.contains("dark")).toBe(true);
    expect(localStorage.getItem("tabtime:theme")).toBe("dark");
    expect(settings.theme).toBe("dark");
  });

  it("applies and remembers a chosen language, with its direction", async () => {
    mockSystemDark(false);
    vi.spyOn(navigator, "languages", "get").mockReturnValue(["fr-CA"]);
    localStorage.setItem("tabtime:language", "ar");

    const { initSettings, settings, i18n, fmt } = await load();

    initSettings();
    expect(root().lang).toBe("ar");
    expect(root().dir).toBe("rtl");
    expect(i18n.locale).toBe("ar");
    expect(settings.systemLocale).toBe("fr");

    settings.setLanguage("system");
    expect(localStorage.getItem("tabtime:language")).toBe("system");
    expect(root().lang).toBe("fr");
    expect(i18n.t.viewTabs).toBe("Onglets");
    expect(fmt.duration(2 * 60 * 60 * 1000)).toBe("2h");
    expect(fmt.number(12345)).toBe((12345).toLocaleString("fr"));
    expect(fmt.moment(Date.now(), Date.now())).toMatch(/^aujourd'hui à /);
    expect(fmt.rank(2, 5)).toEqual({ rank: "2e plus ancien", among: "sur 5 onglets" });
  });

  it("ignores invalid saved values", async () => {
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

    initSettings();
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

  it("starts the tracker in the background", async () => {
    vi.resetModules();
    vi.doMock("../../src/lib/services/tracker.service.ts", () => ({ startTracker: vi.fn() }));

    const { startTracker } = await import("../../src/lib/services/tracker.service.ts");
    const background = (await import("../../src/entrypoints/background.ts")).default as unknown as { main: () => void };

    background.main();
    expect(startTracker).toHaveBeenCalledTimes(1);
    vi.doUnmock("../../src/lib/services/tracker.service.ts");
  });
});
