// Runs against a build of tests/fixtures/showcase/valid (scripts/build-e2e.mjs).
import { expect, test, type Page } from "@playwright/test";

const SKILLS = [
  "sample-rls",
  "sample-job-board",
  "sample-payouts",
  "sample-triage",
  "sample-evals",
  "sample-backups",
  "sample-markup",
];
const PROJECTS = ["ops-app", "ai-desk", "infra"];
const MARKUP_TITLE = 'Markup <img src=x onerror="document.title=1"> in a title';

const cards = (page: Page) => page.getByRole("article");
const filter = (page: Page) => page.getByLabel("Filter features");
const statusButton = (page: Page, name: string) =>
  page.getByRole("group", { name: "Status" }).getByRole("button", { name });
const resultLine = (page: Page) => page.getByText(/^Showing \d+ of/);

// The runs endpoints are not real here; tests/e2e/runs.spec.ts covers the viewer.
test.beforeEach(async ({ page }) => {
  await page.route("https://*.fixwelldemo.com/**", (route) => route.abort());
});

// The filter only works once the page has hydrated.
const openHome = (page: Page) => page.goto("/", { waitUntil: "networkidle" });

test("home lists every skill under its project, in display order", async ({
  page,
}) => {
  await page.goto("/");

  await expect(cards(page)).toHaveCount(7);
  await expect(page.getByRole("heading", { level: 2 })).toHaveText([
    "Operations app",
    "AI desk",
    "Infrastructure",
  ]);
  await expect(
    page.getByText("7 features across 3 projects, 3 live"),
  ).toBeVisible();
});

for (const path of ["/", "/skills/sample-rls"]) {
  test(`${path} says when the catalog was built`, async ({ page }) => {
    await page.goto(path);

    const footer = page.getByRole("contentinfo");
    await expect(footer).toContainText(
      /Catalog built \d{1,2} \w{3} \d{4}, \d{2}:\d{2} UTC/,
    );
    await expect(footer.locator("time")).toHaveAttribute(
      "datetime",
      /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/,
    );
  });
}

test("a page rendered on request shows the time of the build too", async ({
  page,
}) => {
  const time = page.getByRole("contentinfo").locator("time");
  await page.goto("/");
  const built = await time.getAttribute("datetime");

  // Not prerendered, so the server renders it now.
  await page.goto("/skills/rendered-on-request");

  await expect(time).toHaveAttribute("datetime", built ?? "missing");
});

test("the text filter narrows and restores the list", async ({ page }) => {
  await openHome(page);

  await filter(page).fill("triage");
  await expect(cards(page)).toHaveCount(1);
  await expect(resultLine(page)).toHaveText("Showing 1 of 7 features");

  await filter(page).fill("ops rls");
  await expect(cards(page)).toHaveCount(1);

  await filter(page).fill("");
  await expect(cards(page)).toHaveCount(7);
});

test("the status filter shows live or planned features", async ({ page }) => {
  await openHome(page);

  await statusButton(page, "Live").click();
  await expect(cards(page)).toHaveCount(3);
  await statusButton(page, "Planned").click();
  await expect(cards(page)).toHaveCount(4);
});

test("a filter with no match can be cleared", async ({ page }) => {
  await openHome(page);

  await filter(page).fill("no such feature");
  await expect(page.getByText("No features match.")).toBeVisible();
  await expect(cards(page)).toHaveCount(0);

  await page.getByRole("button", { name: "Clear filter" }).click();
  await expect(cards(page)).toHaveCount(7);
  await expect(filter(page)).toBeFocused();
});

test("a card leads to the page of a live skill", async ({ page }) => {
  await page.goto("/");
  // A click away from the title: the whole card is the link.
  const card = cards(page).filter({ hasText: "sample-rls" });
  await card.getByText("sample-rls").click({ force: true });

  await expect(page).toHaveURL("/skills/sample-rls");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Row-level security: one tenant per company",
  );
  await expect(page.getByText("Live", { exact: true }).first()).toBeVisible();

  const demo = page.getByRole("link", { name: /Open the live demo/ });
  await expect(demo).toHaveAttribute(
    "href",
    "https://app.fixwelldemo.com/demo/rls",
  );
  await expect(demo).toHaveAttribute("target", "_blank");
  await expect(demo).toHaveAttribute("rel", /noopener/);
  await expect(
    page.getByText("Log in as each demo company and compare the job lists."),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: /supabase\/migrations/ }),
  ).toHaveAttribute(
    "href",
    "https://github.com/fixwell-demo/ops-app/tree/HEAD/supabase/migrations",
  );
  await expect(
    page.getByRole("link", { name: /supabase\/tests\/rls\.test\.sql/ }),
  ).toBeVisible();
  await expect(
    page
      .getByRole("navigation", { name: "Breadcrumb" })
      .getByRole("link", { name: "Operations app" }),
  ).toHaveAttribute("href", "/projects/ops-app");
});

test("a planned skill has no live link", async ({ page }) => {
  await page.goto("/skills/sample-payouts");

  await expect(page.getByText(/Not live yet/)).toBeVisible();
  await expect(
    page.getByRole("link", { name: /Open the live demo/ }),
  ).toHaveCount(0);
});

test("a project page lists its features and repository", async ({ page }) => {
  await page.goto("/projects/ops-app");

  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Operations app",
  );
  await expect(cards(page)).toHaveCount(3);
  await expect(
    page.getByRole("link", { name: /Repository on GitHub/ }),
  ).toHaveAttribute("href", "https://github.com/fixwell-demo/ops-app");
});

for (const path of ["/skills/sample-markup", "/"]) {
  test(`markup in a showcase file is shown as text on ${path}`, async ({
    page,
  }) => {
    const dialogs: string[] = [];
    page.on("dialog", (dialog) => {
      dialogs.push(dialog.message());
      void dialog.dismiss();
    });

    await page.goto(path, { waitUntil: "networkidle" });

    await expect(
      page.getByRole("main").getByText(MARKUP_TITLE).last(),
    ).toBeVisible();
    expect(await page.title()).not.toMatch(/^(1|pwned)$/);
    await expect(page.locator('img[src="x"]')).toHaveCount(0);
    const injected = await page
      .locator("script")
      .evaluateAll(
        (scripts) =>
          scripts.filter(
            (script) => script.textContent?.trim() === 'document.title="pwned"',
          ).length,
      );
    expect(injected).toBe(0);
    expect(dialogs).toEqual([]);
  });
}

for (const path of [
  "/skills/no-such-skill",
  // In the real catalog, not in the test one: the server must use the test catalog
  // for paths that were not prerendered too.
  "/skills/nextjs-app-router",
  "/projects/no-such-project",
  "/skills/Bad_Slug",
]) {
  test(`${path} answers 404, also the second time`, async ({
    page,
    request,
  }) => {
    const response = await page.goto(path);

    expect(response?.status()).toBe(404);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Page not found",
    );
    expect((await request.get(path)).status()).toBe(404);
  });
}

for (const path of [
  "/",
  ...SKILLS.map((slug) => `/skills/${slug}`),
  ...PROJECTS.map((name) => `/projects/${name}`),
  "/skills/no-such-skill",
]) {
  test(`${path} asks not to be indexed`, async ({ page }) => {
    const response = await page.goto(path);

    expect(response?.headers()["x-robots-tag"]).toContain("noindex");
    await expect(
      page.locator('meta[name="robots"][content*="noindex"]'),
    ).not.toHaveCount(0);
    await expect(
      page.locator('meta[name="robots"][content*="nofollow"]'),
    ).not.toHaveCount(0);
  });
}

for (const path of ["/", "/skills/sample-rls", "/projects/ops-app"]) {
  test(`${path} has no errors and does not scroll sideways`, async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    page.on("console", (message) => {
      if (message.type() === "error") consoleErrors.push(message.text());
    });
    page.on("pageerror", (error) => pageErrors.push(error.message));

    await page.goto(path, { waitUntil: "networkidle" });

    expect(
      consoleErrors.filter((text) =>
        /Content Security Policy|Refused to/.test(text),
      ),
    ).toEqual([]);
    expect(pageErrors).toEqual([]);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      ),
    ).toBeLessThanOrEqual(0);
  });
}

test("the filter works from the keyboard", async ({ page }) => {
  await openHome(page);

  for (let presses = 0; presses < 10; presses += 1) {
    await page.keyboard.press("Tab");
    if (await filter(page).evaluate((el) => el === document.activeElement)) {
      break;
    }
  }
  await expect(filter(page)).toBeFocused();

  // Past the input to "All", then "Live".
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  await expect(statusButton(page, "Live")).toBeFocused();
  await page.keyboard.press("Space");
  await expect(statusButton(page, "Live")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(cards(page)).toHaveCount(3);
});

// The stylesheet is generated from class names found in source files. A showcase.yml
// is data from other repositories, so nothing in it may be read as a class name.
test("text in a showcase.yml cannot add rules to the stylesheet", async ({
  page,
  request,
}) => {
  await page.goto("/");

  const hrefs = await page
    .locator('link[rel="stylesheet"]')
    .evaluateAll((links) =>
      links.map((link) => (link as HTMLLinkElement).href),
    );
  expect(hrefs.length).toBeGreaterThan(0);
  for (const href of hrefs) {
    expect(await (await request.get(href)).text()).not.toContain(
      "INJECTED_BY_YAML",
    );
  }
  const before = await page.evaluate(
    () => getComputedStyle(document.body, "::before").content,
  );
  expect(before).toBe("none");
  await expect(page.locator("footer")).toBeVisible();
});
