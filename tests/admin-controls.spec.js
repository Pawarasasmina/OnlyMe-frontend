import { test, expect } from "@playwright/test";
import { adminReviewData } from "./fixtures/admin-review-data.js";

test.beforeEach(async ({ page }) => {
  await page.route("**/*", route => {
    const request = route.request(), url = new URL(request.url());
    if (["xhr", "fetch"].includes(request.resourceType())) return route.fulfill({ status: request.method() === "GET" ? 200 : 405, json: { data: adminReviewData(url.pathname, true) } });
    return ["localhost", "127.0.0.1"].includes(url.hostname) ? route.continue() : route.abort();
  });
});

for (const width of [320, 390, 1440]) for (const theme of ["dark", "light"]) {
  test(`business dropdown is a themed ${width < 640 ? "sheet" : "popover"} at ${width}px in ${theme}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/tests/fixtures/admin-theme.html?page=BusinessVerificationPage");
    await expect(page.locator(".center-refresh-overlay")).toHaveCount(0);
    if (theme === "light") await page.getByRole("button", { name: "Switch to light theme" }).click();
    const combo = page.getByRole("combobox", { name: "Business verification status" });
    await combo.click();
    await expect(page.getByRole("listbox")).toBeVisible();
    await expect(page.getByRole("option", { name: "Pending", exact: true })).toHaveAttribute("aria-selected", "true");
    await expect(page.getByRole("option", { name: "Changes requested", exact: true })).toBeVisible();
    const menu = page.locator(".admin-select-popover"), bounds = await menu.boundingBox();
    expect(bounds.x).toBeGreaterThanOrEqual(0);
    expect(bounds.x + bounds.width).toBeLessThanOrEqual(width);
    if (width < 640) { await expect(page.getByRole("button", { name: "Done", exact: true })).toBeVisible(); expect(bounds.y + bounds.height).toBeGreaterThan(860); }
    await page.screenshot({ path: `test-results/admin-business-select-${width}-${theme}.png`, animations: "disabled" });
    const changed = page.waitForRequest(request => request.method() === "GET" && request.url().includes("status=CHANGES_REQUESTED"));
    await page.getByRole("option", { name: "Changes requested", exact: true }).click();
    await changed;
    await expect(combo).toHaveText("Changes requested");
    await expect(combo).toBeFocused();
    await combo.press("ArrowDown");
    await combo.press("Home");
    await combo.press("ArrowDown");
    await combo.press("Enter");
    await expect(combo).toHaveText("Approved");
    await combo.click();
    await page.keyboard.press("Escape");
    await expect(combo).toHaveAttribute("aria-expanded", "false");
    await expect(combo).toBeFocused();
    await page.getByRole("textbox", { name: "Business review reason" }).focus();
    const border = await page.getByRole("textbox", { name: "Business review reason" }).evaluate(el => getComputedStyle(el).borderColor);
    expect(border).toBe(theme === "dark" ? "rgb(138, 184, 255)" : "rgb(36, 92, 167)");
  });
}

test("custom selects preserve form values, required validation, disabled options and nested Escape", async ({ page }) => {
  await page.goto("/tests/fixtures/admin-theme.html?controls");
  await page.getByRole("combobox", { name: "Controlled status" }).click();
  await page.getByRole("option", { name: "Changes requested" }).click();
  await expect(page.getByRole("status", { name: "Selected raw value" })).toHaveText("CHANGES_REQUESTED");
  await page.getByRole("button", { name: "Check form value" }).click();
  await expect(page.getByRole("combobox", { name: "Required choice" })).toBeFocused();
  await expect(page.getByRole("option", { name: "Disabled option" })).toHaveAttribute("aria-disabled", "true");
  await page.getByRole("option", { name: "Second option" }).click();
  await page.getByRole("button", { name: "Check form value" }).click();
  await expect(page.getByRole("status", { name: "Submitted raw value" })).toHaveText("TWO");
  await page.getByRole("button", { name: "Open control dialog" }).click();
  await page.getByRole("combobox", { name: "Dialog status" }).click();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("listbox")).toHaveCount(0);
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

for (const width of [393, 1440]) for (const theme of ["dark", "light"]) {
  test(`Limited Reach search matches ordinary inputs at ${width}px in ${theme}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/tests/fixtures/admin-theme.html?page=LimitedReachPage");
    await expect(page.locator(".center-refresh-overlay")).toHaveCount(0);
    if (theme === "light") await page.getByRole("button", { name: "Switch to light theme" }).click();
    const group = page.locator(".admin-input-group");
    const search = group.locator("input");
    const ordinary = page.getByRole("textbox", { name: "Paste the Seen/World link or ID" });
    const background = await ordinary.evaluate(el => getComputedStyle(el).backgroundColor);
    await expect.poll(() => group.evaluate(el => getComputedStyle(el).backgroundColor)).toBe(background);
    expect(await search.evaluate(el => getComputedStyle(el).backgroundColor)).toBe("rgba(0, 0, 0, 0)");
    await search.focus();
    expect(await search.evaluate(el => getComputedStyle(el).boxShadow)).toBe("none");
    expect(await group.evaluate(el => getComputedStyle(el).borderColor)).toBe(theme === "dark" ? "rgb(138, 184, 255)" : "rgb(36, 92, 167)");
    await expect(page.locator(".admin-target-option")).toHaveCount(3);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    const bounds = await group.boundingBox(), inputBounds = await search.boundingBox();
    expect(inputBounds.x).toBeGreaterThan(bounds.x);
    expect(inputBounds.x + inputBounds.width).toBeLessThanOrEqual(bounds.x + bounds.width);
    await page.screenshot({ path: `test-results/admin-limited-reach-input-${width}-${theme}.png`, animations: "disabled" });
  });
}

for (const width of [393, 1440]) for (const finance of [false, true]) {
  test(`${finance ? "Finance" : "Main"} dashboard banner follows both themes at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(finance ? "/tests/fixtures/admin-theme.html" : "/tests/fixtures/admin-theme.html?page=AdminDashboard");
    await expect(page.locator(".center-refresh-overlay")).toHaveCount(0);
    const hero = page.locator(".admin-dashboard-hero");
    await expect(hero).toBeVisible();
    for (const theme of ["dark", "light"]) {
      if (theme === "light") await page.getByRole("button", { name: "Switch to light theme" }).click();
      await expect(page.locator(".admin-shell")).toHaveAttribute("data-admin-theme", theme);
      const background = await hero.evaluate(el => ({ color: getComputedStyle(el).backgroundColor, image: getComputedStyle(el).backgroundImage }));
      expect(background.color).toBe(theme === "dark" ? "rgb(16, 27, 46)" : "rgb(255, 255, 255)");
      expect(background.image).toContain(theme === "dark" ? "rgb(16, 27, 46)" : "rgb(255, 255, 255)");
      if (theme === "dark") expect(background.image).not.toContain("rgb(255, 255, 255)");
      expect(await hero.locator("h1").evaluate(el => getComputedStyle(el).color)).toBe(theme === "dark" ? "rgb(237, 244, 255)" : "rgb(16, 35, 63)");
      // Exercise the legacy gradient utility too, so palette regeneration cannot
      // reintroduce an opaque white intermediate stop in dark mode.
      const legacy = await page.evaluate(() => {
        const panel = document.createElement("div");
        panel.className = "bg-gradient-to-br from-white via-white to-orange-50";
        document.querySelector(".admin-shell").append(panel);
        const value = getComputedStyle(panel).backgroundImage;
        panel.remove(); return value;
      });
      if (theme === "dark") expect(legacy).not.toContain("rgb(255, 255, 255)");
      await page.screenshot({ path: `test-results/admin-dashboard-banner-${finance ? "finance" : "main"}-${width}-${theme}.png`, animations: "disabled" });
    }
  });
}
