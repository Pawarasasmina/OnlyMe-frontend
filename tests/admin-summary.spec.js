import { test, expect } from "@playwright/test";
import { adminReviewData } from "./fixtures/admin-review-data.js";

test.beforeEach(async ({ page }) => {
  await page.route("**/*", route => {
    const request = route.request(), url = new URL(request.url());
    if (["xhr", "fetch"].includes(request.resourceType())) return route.fulfill({ status: request.method() === "GET" ? 200 : 405, json: { data: adminReviewData(url.pathname, true) } });
    return ["localhost", "127.0.0.1"].includes(url.hostname) ? route.continue() : route.abort();
  });
});

for (const width of [320, 393, 640, 768, 1280, 1440]) {
  test(`Safety Center reaches the queue without an oversized header at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 852 });
    await page.goto("/tests/fixtures/admin-theme.html?page=SafetyCenterPage");
    await expect(page.locator(".center-refresh-overlay")).toHaveCount(0);
    await expect(page.locator(".admin-safety-queue-list > button")).toHaveCount(2);
    for (const theme of ["dark", "light"]) {
      if (theme === "light") await page.getByRole("button", { name: "Switch to light theme" }).click();
      const header = page.locator(".admin-safety-header");
      await expect(header.getByText("28", { exact: true })).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      if (width < 640) {
        const cards = page.locator(".admin-safety-metric");
        const first = await cards.nth(0).boundingBox(), second = await cards.nth(1).boundingBox(), third = await cards.nth(2).boundingBox();
        expect(Math.abs(first.y - second.y)).toBeLessThan(2);
        expect(third.y).toBeGreaterThan(first.y);
        expect(first.height).toBeLessThan(90);
        expect((await header.boundingBox()).height).toBeLessThan(width === 320 ? 390 : 350);
        const firstReport = await page.locator(".admin-safety-queue-list > button").first().boundingBox();
        expect(firstReport.y).toBeLessThan(780);
        await expect(page.getByRole("button", { name: "Refresh", exact: true })).toBeVisible();
      }
      await page.screenshot({ path: `test-results/admin-safety-${width}-${theme}.png`, animations: "disabled" });
    }
  });
}

for (const name of ["AdminDashboard", "AdminReportListPage", "CreatorVerificationQueue", "MoneyOverviewPage", "PayoutOperationsPage", "SupportRequestsPage", "UsernameProtectionPage", "MonitoringPage"]) {
  test(`${name} uses compact summary columns on a phone`, async ({ page }) => {
    await page.setViewportSize({ width: 393, height: 852 });
    await page.goto(`/tests/fixtures/admin-theme.html?page=${name}`);
    await expect(page.locator(".center-refresh-overlay")).toHaveCount(0);
    const summary = page.locator(".admin-metric-grid").first();
    await expect(summary).toBeVisible();
    const columns = await summary.evaluate(el => getComputedStyle(el).gridTemplateColumns.split(" "));
    expect(columns).toHaveLength(2);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
}

for (const width of [393, 1440]) {
  test(`Report date order keeps urgent reports first at ${width}px`, async ({ page }) => {
    const requests = [];
    await page.route("**/admin/reports?*", route => {
      const url = new URL(route.request().url());
      requests.push(url.searchParams.get("sort"));
      const data = adminReviewData(url.pathname, true);
      const base = data.items[0];
      const urgent = [
        { ...base, id: "old", reason: "OLDER_URGENT", createdAt: "2026-01-01T00:00:00Z" },
        { ...base, id: "new", reason: "NEWER_URGENT", createdAt: "2026-12-01T00:00:00Z" },
      ];
      if (url.searchParams.get("sort") === "newest") urgent.reverse();
      return route.fulfill({ json: { data: { ...data, items: [...urgent, { ...data.items[1], reason: "STANDARD_CASE", createdAt: "2026-12-14T00:00:00Z" }] } } });
    });
    await page.setViewportSize({ width, height: 852 });
    await page.goto("/tests/fixtures/admin-theme.html?page=SafetyCenterPage");
    const rows = page.locator(".admin-safety-queue-list > button h3");
    await expect(rows).toHaveText(["Older Urgent", "Newer Urgent", "Standard Case"]);
    const order = page.getByRole("combobox", { name: "Report date order", exact: true });
    await order.click();
    await page.getByRole("option", { name: "Newest first", exact: true }).click();
    await expect(rows).toHaveText(["Newer Urgent", "Older Urgent", "Standard Case"]);
    await order.click();
    await page.getByRole("option", { name: "Oldest first", exact: true }).click();
    await expect(rows).toHaveText(["Older Urgent", "Newer Urgent", "Standard Case"]);
    expect(requests).toEqual(["oldest", "newest", "oldest"]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
}
