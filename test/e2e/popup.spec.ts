import { Buffer } from "node:buffer";

import { expect, openSite, pastStartup, recordOf, stored, test } from "./fixtures.ts";



const rows = "ul[aria-label='Open tabs'] li[data-index]";

test("lists open tabs with their age, and searches them", async ({ context, openPopup }) => {
  await openSite(context, "alpha");
  await openSite(context, "beta");

  const popup = await openPopup();

  await expect(popup.locator(rows, { hasText: "Page /alpha" })).toBeVisible();
  await expect(popup.locator(rows, { hasText: "Page /beta" })).toBeVisible();
  await expect(popup.getByRole("region", { name: "Current tab" })).toContainText("Open for");

  await popup.locator(rows, { hasText: "Page /alpha" }).hover();
  await expect(popup.getByRole("region", { name: "Hovered tab" })).toContainText("Page /alpha");

  const search = popup.getByRole("searchbox", { name: "Search tabs" });

  await search.fill("beta");
  await expect(popup.locator(rows)).toHaveCount(1);
  await search.press("Escape");
  await expect(search).toHaveValue("");

  await popup.locator(rows).first().locator("button").first().focus();
  await popup.keyboard.press("/");
  await expect(search).toBeFocused();
});

test("closes a tab and brings it back with undo, keeping its age", async ({ context, openPopup }) => {
  await openSite(context, "keep");

  const popup = await openPopup();
  const before = (await recordOf(popup, "keep"))!;
  const row = popup.locator(rows, { hasText: "Page /keep" });

  await row.hover();
  await row.getByRole("button", { name: /^Close/ }).click();
  await expect(popup.getByRole("status")).toContainText("Closed “Page /keep”");

  await popup.getByRole("status").getByRole("button", { name: "Undo" }).click();
  await expect.poll(async () => recordOf(popup, "keep")).toEqual(expect.objectContaining({ openedAt: before.openedAt }));
});

test("reopens a closed tab from the Closed view, with its age", async ({ context, openPopup }) => {
  const page = await openSite(context, "closed");
  const popup = await openPopup();
  const before = (await recordOf(popup, "closed"))!;

  await page.close();
  await popup.getByRole("tab", { name: "Closed" }).click();

  const item = popup.getByRole("button", { name: /Page \/closed/ });

  await expect(item).toContainText("Was open");
  await item.click();
  await expect.poll(async () => recordOf(popup, "closed")).toEqual(expect.objectContaining({ openedAt: before.openedAt }));
});

test("starts a fresh tab on a closed tab's address from zero", async ({ context, openPopup }) => {
  const first = await openSite(context, "again");
  const popup = await openPopup();
  const before = (await recordOf(popup, "again"))!;

  await first.close();
  await popup.waitForTimeout(1000);
  await openSite(context, "again");

  await expect.poll(async () => recordOf(popup, "again")).toEqual(expect.objectContaining({ estimated: false }));

  const after = (await recordOf(popup, "again"))!;

  expect(after.openedAt).toBeGreaterThan(before.openedAt);
});

test("switches language and theme, and remembers them", async ({ openPopup }) => {
  const popup = await openPopup();

  await popup.getByRole("button", { name: "Settings" }).click();
  await popup.getByRole("radio", { name: "Dark" }).click();
  await expect(popup.locator("html")).toHaveClass(/dark/);

  // Clicking the chosen theme again keeps it chosen, instead of leaving none.
  await popup.getByRole("radio", { name: "Dark" }).click();
  await expect(popup.getByRole("radio", { name: "Dark" })).toBeChecked();

  await popup.getByRole("combobox", { name: "Language" }).click();
  await popup.getByRole("option", { name: "Français" }).click();
  await expect(popup.locator("html")).toHaveAttribute("lang", "fr");
  await expect(popup.getByRole("tab", { name: "Onglets" })).toBeVisible();
  await expect(popup.getByText(/^Version \d+\.\d+\.\d+$/)).toBeVisible();

  await popup.reload();
  await expect(popup.locator("html")).toHaveClass(/dark/);
  await expect(popup.getByRole("tab", { name: "Onglets" })).toBeVisible();
});

test("counts visits and opens in the Activity view", async ({ context, openPopup }) => {
  const page = await openSite(context, "visited");

  await pastStartup(page);
  await openSite(context, "other");
  await page.bringToFront();

  const popup = await openPopup();

  await popup.getByRole("tab", { name: "Activity" }).click();
  await expect(popup.getByRole("region", { name: "Activity by day" })).toBeVisible();
  await expect(popup.getByRole("region", { name: "This week" })).toBeVisible();
  await expect.poll(async () => (await stored(popup))["site:localhost"]?.visits ?? 0).toBeGreaterThan(0);

  // The day panel shows today until another day is picked.
  const today = popup.locator("#day-title");

  await expect(today).toHaveText(new Intl.DateTimeFormat("en", { weekday: "long", month: "long", day: "numeric", year: "numeric" }).format(new Date()));
  await popup.getByRole("button", { name: "Previous day" }).click();
  await expect(today).not.toHaveText(new Intl.DateTimeFormat("en", { weekday: "long", month: "long", day: "numeric", year: "numeric" }).format(new Date()));
  await popup.getByRole("button", { name: "Today" }).click();

  await popup.getByRole("tab", { name: "Most visited" }).click();
  await expect(popup.getByRole("button", { name: /localhost/ })).toBeVisible();
});

test("keeps tracking new tabs while the background sleeps", async ({ context, openPopup }) => {
  const popup = await openPopup();
  const cdp = await context.newCDPSession(popup);

  await cdp.send("ServiceWorker.enable");
  await cdp.send("ServiceWorker.stopAllWorkers");
  await openSite(context, "asleep");

  await expect.poll(async () => recordOf(popup, "asleep")).toEqual(expect.objectContaining({ estimated: false }));
});

test("closes the extra copies of a page at once, and brings them back with undo", async ({ context, openPopup }) => {
  await openSite(context, "twice");
  await openSite(context, "twice");
  await openSite(context, "twice");

  const popup = await openPopup();
  const copies = async () => context.pages().filter(page => page.url().endsWith("/twice")).length;

  await popup.getByRole("button", { name: /^Duplicates/ }).click();
  await expect(popup.locator(rows)).toHaveCount(3);

  const close = popup.getByRole("button", { name: "Close 2 extra copies" });

  await close.click();
  await popup.getByRole("button", { name: "Click again to close" }).click();
  await expect.poll(copies).toBe(1);
  await expect(popup.getByRole("status")).toContainText("Closed 2 tabs");

  await popup.getByRole("status").getByRole("button", { name: "Undo" }).click();
  await expect.poll(copies).toBe(3);
});

test("searches and filters the recently closed tabs", async ({ context, openPopup }) => {
  const first = await openSite(context, "first-gone");
  const second = await openSite(context, "second-gone");
  const popup = await openPopup();

  await first.close();
  await second.close();
  await popup.getByRole("tab", { name: "Closed" }).click();

  const search = popup.getByRole("searchbox", { name: "Search recently closed tabs and windows" });

  await expect(search).toBeFocused();
  await expect(popup.getByRole("button", { name: /^Reopen/ })).toHaveCount(2);

  await search.fill("second");
  await expect(popup.getByRole("button", { name: /^Reopen/ })).toHaveCount(1);
  await expect(popup.getByRole("button", { name: /^Reopen/ })).toContainText("Page /second-gone");

  await search.fill("");
  await popup.getByRole("button", { name: /^Tabs/ }).click();
  await expect(popup.getByRole("button", { name: /^Reopen/ })).toHaveCount(2);
});

test("keeps a tab open from its menu, so it cannot be closed from TabTime", async ({ context, openPopup }) => {
  await openSite(context, "precious");

  const popup = await openPopup();
  const row = popup.locator(rows, { hasText: "Page /precious" });

  await row.hover();
  await row.getByRole("button", { name: "More actions for Page /precious" }).click();
  await popup.getByRole("menuitem", { name: "Keep open" }).click();

  await expect(row).toContainText("Kept");
  await expect.poll(async () => (await recordOf(popup, "precious"))?.kept).toBe(true);

  await row.hover();
  await expect(row.getByRole("button", { name: /^Close/ })).toHaveCount(0);
  await row.click({ button: "middle" });
  await expect(popup.getByRole("status")).toContainText("This tab is kept open");
  await expect(popup.getByRole("button", { name: /^Kept/ })).toBeVisible();
});

test("tells the current tab's age and visits in the toolbar button's tooltip", async ({ context, openPopup }) => {
  const popup = await openPopup();
  const page = await openSite(context, "tooltip");

  await page.bringToFront();

  const title = async () => popup.evaluate(async () => {
    const api = (globalThis as unknown as { chrome: any }).chrome;
    const [tab] = await api.tabs.query({ url: "http://localhost/tooltip" });

    return api.action.getTitle({ tabId: tab.id });
  });

  await expect.poll(title).toMatch(/^TabTime\nOpen for less than a minute\nOpened today at .+\n(Not visited yet|Visited once.*)\nless than a minute on localhost today$/);
});

test("sets a daily limit for a site and a reminder for a tab from the row menu", async ({ context, openPopup }) => {
  await openSite(context, "limited");

  const popup = await openPopup();
  const row = popup.locator(rows, { hasText: "Page /limited" });
  const menu = async () => {
    await row.hover();
    await row.getByRole("button", { name: "More actions for Page /limited" }).click();
  };

  await menu();
  await popup.getByRole("menuitem", { name: "Daily limit for localhost" }).click();
  await popup.getByRole("menuitem", { name: "30 minutes" }).click();
  await expect(popup.getByRole("status")).toContainText("localhost is limited to 30 minutes a day");
  await expect.poll(async () => (await stored(popup)).limits).toEqual({ localhost: 30 * 60 * 1000 });

  await menu();
  await popup.getByRole("menuitem", { name: "Remind me in" }).click();
  await popup.getByRole("menuitem", { name: "Custom…" }).click();
  await popup.getByRole("spinbutton", { name: "Minutes" }).fill("45");
  await popup.getByRole("button", { name: "Save" }).click();
  await expect(row).toContainText(/in 4[45]m/);

  await popup.getByRole("button", { name: "Settings" }).click();
  await expect(popup.getByRole("combobox", { name: "Daily limit for localhost" })).toContainText("30 minutes");
  await popup.getByRole("button", { name: "Remove the limit for localhost" }).click();
  await expect.poll(async () => (await stored(popup)).limits).toEqual({});
});

test("backs up the history from the settings page, and restores it", async ({ context, extensionId }) => {
  await openSite(context, "backed-up");

  const page = await context.newPage();

  await page.goto(`chrome-extension://${extensionId}/options.html`);

  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Back up" }).click()]);
  const backup = JSON.parse(await (await download.createReadStream()).toArray().then(chunks => Buffer.concat(chunks).toString("utf8")));

  expect(backup).toEqual(expect.objectContaining({ app: "tabtime", format: 1 }));

  backup.data.sites = [{ host: "restored.com", opened: 4, visits: 2, lastSeenAt: 1, favicon: null, days: { "2026-12-15": { opened: 4, visits: 2 } } }];

  await page.locator("input[type=file]").setInputFiles({ name: "backup.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(backup)) });
  await expect(page.getByText(/this backup's .* and 1 site\?/)).toBeVisible();
  await page.getByRole("button", { name: "Replace" }).click();
  await expect(page.getByRole("status")).toHaveText("Your history and settings were restored.");
  await expect.poll(async () => (await stored(page))["site:restored.com"]?.opened).toBe(4);

  await page.locator("input[type=file]").setInputFiles({ name: "other.json", mimeType: "application/json", buffer: Buffer.from("{}") });
  await expect(page.getByRole("status")).toHaveText("This file is not a TabTime backup.");
});

test("opens a tab's menu on right-click, and shows new tabs while the popup is open", async ({ context, openPopup }) => {
  await openSite(context, "right");

  const popup = await openPopup();
  const row = popup.locator(rows, { hasText: "Page /right" });

  const menu = popup.getByRole("menuitem", { name: "Keep open" });
  const other = popup.locator(rows, { hasText: "TabTime" }).first();

  // Every right-click keeps the browser's own menu away, which would close the popup.
  await popup.evaluate(() => {
    (globalThis as unknown as { allowed: number }).allowed = 0;
    window.addEventListener("contextmenu", (event) => {
      (globalThis as unknown as { allowed: number }).allowed += event.defaultPrevented ? 0 : 1;
    });
  });

  await row.click({ button: "right" });
  await expect(menu).toBeVisible();

  // Right-clicking again, on the same row or another, opens the menu again, on that row.
  // The menu sits on the end side, so the rows are clicked near their start.
  await row.click({ button: "right", force: true, position: { x: 40, y: 20 } });
  await expect(menu).toBeVisible();
  await other.click({ button: "right", force: true, position: { x: 40, y: 20 } });
  await expect(menu).toBeVisible();
  await expect(other).toHaveAttribute("data-active", "true");
  expect(await popup.evaluate(() => (globalThis as unknown as { allowed: number }).allowed)).toBe(0);

  await popup.keyboard.press("Escape");
  await expect(menu).toHaveCount(0);

  // A tab opened behind the popup shows up without reopening it.
  await openSite(context, "arrived");
  await popup.bringToFront();
  await expect(popup.locator(rows, { hasText: "Page /arrived" })).toBeVisible();
});
