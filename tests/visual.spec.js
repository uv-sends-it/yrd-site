const { test, expect } = require("@playwright/test");

const views = [
  { name: "home-desktop", route: "/", viewport: { width: 1280, height: 900 } },
  { name: "join-desktop", route: "/join/", viewport: { width: 1280, height: 900 } },
  { name: "home-mobile", route: "/", viewport: { width: 390, height: 844 } },
  { name: "join-mobile", route: "/join/", viewport: { width: 390, height: 844 } },
  { name: "membership-desktop", route: "/membership/", viewport: { width: 1280, height: 900 } },
  { name: "membership-mobile", route: "/membership/", viewport: { width: 390, height: 844 } },
  { name: "gallery-desktop", route: "/gallery/", viewport: { width: 1280, height: 900 } },
  { name: "gallery-mobile", route: "/gallery/", viewport: { width: 390, height: 844 } },
  { name: "about-desktop", route: "/about/", viewport: { width: 1280, height: 900 } },
  { name: "about-mobile", route: "/about/", viewport: { width: 390, height: 844 } },
  { name: "contact-desktop", route: "/contact-us/", viewport: { width: 1280, height: 900 } },
  { name: "contact-mobile", route: "/contact-us/", viewport: { width: 390, height: 844 } },
];

for (const view of views) {
  test(`${view.name} visual baseline`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize(view.viewport);
    await page.goto(view.route);
    await page.evaluate(() => document.fonts.ready.then(() => true));

    await expect(page).toHaveScreenshot(`${view.name}.png`, {
      fullPage: true,
      animations: "disabled",
      mask: [page.locator(".regatta-checked time")],
      maxDiffPixelRatio: 0.015,
    });
  });
}
