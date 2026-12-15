import { test, expect } from "@playwright/test";
for (const width of [320, 393, 1440]) for (const scenario of ["customer", "business", "pending", "approved", "empty", "error", "offer"]) {
  test(`${scenario} business settings at ${width}px`, async ({ page }) => {
    const mutations = [];
    await page.route("**/*", route => {
      const request = route.request(), url = new URL(request.url());
      if (["xhr", "fetch"].includes(request.resourceType())) {
        if (request.method() !== "GET") { mutations.push(url.pathname); return route.fulfill({ status:405, json:{} }); }
        if (scenario === "error") return route.fulfill({ status:503, json:{} });
        let data = {};
        if (url.pathname.endsWith("/bookings")) data = { items: scenario === "empty" ? [] : [{ _id:"sample", business:{_id:"business",username:"sample.business"}, customer:{_id:"customer",username:"maya.senanayake"}, service:"Service session, total price includes all fees. A longer service description for mobile layout.", scheduledAt:"2026-12-20T15:00:00Z", price:150, currency:"LKR", status:"DISPUTED", dispute:{openedAt:"2026-12-15",resolvedAt:"2026-12-15",resolution:"Customer and business agree to reschedule. No payment or refund was processed."} }, { _id:"request",business:{_id:"business",username:"sample.business"},customer:{_id:"customer",username:"maya"},service:"Upcoming consultation",scheduledAt:"2026-12-20T15:00:00Z",price:1000,currency:"AED",status:"REQUESTED" }] };
        if (url.pathname.endsWith("/verification")) data = { verification: scenario === "pending" ? {status:"PENDING"} : scenario === "approved" ? {status:"APPROVED",eligible:true,expiresAt:"2030-12-31"} : null };
        if (url.pathname.endsWith("/posts/sample")) data = {post:{text:"A consultation with a local business",price:150,currency:"LKR",businessOffer:true}};
        return route.fulfill({json:{data}});
      }
      return ["localhost","127.0.0.1"].includes(url.hostname) ? route.continue() : route.abort();
    });
    await page.setViewportSize({width,height:900});
    await page.goto(`/tests/fixtures/business-settings.html?${["business","pending","approved"].includes(scenario) ? "business" : scenario}`);
    await expect(page.getByRole("heading",{name:"Business & bookings"})).toBeVisible();
    if (scenario === "error") await expect(page.getByText("Unable to load bookings.")).toBeVisible();
    else if (scenario === "empty") await expect(page.getByRole("heading",{name:"No bookings yet"})).toBeVisible();
    else {
      await expect(page.getByRole("heading",{name:"Support resolution"})).toBeVisible();
      if (scenario === "business") { await expect(page.getByLabel("Legal business name")).toBeVisible(); await expect(page.getByText("Not submitted", {exact:true})).toBeVisible(); }
      if (scenario === "offer") await expect(page.getByRole("heading", {name:"Request a booking"})).toBeVisible();
      if (scenario === "pending") await expect(page.getByText(/awaiting admin review/)).toBeVisible();
      if (scenario === "approved") await expect(page.getByText(/Business verified until/)).toBeVisible();
      await page.getByRole("button",{name:"Report booking dispute"}).click();
      await expect(page.getByLabel("What happened?")).toBeVisible();
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    expect(mutations).toEqual([]);
    await page.screenshot({path:`test-results/business-${scenario}-${width}.png`,fullPage:true});
  });
}
