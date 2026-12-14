const { test, expect } = require("@playwright/test");

test("members can reach club actions and see the real channel logos", async ({ page }) => {
  await page.goto("/membership/");
  const hub = page.locator("#member-actions");
  await expect(hub.getByRole("link", { name: /RSVP in TeamApp/ })).toHaveAttribute("href", /yrd\.teamapp\.com/);
  await expect(hub.getByRole("link", { name: /Join or renew/ })).toHaveAttribute("data-registration-kind", "membership");
  await expect(hub.getByRole("link", { name: /Add to your calendar/ })).toHaveAttribute("href", /events_subscriptions\/help/);
  await expect(hub.getByRole("link", { name: /Join the Facebook group/ })).toHaveAttribute("href", /facebook\.com/);
  await expect(hub.getByRole("link", { name: /Email the member team/ })).toHaveAttribute("href", "mailto:newmembers@yarrariverdragons.com.au");
  await expect(page.locator(".member-journey__step")).toHaveCount(4);
  expect(await page.locator("main").innerText()).not.toMatch(/\$\s*\d/);
  await expect(page.locator("[data-mobile-join-cta]")).toHaveCount(0);
  for (const name of ["teamapp-logo.png", "dbv-logo.png"]) {
    const logo = page.locator(`main img[src$='${name}']`).first();
    await expect(logo).toBeVisible();
    await expect.poll(() => logo.evaluate((img) => img.complete && img.naturalWidth > 0)).toBe(true);
  }
});

test("regatta cards show upcoming dates and individual DBV links", async ({ page }) => {
  await page.goto("/membership/#regattas");
  const regattas = page.locator("#regattas");
  await expect(regattas.locator(".member-attendance")).toContainText(/may not attend|not attend every|not confirmed/i);
  const cards = regattas.locator(".regatta-card");
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Australia/Melbourne", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  for (const card of await cards.all()) {
    const url = new URL(await card.getAttribute("href"));
    expect(url.hostname).toBe("www.dragonboatvictoria.com.au");
    expect(url.pathname).toMatch(/^\/events\/.+/);
    const end = await card.getAttribute("data-event-end");
    expect(Date.parse(end)).toBeGreaterThanOrEqual(Date.parse(today));
    await expect(card.locator(".regatta-card__emoji")).not.toBeEmpty();
    await expect(card.locator("h3")).not.toBeEmpty();
  }
  if (!(await cards.count())) await expect(regattas).toContainText("No upcoming regattas are listed here right now");
});
