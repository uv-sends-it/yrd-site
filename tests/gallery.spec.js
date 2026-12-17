const { test, expect } = require("@playwright/test");

test("club photos open here, support keyboard browsing and return focus", async ({ page }) => {
  const socialRequests = [];
  page.on("request", (request) => {
    if (/instagram\.com|facebook\.com|connect\.facebook\.net/.test(request.url())) socialRequests.push(request.url());
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/gallery/");
  const first = page.locator("[data-gallery-open]").first();
  const dialog = page.getByRole("dialog", { name: "Club gallery" });
  await expect(first).toHaveAttribute("aria-haspopup", "dialog");
  await first.click();
  await expect(dialog).toBeVisible();
  await expect(dialog.locator("[data-gallery-count]")).toHaveText("1 of 5");
  await expect(dialog.getByRole("img")).toHaveAttribute("src", /photo-about\.jpg$/);
  await page.keyboard.press("ArrowRight");
  await expect(dialog.locator("[data-gallery-count]")).toHaveText("2 of 5");
  await expect(dialog.getByRole("img")).toHaveAttribute("src", /photo-hero-2\.jpg$/);
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowLeft");
  await expect(dialog.locator("[data-gallery-count]")).toHaveText("5 of 5");
  await expect(dialog.getByRole("img")).toHaveAttribute("src", /life-on-the-yarra\.webp$/);
  await page.keyboard.press("ArrowLeft");
  await expect(dialog.getByRole("img")).toHaveAttribute("src", /crew-from-above\.webp$/);
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(first).toBeFocused();
  await expect(page).toHaveURL(/\/gallery\/$/);
  expect(socialRequests).toEqual([]);
});

test("a social preview connects only after the visitor chooses to load it", async ({ page }) => {
  const scriptRequests = [];
  await page.route("https://www.instagram.com/embed.js", async (route) => {
    scriptRequests.push(route.request().url());
    await route.fulfill({ contentType: "text/javascript", body: "window.instgrm = { Embeds: { process: function () {} } };" });
  });
  await page.goto("/gallery/");
  const load = page.getByRole("button", { name: "Load Instagram preview" });
  await expect(load).toBeVisible();
  expect(scriptRequests).toHaveLength(0);
  await load.click();
  await expect(load).toBeHidden();
  expect(scriptRequests).toHaveLength(1);
  await expect(page.locator("[data-instgrm-permalink]")).toHaveAttribute("data-instgrm-permalink", "https://www.instagram.com/reel/CrNx2a7ubNH/");
  await expect(page.getByText("Crew archive · 19 Apr 2023")).toBeVisible();
});

test("blocked social previews preserve a usable direct link and retry", async ({ page }) => {
  await page.route("https://www.instagram.com/embed.js", (route) => route.abort());
  await page.goto("/gallery/");
  const load = page.getByRole("button", { name: "Load Instagram preview" });
  await load.click();
  await expect(page.locator("[data-social-status]")).toContainText("The preview could not load");
  await expect(load).toBeEnabled();
  await expect(page.getByRole("link", { name: "Open this reel on Instagram" })).toHaveAttribute("href", "https://www.instagram.com/reel/CrNx2a7ubNH/");
  await page.locator("[data-gallery-open]").first().click();
  await expect(page.getByRole("dialog", { name: "Club gallery" })).toBeVisible();
});

test("photo originals remain reachable without JavaScript", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto("http://127.0.0.1:8080/gallery/");
  const first = page.locator("[data-gallery-open]").first();
  await expect(first).toHaveAttribute("href", "/assets/photo-about.jpg");
  await expect(page.getByText("Select a photo to open the original image.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Load Instagram preview" })).toBeHidden();
  await context.close();
});
