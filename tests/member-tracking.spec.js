const { test, expect } = require("@playwright/test");

test("trial, paid membership, calendar help and Facebook clicks are distinct", async ({ page }) => {
  await page.route("**/cloud.umami.is/**", (route) => route.abort());
  await page.addInitScript(() => {
    window.recordedEvents = [];
    window.umami = { track(name, data) { window.recordedEvents.push({ name, data }); } };
    document.addEventListener("click", (event) => { if (event.target.closest("a")) event.preventDefault(); }, true);
  });
  await page.goto("/membership/");
  await page.locator("#member-actions [data-registration-kind=membership]").click();
  await page.getByRole("link", { name: /Add to your calendar/ }).click();
  await page.locator(".member-quick-links").getByRole("link", { name: /Join the Facebook group/ }).click();
  const events = await page.evaluate(() => window.recordedEvents);
  expect(events.map((event) => event.name)).toEqual(expect.arrayContaining(["membership_registration_clicked", "calendar_subscription_help_clicked", "facebook_group_clicked"]));
  expect(events.map((event) => event.name)).not.toContain("dragon_pass_clicked");
  expect(events.map((event) => event.name)).not.toContain("calendar_subscribed");
  await page.goto("/join/");
  await page.locator(".hero [data-registration-kind=trial]").click();
  expect(await page.evaluate(() => window.recordedEvents.map((event) => event.name))).toContain("dragon_pass_clicked");
});

test("member chatbot links follow the shared member guide", async ({ page }) => {
  await page.goto("/membership/");
  await page.getByRole("button", { name: /Ask YRD/i }).click();
  await page.getByRole("button", { name: "My pass is expiring", exact: true }).click();
  const answer = page.locator(".chat-message--bot").last();
  await expect(answer).toContainText("paid membership");
  await expect(answer.locator("a")).toHaveAttribute("data-registration-kind", "membership");
  await page.getByRole("button", { name: "I've just joined", exact: true }).click();
  await expect(page.locator(".chat-message--bot").last()).toContainText("Paddlers group");
});
