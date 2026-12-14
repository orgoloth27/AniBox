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

test("boucle complète de mutation : ajout, note, critique, Ma Liste, Journal, persistance F5 et suppression", async ({
  app,
  browser,
}) => {
  await app.open("/");
  const firstTitleEl = browser.locator("article h2").first();
  await expect(firstTitleEl).toBeVisible();

  const firstTitle = (await firstTitleEl.textContent())?.trim() || "";
  expect(firstTitle.length).toBeGreaterThan(0);

  // 1. Ouvrir la modale, sélectionner En cours, noter 4.5, écrire une critique et enregistrer
  await browser.locator("article").first().click();
  const dialog = browser.locator('[role="dialog"]');
  await expect(dialog).toBeVisible();

  await browser
    .locator('[role="dialog"] button:has-text("En cours")')
    .first()
    .click();
  await browser
    .locator('[role="dialog"] button[aria-label="Noter 4.5 sur 5"]')
    .click();
  await browser
    .locator('[role="dialog"] #anibox-review')
    .fill("Test E2E persistance locale AniBox.");
  await browser.locator('[role="dialog"] button[type="submit"]').click();
  await expect(dialog).toBeHidden();

  // 2. Vérifier présence dans Ma Liste et Journal
  await browser.locator('nav button:has-text("Ma Liste")').click();
  await expect(browser.locator("main")).toContainText(firstTitle);

  await browser.locator('nav button:has-text("Journal")').click();
  await expect(browser.locator("main")).toContainText(firstTitle);
  await expect(browser.locator("main")).toContainText(
    "Test E2E persistance locale AniBox."
  );

  // 3. Recharger la page (F5) et vérifier que l'entrée persiste dans localStorage
  await app.open("/");
  await browser.locator('nav button:has-text("Ma Liste")').click();
  await expect(browser.locator("main")).toContainText(firstTitle);

  // 4. Rouvrir et retirer de la liste
  await browser.locator("main h3").first().click();
  await expect(dialog).toBeVisible();
  await browser
    .locator('[role="dialog"] button:has-text("Retirer de ma liste")')
    .click();
  await expect(dialog).toBeHidden();
  await expect(browser.locator("main")).not.toContainText(firstTitle);
});

test("filtres combinés Explorer (Mangas + genre Action) et réinitialisation", async ({
  app,
  browser,
}) => {
  await app.open("/");
  await browser.locator('main button:has-text("Mangas")').first().click();
  await browser
    .locator('select[aria-label="Filtrer par genre"]')
    .selectOption("Action");

  // Attendre que des cartes restent affichées sans erreur
  await expect(browser.locator("article").first()).toBeVisible({
    timeout: 10_000,
  });

  // Réinitialiser les filtres
  const resetBtn = browser.locator('main button:has-text("Réinitialiser")');
  await expect(resetBtn).toBeVisible();
  await resetBtn.click();
  await expect(
    browser.locator('select[aria-label="Filtrer par genre"]')
  ).toHaveValue("ALL");
});

test("parcours social /membres -> profil public /u/[username] et onglet Pour toi", async ({
  app,
  browser,
}) => {
  // Onglet Pour toi (état vide propre sans compte/entrées)
  await app.open("/");
  await browser.locator('nav button:has-text("Pour toi")').click();
  await expect(browser.locator("h1:visible")).toContainText(/Recommandations/i);

  // Annuaire /membres -> ouvrir le premier profil public
  await app.open("/membres");
  await expect(browser.locator("h1:visible")).toContainText(/Membres/i);
  const firstProfileLink = browser.locator('main a[href^="/u/"]').first();
  await expect(firstProfileLink).toBeVisible();
  await firstProfileLink.click();
  await expect(browser.locator("h1:visible")).toBeVisible({ timeout: 10_000 });
});

test("navigation catalogue /animes et page /contact", async ({
  app,
  browser,
}) => {
  await app.open("/animes");
  await expect(browser.locator("h1:visible")).toBeVisible();

  await app.open("/contact");
  await expect(browser.locator("h1:visible")).toContainText(/contact/i);
  await expect(browser.locator("#contact-name")).toBeVisible();
  await expect(browser.locator("#contact-email")).toBeVisible();
  await expect(browser.locator("#contact-message")).toBeVisible();
});
