import { test, expect } from "@playwright/test";
import { readdirSync } from "node:fs";
import { adminReviewData } from "./fixtures/admin-review-data.js";
import { auditAdminText } from "./fixtures/admin-visual-audit.js";

for (const file of readdirSync(new URL("../src/pages/admin/", import.meta.url)).filter(file => file.endsWith(".jsx"))) {
  test(`${file}: successful content in both themes and responsive layouts`, async ({ page }) => {
    const errors = [], mutations = [];
    page.on("pageerror", error => errors.push(error.message));
    // All API requests are intercepted, including accidental writes. No request
    // from a fixture can reach the application backend.
    await page.route("**/*", route => {
      const request = route.request(), url = new URL(request.url());
      if (!["xhr", "fetch"].includes(request.resourceType())) {
        if (!["localhost", "127.0.0.1"].includes(url.hostname)) return route.abort();
        return route.continue();
      }
      if (request.method() !== "GET") { mutations.push(request.method() + " " + url.pathname); return route.fulfill({ status: 405, json: { message: "Writes disabled in UI review" } }); }
      return route.fulfill({ json: { success: true, data: adminReviewData(url.pathname, true) } });
    });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`/tests/fixtures/admin-theme.html?page=${file.replace('.jsx', '')}`);
    await expect(page.locator(".admin-main")).toBeVisible();
    await expect(page.locator(".center-refresh-overlay")).toHaveCount(0);
    expect(errors).toEqual([]);
    for (const width of [320, 390, 768, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      for (const theme of ["dark", "light"]) {
        const current = await page.locator(".admin-shell").getAttribute("data-admin-theme");
        if (current !== theme) await page.getByRole("button", { name: `Switch to ${theme} theme` }).click();
        await expect(page.locator(".admin-shell")).toHaveAttribute("data-admin-theme", theme);
        await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${file} ${width}px ${theme}: horizontal overflow`).toBe(true);
        if (width === 1440) {
          const audit = await page.evaluate(auditAdminText);
          expect(audit.unnamed, `${file} ${theme}: unlabelled controls`).toEqual([]);
          expect(audit.brokenButtons, `${file} ${theme}: broken button labels`).toEqual([]);
          expect(audit.issues, `${file} ${theme}: text contrast`).toEqual([]);
        }
      }
    }
    expect(errors).toEqual([]);
    expect(mutations).toEqual([]);
    await page.screenshot({ path: `test-results/admin-review-${file.replace('.jsx', '')}.png`, fullPage: true });
  });
}
