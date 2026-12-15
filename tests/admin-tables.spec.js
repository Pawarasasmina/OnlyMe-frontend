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

for (const width of [393, 1440, 1920]) {
  test(`Users account status filter at ${width}px`, async ({ page }) => {
    const statuses = [];
    await page.route("**/admin/users?*", route => {
      const url = new URL(route.request().url());
      const status = url.searchParams.get("status");
      statuses.push(status);
      const data = adminReviewData(url.pathname, true);
      return route.fulfill({ json: { data: { ...data, users: data.users.filter(user => !status || user.status === status) } } });
    });
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/tests/fixtures/admin-theme.html?page=UserManagement");
    const rows = page.getByRole("table").first().locator("tbody tr");
    await expect(rows).toHaveCount(3);
    const filter = page.getByRole("combobox", { name: "Filter users by account status", exact: true });
    for (const [option, count] of [["Suspended", 1], ["Active", 2], ["All statuses", 3]]) {
      await filter.click();
      await page.getByRole("option", { name: option, exact: true }).click();
      await expect(rows).toHaveCount(count);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    }
    expect(statuses).toEqual(["suspended", "active"]);
  });
}

test("Pinned and scrolling table columns share row colors in both themes", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 900 });
  await page.goto("/tests/fixtures/admin-theme.html?page=UserManagement");
  const row = page.getByRole("table").first().locator("tbody tr").first();
  await expect(row).toBeVisible();
  for (const theme of ["dark", "light"]) {
    if (theme === "light") await page.getByRole("button", { name: "Switch to light theme" }).click();
    await page.mouse.move(0, 0);
    const colors = () => row.locator("td").evaluateAll(cells => cells.map(cell => getComputedStyle(cell).backgroundColor));
    await expect.poll(async () => new Set(await colors()).size).toBe(1);
    const normal = (await colors())[0];
    await row.locator("td").nth(3).hover();
    await expect.poll(async () => new Set(await colors()).size).toBe(1);
    await expect.poll(async () => (await colors())[0]).not.toBe(normal);
  }
});
