import { test } from "@e2e-dev/web";
import { expect } from "e2e";

test("recherche partielle 'overg' retourne Overgeared", async ({
  app,
  browser,
}) => {
  await app.open("/");
  const searchInput = browser.locator('input[type="search"]').first();
  await expect(searchInput).toBeVisible();
  await searchInput.fill("overg");
  await expect(browser.locator("text=Overgeared").first()).toBeVisible({
    timeout: 10_000,
  });
});

test("ouverture modale fiche média et fermeture par Escape", async ({
  app,
  browser,
}) => {
  await app.open("/");
  const firstCard = browser.locator("article").first();
  await expect(firstCard).toBeVisible();
  await firstCard.click();

  const dialog = browser.locator('[role="dialog"]');
  await expect(dialog).toBeVisible();
  await browser.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
});

test("navigation catalogue /animes et page /contact", async ({
  app,
  browser,
}) => {
  await app.open("/animes");
  await expect(browser.locator("h1")).toBeVisible();

  await app.open("/contact");
  await expect(browser.locator("h1")).toContainText(/contact/i);
  await expect(browser.locator("#contact-name")).toBeVisible();
  await expect(browser.locator("#contact-email")).toBeVisible();
  await expect(browser.locator("#contact-message")).toBeVisible();
});
