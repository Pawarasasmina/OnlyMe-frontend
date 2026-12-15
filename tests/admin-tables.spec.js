import { test, expect } from "@playwright/test";
import { adminReviewData } from "./fixtures/admin-review-data.js";

test.beforeEach(async ({ page }) => {
  await page.route("**/*", route => {
    const request = route.request(), url = new URL(request.url());
    if (["xhr", "fetch"].includes(request.resourceType())) return route.fulfill({ status: request.method() === "GET" ? 200 : 405, json: { data: adminReviewData(url.pathname, true) } });
    return ["localhost", "127.0.0.1"].includes(url.hostname) ? route.continue() : route.abort();
  });
});

const pages = ["UserManagement", "CreatorVerificationQueue", "IdentityVerificationManagement", "PayoutOperationsPage", "MoneyOverviewPage"];
for (const name of pages) for (const width of [320, 390, 768, 1440, 1920]) {
  test(`${name}: readable table/records at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.goto(`/tests/fixtures/admin-theme.html?page=${name}`);
    await expect(page.locator(".center-refresh-overlay")).toHaveCount(0);
    const table = page.getByRole("table").first();
    await expect(table).toBeVisible();
    for (const theme of ["dark", "light"]) {
      if (theme === "light") await page.getByRole("button", { name: "Switch to light theme" }).click();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      if (width >= 768) {
        for (const header of await table.locator("th").all()) {
          expect(await header.evaluate(el => getComputedStyle(el).whiteSpace)).toBe("nowrap");
          expect((await header.boundingBox()).height).toBeLessThan(70);
        }
        expect(await table.locator("tbody tr").first().evaluate(el => getComputedStyle(el).display)).toBe("table-row");
      } else {
        await expect(table.locator("thead")).toBeHidden();
        const row = table.locator("tbody tr").first();
        expect(await row.evaluate(el => getComputedStyle(el).display)).toBe("grid");
        expect((await row.boundingBox()).height).toBeLessThan(500);
        await expect(row.locator(".admin-table-mobile-label").first()).toBeVisible();
        const details = row.locator("details");
        if (await details.count()) {
          await details.locator("summary").click();
          await expect(details.locator("dl")).toBeVisible();
          expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
          await details.locator("summary").click();
        }
      }
      await page.evaluate(() => { document.activeElement?.blur?.(); window.scrollTo(0, 0); });
      await page.screenshot({ path: `test-results/admin-table-${name}-${width}-${theme}.png`, fullPage: true, animations: "disabled" });
    }
    expect(errors).toEqual([]);
  });
}

test("mobile Users preserves row selection and the existing bulk controls", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 900 });
  await page.goto("/tests/fixtures/admin-theme.html?page=UserManagement");
  await expect(page.locator(".center-refresh-overlay")).toHaveCount(0);
  const row = page.getByRole("table", { name: "Users" }).locator("tbody tr").first();
  await row.getByRole("checkbox").check();
  await expect(row.getByRole("checkbox")).toBeChecked();
  await expect(page.getByRole("button", { name: "Set REAL", exact: true })).toBeVisible();
  await row.getByRole("checkbox").uncheck();
  await page.getByRole("checkbox", { name: /select all visible users/i }).check();
  for (const checkbox of await page.locator("tbody").getByRole("checkbox").all()) await expect(checkbox).toBeChecked();
  await row.locator("summary").click();
  await expect(row.locator("dt").filter({ hasText: "Birth date / age" })).toBeVisible();
});
