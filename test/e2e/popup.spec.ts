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
  await expect(popup.getByRole("region", { name: "Activity in the last year" })).toBeVisible();
  await expect.poll(async () => (await stored(popup))["site:localhost"]?.visits ?? 0).toBeGreaterThan(0);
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
