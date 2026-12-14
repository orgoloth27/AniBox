import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const VIEWPORTS = [
  { name: "mobile-360", width: 360, height: 800 },
  { name: "mobile-390", width: 390, height: 844 },
  { name: "tablet-768", width: 768, height: 1024 },
  { name: "desktop-1440", width: 1440, height: 900 },
] as const;

interface RouteAuditSpec {
  path: string;
  canonicalPath: string;
  expectedJsonLdTypes: string[];
}

const ROUTES: RouteAuditSpec[] = [
  { path: "/", canonicalPath: "/", expectedJsonLdTypes: ["WebSite"] },
  {
    path: "/animes",
    canonicalPath: "/animes",
    expectedJsonLdTypes: ["WebSite", "CollectionPage", "BreadcrumbList"],
  },
  {
    path: "/mangas",
    canonicalPath: "/mangas",
    expectedJsonLdTypes: ["WebSite", "CollectionPage", "BreadcrumbList"],
  },
  {
    path: "/genres/action",
    canonicalPath: "/genres/action",
    expectedJsonLdTypes: ["WebSite", "CollectionPage", "BreadcrumbList"],
  },
  {
    path: "/media/21",
    canonicalPath: "/media/21",
    expectedJsonLdTypes: ["WebSite", "TVSeries", "BreadcrumbList"],
  },
  {
    path: "/membres",
    canonicalPath: "/membres",
    expectedJsonLdTypes: ["WebSite", "CollectionPage", "BreadcrumbList"],
  },
  {
    path: "/contact",
    canonicalPath: "/contact",
    expectedJsonLdTypes: ["WebSite", "BreadcrumbList"],
  },
  {
    path: "/mentions-legales",
    canonicalPath: "/mentions-legales",
    expectedJsonLdTypes: ["WebSite", "BreadcrumbList"],
  },
  {
    path: "/confidentialite",
    canonicalPath: "/confidentialite",
    expectedJsonLdTypes: ["WebSite", "BreadcrumbList"],
  },
];

for (const route of ROUTES) {
  test.describe(`Audit impitoyable : ${route.path}`, () => {
    test("SEO, Headers sécurité, JSON-LD & Accessibilité (A11y)", async ({
      page,
    }) => {
      await page.setViewportSize({ width: 1440, height: 900 });
      const consoleErrors: string[] = [];
      const pageErrors: string[] = [];
      const failedRequests: string[] = [];

      page.on("console", (msg) => {
        if (msg.type() === "error") consoleErrors.push(msg.text());
      });
      page.on("pageerror", (err) => pageErrors.push(err.message));
      page.on("response", (res) => {
        if (res.status() >= 400 && !res.url().includes("favicon")) {
          failedRequests.push(`${res.status()} ${res.url()}`);
        }
      });

      const response = await page.goto(route.path, {
        waitUntil: "domcontentloaded",
      });
      expect(response, `Pas de réponse HTTP sur ${route.path}`).not.toBeNull();
      expect(response!.status()).toBe(200);

      // 1. Security headers
      const headers = response!.headers();
      expect(headers["x-content-type-options"]).toBe("nosniff");
      expect(headers["x-frame-options"]).toBe("DENY");
      expect(headers["referrer-policy"]).toBeTruthy();
      expect(headers["content-security-policy"]).toBeTruthy();

      // Wait for main content / hydration (capped so streaming/prefetch never stalls)
      await page.waitForLoadState("load");
      await page.waitForTimeout(300);

      // 2. SEO Meta tags
      const title = await page.title();
      expect(title.trim().length, `Title trop court sur ${route.path}`).toBeGreaterThanOrEqual(8);

      const description = await page
        .locator('meta[name="description"]')
        .getAttribute("content");
      expect(
        description?.trim().length ?? 0,
        `Meta description manquante ou trop courte sur ${route.path}`
      ).toBeGreaterThanOrEqual(30);

      const canonicalHref = await page
        .locator('link[rel="canonical"]')
        .getAttribute("href");
      expect(canonicalHref, `Canonical manquant sur ${route.path}`).toBeTruthy();
      const canonicalUrl = new URL(canonicalHref!);
      const normalizedCanonicalPath =
        canonicalUrl.pathname === "" ? "/" : canonicalUrl.pathname;
      expect(normalizedCanonicalPath).toBe(route.canonicalPath);

      const ogImage = await page
        .locator('meta[property="og:image"]')
        .getAttribute("content");
      expect(ogImage, `meta og:image manquant sur ${route.path}`).toBeTruthy();

      const twitterCard = await page
        .locator('meta[name="twitter:card"]')
        .getAttribute("content");
      expect(
        twitterCard,
        `meta twitter:card manquant sur ${route.path}`
      ).toBeTruthy();

      // 3. Single visible H1
      const visibleH1s = await page.locator("h1:visible").allTextContents();
      expect(
        visibleH1s.length,
        `Attendu exactement 1 <h1> visible sur ${route.path}, trouvé ${visibleH1s.length}`
      ).toBe(1);
      expect(visibleH1s[0].trim().length).toBeGreaterThan(0);

      // 4. Valid Schema.org JSON-LD
      const jsonLdTexts = await page
        .locator('script[type="application/ld+json"]')
        .allTextContents();
      const foundTypes: string[] = [];
      for (const raw of jsonLdTexts) {
        const parsed = JSON.parse(raw) as { "@type"?: string };
        if (parsed["@type"]) foundTypes.push(parsed["@type"]);
      }
      for (const expectedType of route.expectedJsonLdTypes) {
        expect(
          foundTypes,
          `JSON-LD @type="${expectedType}" manquant sur ${route.path} (trouvés: ${foundTypes.join(", ")})`
        ).toContain(expectedType);
      }

      // 5. No broken in-viewport images (allow brief decode for cold next/image optimization)
      await expect
        .poll(
          async () => {
            return page.evaluate(() => {
              const imgs = Array.from(document.querySelectorAll("img"));
              return imgs
                .filter((img) => {
                  const rect = img.getBoundingClientRect();
                  const inViewport =
                    rect.width > 0 &&
                    rect.height > 0 &&
                    rect.top < window.innerHeight &&
                    rect.bottom > 0;
                  return inViewport && (!img.complete || img.naturalWidth === 0);
                })
                .map((img) => img.getAttribute("src") || "(empty src)");
            });
          },
          {
            message: `Images cassées dans le viewport sur ${route.path}`,
            timeout: 8_000,
          }
        )
        .toEqual([]);

      // 6. Accessibility (WCAG AA critical & serious = 0)
      const axeResults = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa"])
        .analyze();
      const blockingViolations = axeResults.violations.filter(
        (v) => v.impact === "critical" || v.impact === "serious"
      );
      expect(
        blockingViolations.map(
          (v) =>
            `[${v.impact}] ${v.id}: ${v.help} (${v.nodes.length} node(s): ${v.nodes[0]?.target?.join(" ")})`
        ),
        `Violations A11y sur ${route.path}`
      ).toEqual([]);

      // 7. Zero console / runtime / network errors
      expect(consoleErrors, `Erreurs console sur ${route.path}`).toEqual([]);
      expect(pageErrors, `Erreurs JS non attrapées sur ${route.path}`).toEqual([]);
      expect(failedRequests, `Requêtes HTTP >= 400 sur ${route.path}`).toEqual([]);
    });

    test("Responsive 0 px overflow (360 / 390 / 768 / 1440)", async ({
      page,
    }) => {
      await page.setViewportSize({
        width: VIEWPORTS[0].width,
        height: VIEWPORTS[0].height,
      });
      await page.goto(route.path, { waitUntil: "load" });
      await page.waitForTimeout(250);

      for (const vp of VIEWPORTS) {
        await page.setViewportSize({ width: vp.width, height: vp.height });
        await page.waitForTimeout(100);

        const overflowPx = await page.evaluate(() => {
          return (
            document.documentElement.scrollWidth - window.innerWidth
          );
        });
        expect(
          overflowPx,
          `Débordement horizontal de +${overflowPx}px sur ${route.path} en ${vp.name} (${vp.width}x${vp.height})`
        ).toBeLessThanOrEqual(0);
      }
    });
  });
}

test("Crawler liens internes & ancres (0 lien cassé)", async ({
  page,
  request,
}) => {
  const checkedPaths = new Set<string>();
  let dynamicCheckedCount = 0;

  for (const route of ROUTES) {
    await page.goto(route.path, { waitUntil: "load" });

    const { internalLinks, missingAnchors } = await page.evaluate(() => {
      const anchors = Array.from(
        document.querySelectorAll<HTMLAnchorElement>("a[href]")
      );
      const links: string[] = [];
      const brokenHashes: string[] = [];

      for (const a of anchors) {
        const href = a.getAttribute("href")?.trim() || "";
        if (!href || href.startsWith("mailto:") || href.startsWith("tel:")) {
          continue;
        }
        if (href.startsWith("#")) {
          const targetId = href.slice(1);
          if (targetId && !document.getElementById(targetId)) {
            brokenHashes.push(href);
          }
          continue;
        }
        if (href.startsWith("/") && !href.startsWith("//")) {
          const pathOnly = href.split("#")[0] || "/";
          links.push(pathOnly);
        }
      }
      return { internalLinks: links, missingAnchors: brokenHashes };
    });

    expect(
      missingAnchors,
      `Ancres # introuvables sur ${route.path}`
    ).toEqual([]);

    for (const linkPath of internalLinks) {
      if (checkedPaths.has(linkPath)) continue;
      // Avoid hammering external AniList API by capping dynamic detail checks
      if (linkPath.startsWith("/media/") || linkPath.startsWith("/u/")) {
        if (dynamicCheckedCount >= 4) continue;
        dynamicCheckedCount++;
      }
      checkedPaths.add(linkPath);
      const res = await request.get(linkPath, { maxRedirects: 5 });
      expect(
        res.status(),
        `Lien interne cassé "${linkPath}" trouvé depuis ${route.path}`
      ).toBeLessThan(400);
    }
  }
});

test("E2E Contact (soumission mockée) + /api/health + /opengraph-image", async ({
  page,
  request,
}) => {
  // 1. Health endpoint
  const healthRes = await request.get("/api/health");
  expect(healthRes.status()).toBe(200);
  const healthJson = (await healthRes.json()) as { ok?: boolean; db?: string };
  expect(healthJson.ok).toBe(true);
  expect(healthJson.db).toBe("ok");

  // 2. Generated brand icons & OpenGraph card (WhatsApp/LinkedIn < 300 Ko)
  for (const assetPath of ["/icon", "/apple-icon", "/opengraph-image"]) {
    const assetRes = await request.get(assetPath);
    expect(assetRes.status(), `Asset manquant : ${assetPath}`).toBe(200);
    expect(assetRes.headers()["content-type"]).toContain("image/png");
    if (assetPath === "/opengraph-image") {
      const body = await assetRes.body();
      expect(
        body.byteLength,
        `opengraph-image trop lourd pour WhatsApp/LinkedIn (${Math.round(body.byteLength / 1024)} Ko)`
      ).toBeLessThan(300 * 1024);
    }
  }

  // 3. Contact form E2E flow with mocked API
  await page.route("**/api/contact", async (route) => {
    const body = route.request().postDataJSON() as Record<string, string>;
    expect(body.name).toBe("Claire Martin");
    expect(body.email).toBe("claire@exemple.fr");
    expect(body.website).toBe("");
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ ok: true }),
    });
  });

  await page.goto("/contact", { waitUntil: "load" });
  await page.fill("#contact-name", "Claire Martin");
  await page.fill("#contact-email", "claire@exemple.fr");
  await page.fill("#contact-subject", "Question AniBox");
  await page.fill(
    "#contact-message",
    "Bonjour, je teste le formulaire de contact AniBox en E2E."
  );
  await page.getByRole("button", { name: /Envoyer/i }).click();
  await expect(page.getByText("Message bien reçu !")).toBeVisible();

  // Mobile iOS Safari anti auto-zoom check (inputs/selects/textareas >= 16px on 390px)
  await page.setViewportSize({ width: 390, height: 844 });
  for (const formPath of ["/", "/contact", "/membres"]) {
    await page.goto(formPath, { waitUntil: "load" });
    const smallInputs = await page.evaluate(() => {
      const fields = Array.from(
        document.querySelectorAll<HTMLElement>("input, textarea, select")
      );
      return fields
        .filter((el) => {
          const style = window.getComputedStyle(el);
          const rect = el.getBoundingClientRect();
          if (
            style.display === "none" ||
            style.visibility === "hidden" ||
            rect.width === 0 ||
            rect.height === 0
          ) {
            return false;
          }
          if (el instanceof HTMLInputElement && (el.type === "checkbox" || el.type === "radio" || el.type === "hidden")) {
            return false;
          }
          return parseFloat(style.fontSize) < 16;
        })
        .map((el) => `${el.tagName}#${el.id || el.getAttribute("aria-label") || "unnamed"} (${window.getComputedStyle(el).fontSize})`);
    });
    expect(
      smallInputs,
      `Champs < 16px sur mobile (${formPath}) — risque zoom auto Safari iOS`
    ).toEqual([]);
  }
});

test("Budget Performance Core Web Vitals (CLS <= 0.1, LCP <= 2.5s, poids <= 2.5 Mo)", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const w = window as unknown as {
      __cwv: { cls: number; lcp: number };
    };
    w.__cwv = { cls: 0, lcp: 0 };

    try {
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          const shift = entry as PerformanceEntry & {
            value?: number;
            hadRecentInput?: boolean;
          };
          if (!shift.hadRecentInput && typeof shift.value === "number") {
            w.__cwv.cls += shift.value;
          }
        }
      }).observe({ type: "layout-shift", buffered: true });

      new PerformanceObserver((list) => {
        const entries = list.getEntries();
        const last = entries[entries.length - 1];
        if (last) w.__cwv.lcp = last.startTime;
      }).observe({ type: "largest-contentful-paint", buffered: true });
    } catch {
      // Unsupported PerformanceObserver entry types
    }
  });

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/", { waitUntil: "load" });
  await page.waitForTimeout(400);

  const metrics = await page.evaluate(() => {
    const w = window as unknown as { __cwv?: { cls: number; lcp: number } };
    const navEntries = performance.getEntriesByType(
      "navigation"
    ) as PerformanceNavigationTiming[];
    const resources = performance.getEntriesByType(
      "resource"
    ) as PerformanceResourceTiming[];
    const navBytes = navEntries.reduce(
      (sum, r) => sum + (r.transferSize || 0),
      0
    );
    const resourceBytes = resources.reduce(
      (sum, r) => sum + (r.transferSize || 0),
      0
    );
    return {
      cls: w.__cwv?.cls ?? 0,
      lcp: w.__cwv?.lcp ?? 0,
      totalTransferKb: Math.round((navBytes + resourceBytes) / 1024),
    };
  });

  expect(metrics.cls, `CLS trop élevé : ${metrics.cls}`).toBeLessThanOrEqual(
    0.1
  );
  expect(metrics.lcp, "LCP non mesuré (0 ms)").toBeGreaterThan(0);
  expect(
    metrics.lcp,
    `LCP trop lent : ${Math.round(metrics.lcp)} ms`
  ).toBeLessThanOrEqual(2500);
  expect(
    metrics.totalTransferKb,
    `Poids page trop lourd : ${metrics.totalTransferKb} Ko`
  ).toBeLessThanOrEqual(2560);
});

test("Page 404 personnalisée (statut 404, 0 px overflow mobile)", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  const response = await page.goto("/page-inexistante-audit-404", {
    waitUntil: "domcontentloaded",
  });
  expect(response?.status()).toBe(404);
  await expect(page.locator("h1")).toContainText("Page introuvable");
  const overflowPx = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth
  );
  expect(overflowPx).toBeLessThanOrEqual(0);
});
