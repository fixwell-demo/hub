import { expect, test, type Page } from "@playwright/test";

function collectErrors(page: Page) {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") consoleErrors.push(message.text());
  });
  page.on("pageerror", (error) => pageErrors.push(error.message));
  return { consoleErrors, pageErrors };
}

test("home page shows the heading and the demo notice", async ({ page }) => {
  const response = await page.goto("/");

  expect(response?.status()).toBe(200);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByText("Fictional company, demo data")).toBeVisible();
  await expect(
    page.getByText(/\d+ features? across \d+ projects?/),
  ).toBeVisible();
});

test("home page asks not to be indexed", async ({ page }) => {
  await page.goto("/");

  const robots = page.locator('meta[name="robots"]');
  await expect(robots).toHaveAttribute("content", /noindex/);
  await expect(robots).toHaveAttribute("content", /nofollow/);
});

test("home page is served with the security headers", async ({ request }) => {
  const headers = (await request.get("/")).headers();

  const csp = headers["content-security-policy"] ?? "";
  expect(csp).toContain("script-src 'self' 'unsafe-inline';");
  expect(csp).toContain("style-src 'self';");
  expect(csp).toContain("frame-ancestors 'none'");
  expect(csp).not.toContain("unsafe-eval");
  expect(headers["x-robots-tag"]).toContain("noindex");
});

test("home page runs without CSP violations or errors", async ({ page }) => {
  const { consoleErrors, pageErrors } = collectErrors(page);

  await page.goto("/", { waitUntil: "networkidle" });

  expect(
    consoleErrors.filter((text) =>
      /Content Security Policy|Refused to/.test(text),
    ),
  ).toEqual([]);
  expect(pageErrors).toEqual([]);
});

test("home page hydrates under the CSP", async ({ page }) => {
  await page.goto("/");

  await expect(page.getByTestId("hydrated")).toBeAttached();
});

test("home page does not scroll sideways", async ({ page }) => {
  await page.goto("/");

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});

test("health check answers", async ({ request }) => {
  const response = await request.get("/healthz");

  expect(response.status()).toBe(200);
  expect(await response.json()).toEqual({ status: "ok" });
});

test("unknown path returns a 404 that is not indexed", async ({ page }) => {
  const response = await page.goto("/no-such-page");

  expect(response?.status()).toBe(404);
  const robots = page.locator('meta[name="robots"]');
  await expect(robots.first()).toHaveAttribute("content", /noindex/);
  await expect(
    page.locator('meta[name="robots"][content*="nofollow"]'),
  ).not.toHaveCount(0);
});
