import { test, expect } from "@playwright/test";
import { readdirSync } from "node:fs";
import { adminReviewData } from "./fixtures/admin-review-data.js";

for (const width of [390, 1440]) {
  test(`secondary dialogs and nested confirmations at ${width}px without database writes`, async ({ page }) => {
    const writes = [];
    await page.setViewportSize({ width, height: 844 });
    await page.route("**/*", route => {
      const request = route.request(), url = new URL(request.url());
      if (!["xhr", "fetch"].includes(request.resourceType())) return ["localhost", "127.0.0.1"].includes(url.hostname) ? route.continue() : route.abort();
      if (request.method() !== "GET") { writes.push(url.pathname); return route.fulfill({ status: 405, json: { message: "Writes disabled" } }); }
      return route.fulfill({ json: { data: adminReviewData(url.pathname, true) } });
    });
    await page.goto("/tests/fixtures/admin-theme.html?overlays");
    await expect(page.getByRole("heading", { name: "Dialog review" })).toBeVisible();
    for (const theme of ["dark", "light"]) {
      if (theme === "light") await page.getByRole("button", { name: "Switch to light theme" }).click();
      for (const type of ["verification", "content"]) {
        const trigger = page.getByRole("button", { name: `Open ${type} dialog` });
        await trigger.click();
        const dialog = page.getByRole("dialog");
        await expect(dialog).toBeVisible();
        await expect(dialog).toHaveAccessibleName(/.+/);
        await page.keyboard.press("Shift+Tab");
        expect(await dialog.evaluate(el => el.contains(document.activeElement))).toBe(true);
        await page.screenshot({ path: `test-results/admin-${type}-${width}-${theme}.png` });
        await page.keyboard.press("Escape");
        await expect(dialog).toHaveCount(0);
        await expect(trigger).toBeFocused();
      }
      await page.getByRole("button", { name: "Open nested dialog" }).click();
      await page.getByRole("button", { name: "Open nested confirmation" }).click();
      await expect(page.getByRole("dialog")).toHaveCount(2);
      await page.keyboard.press("Escape");
      await expect(page.getByRole("dialog")).toHaveCount(1);
      await expect(page.getByRole("button", { name: "Open nested confirmation" })).toBeFocused();
      await page.keyboard.press("Escape");
      await expect(page.getByRole("dialog")).toHaveCount(0);
    }
    await page.goto("/tests/fixtures/admin-theme.html?page=GiftManagementPage");
    await page.getByRole("button", { name: /add gift/i }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await expect(page.getByRole("dialog")).toHaveAccessibleName(/gift/i);
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await page.goto("/tests/fixtures/admin-theme.html?page=PayoutOperationsPage");
    await page.getByRole("button", { name: "Manage", exact: true }).click();
    await expect(page.getByRole("dialog")).toHaveAccessibleName(/payout/i);
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    expect(writes).toEqual([]);
  });
}

test("every admin page retains its themed shell when the API is unavailable", async ({ page }) => {
  test.setTimeout(180000);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route("**/*", route => {
    const request = route.request();
    if (request.resourceType() !== "xhr" && request.resourceType() !== "fetch") return route.continue();
    if (request.url().includes("/admin/access/me")) return route.fulfill({ json: { data: { permissions: [] } } });
    return route.fulfill({ status: 503, json: { message: "Review service unavailable" } });
  });
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  for (const file of readdirSync(new URL("../src/pages/admin/", import.meta.url)).filter(file => file.endsWith(".jsx"))) {
    await page.goto(`/tests/fixtures/admin-theme.html?page=${file.replace('.jsx', '')}`);
    await expect(page.locator(".center-refresh-overlay")).toHaveCount(0);
    expect(errors, file).toEqual([]);
    await expect(page.locator(".admin-main"), file).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), file).toBe(true);
    await page.getByRole("button", { name: "Switch to light theme" }).click();
    await expect(page.locator(".admin-shell")).toHaveAttribute("data-admin-theme", "light");
    await page.getByRole("button", { name: "Switch to dark theme" }).click();
  }
});

for (const width of [390, 768, 1440]) {
  test(`admin themes, confirmation focus and responsive navigation at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.route("**/admin/access/me", route => route.fulfill({ json: { data: { permissions: ["dashboard.view", "finance.view"] } } }));
    await page.goto("/tests/fixtures/admin-theme.html");
    const shell = page.locator(".admin-shell");
    await expect(page.getByRole("heading", { name: "Finance dashboard" })).toBeVisible();
    await expect(shell).toHaveAttribute("data-admin-theme", "dark");
    await page.getByRole("button", { name: "Switch to light theme" }).click();
    await expect(shell).toHaveAttribute("data-admin-theme", "light");
    await page.reload();
    await expect(shell).toHaveAttribute("data-admin-theme", "light");
    await expect(page.getByRole("heading", { name: "Finance dashboard" })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await expect(page.locator('.center-refresh-overlay')).toHaveCount(0);
    for (const theme of ["light", "dark"]) {
      if (theme === "dark") await page.getByRole("button", { name: "Switch to dark theme" }).click();
      await page.getByRole("button", { name: "Open review confirmation" }).click();
      const dialog = page.getByRole("dialog");
      await expect(dialog).toBeVisible();
      await expect(dialog.getByRole("textbox")).toBeFocused();
      const background = await dialog.locator("form").evaluate(el => getComputedStyle(el).backgroundColor);
      expect(background).toBe(theme === "dark" ? "rgb(16, 27, 46)" : "rgb(255, 255, 255)");
      await page.keyboard.press("Shift+Tab");
      await expect(dialog.getByRole("button", { name: "Close dialog" })).toBeFocused();
      await page.keyboard.press("Shift+Tab");
      await expect(dialog.getByRole("button", { name: "Continue" })).toBeFocused();
      await page.screenshot({ path: `test-results/admin-${width}-${theme}-dialog.png` });
      await page.keyboard.press("Escape");
      await expect(dialog).toHaveCount(0);
      await expect(page.getByRole("button", { name: "Open review confirmation" })).toBeFocused();
    }
    if (width < 1024) {
      await page.getByRole("button", { name: "Open admin navigation" }).click();
      await expect(page.getByRole("button", { name: "Open admin navigation" })).toHaveAttribute("aria-expanded", "true");
      await page.keyboard.press("Escape");
      await expect(page.getByRole("button", { name: "Open admin navigation" })).toHaveAttribute("aria-expanded", "false");
    }
    await page.screenshot({ path: `test-results/admin-${width}-workspace.png` });
  });
}
