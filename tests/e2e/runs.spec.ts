// Runs against a build of tests/fixtures/showcase/valid, with the endpoint mocked.
import { readFileSync } from "node:fs";
import { expect, test, type Page, type Route } from "@playwright/test";

const ENDPOINT = "https://app.fixwelldemo.com/demo/runs**";
const PAGE = "/skills/sample-rls";

function fixture(name: string): string {
  return readFileSync(
    new URL(`../fixtures/runs/${name}.json`, import.meta.url),
    "utf8",
  );
}

function reply(
  route: Route,
  body: string,
  { status = 200, contentType = "application/json" } = {},
) {
  return route.fulfill({
    status,
    body,
    contentType,
    headers: { "access-control-allow-origin": "*" },
  });
}

const serve = (page: Page, name: string) =>
  page.route(ENDPOINT, (route) => reply(route, fixture(name)));

const section = (page: Page) =>
  page.getByRole("region", { name: "Recent runs" });
const statusLine = (page: Page) => section(page).getByRole("status");
const rows = (page: Page) => section(page).locator("tbody tr");

const overflow = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

async function expectUnavailable(page: Page) {
  await expect(statusLine(page)).toHaveText("No runs available.");
  await expect(section(page).getByRole("table")).toHaveCount(0);
}

test("shows the runs as a table", async ({ page }) => {
  await serve(page, "ok");
  await page.goto(PAGE);

  await expect(statusLine(page)).toHaveText("Showing 8 runs");
  await expect(rows(page)).toHaveCount(8);
  await expect(section(page).getByRole("columnheader")).toHaveText([
    "Time",
    "Input",
    "Output",
    "Duration",
    "Result",
  ]);
  const first = rows(page).first();
  await expect(first).toContainText(
    "j***@example.com asked for jobs of company B",
  );
  await expect(first).toContainText("85 ms");
  await expect(first.locator("time")).toHaveAttribute(
    "datetime",
    "2026-12-24T10:55:00Z",
  );
  await expect(
    section(page).getByText("OK", { exact: true }).first(),
  ).toBeVisible();
  await expect(
    section(page).getByText("Error", { exact: true }).first(),
  ).toBeVisible();
  await expect(section(page).getByText("app.fixwelldemo.com")).toBeVisible();
  expect(await overflow(page)).toBeLessThanOrEqual(0);
});

const FAILURES: Array<[string, (route: Route) => Promise<void>]> = [
  ["a 500 response", (route) => reply(route, fixture("ok"), { status: 500 })],
  ["an aborted request", (route) => route.abort()],
  ["a body that is not JSON", (route) => reply(route, "not json")],
  ["runs that are not a list", (route) => reply(route, '{"runs":"x"}')],
  [
    "an HTML content type",
    (route) => reply(route, fixture("ok"), { contentType: "text/html" }),
  ],
];

for (const [name, handler] of FAILURES) {
  test(`says that no runs are available on ${name}`, async ({ page }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (error) => pageErrors.push(error.message));
    await page.route(ENDPOINT, handler);

    const response = await page.goto(PAGE);

    await expectUnavailable(page);
    expect(response?.status()).toBe(200);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Code" })).toBeVisible();
    expect(pageErrors).toEqual([]);
  });
}

test("shows at most 50 runs", async ({ page }) => {
  await serve(page, "sixty");
  await page.goto(PAGE);

  await expect(statusLine(page)).toHaveText("Showing 50 runs");
  await expect(rows(page)).toHaveCount(50);
});

test("skips the runs that do not match", async ({ page }) => {
  await serve(page, "mixed");
  await page.goto(PAGE);

  await expect(rows(page)).toHaveCount(4);
  await expect(rows(page)).toContainText([
    "Valid run 1",
    "Valid run 2",
    "Valid run 3",
    "Valid run 4",
  ]);
  await expect(section(page).getByText(/Broken/)).toHaveCount(0);
});

test("shows markup from the endpoint as text", async ({ page }) => {
  const dialogs: string[] = [];
  page.on("dialog", (dialog) => {
    dialogs.push(dialog.message());
    void dialog.dismiss();
  });
  await serve(page, "markup");
  await page.goto(PAGE);

  await expect(rows(page)).toContainText([
    `<img src=x onerror="document.title='pwned'">`,
  ]);
  await expect(rows(page)).toContainText([
    `"><script>document.title="pwned"</script>`,
  ]);
  await expect(page).toHaveTitle(/^Row-level security/);
  await expect(page.locator('img[src="x"]')).toHaveCount(0);
  expect(dialogs).toEqual([]);
});

test("shortens long text and does not scroll sideways", async ({ page }) => {
  await serve(page, "long");
  await page.goto(PAGE);

  await expect(
    section(page).getByText(`${"x".repeat(500)}…`, { exact: true }),
  ).toBeVisible();
  expect(await overflow(page)).toBeLessThanOrEqual(0);
});

test("Refresh fetches again", async ({ page }) => {
  let failing = true;
  await page.route(ENDPOINT, (route) =>
    reply(route, fixture("ok"), { status: failing ? 500 : 200 }),
  );
  await page.goto(PAGE);
  await expectUnavailable(page);

  failing = false;
  await section(page).getByRole("button", { name: "Refresh" }).click();

  await expect(statusLine(page)).toHaveText("Showing 8 runs");
  await expect(rows(page)).toHaveCount(8);
  await expect(
    section(page).getByRole("button", { name: "Refresh" }),
  ).toBeFocused();
});

for (const path of ["/skills/sample-job-board", "/skills/sample-payouts"]) {
  test(`${path} has no runs section and requests none`, async ({ page }) => {
    const requests: string[] = [];
    page.on("request", (request) => {
      if (request.url().includes("fixwelldemo.com")) {
        requests.push(request.url());
      }
    });

    await page.goto(path, { waitUntil: "networkidle" });

    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Recent runs" }),
    ).toHaveCount(0);
    expect(requests).toEqual([]);
  });
}

test("the content security policy allows the endpoint", async ({ page }) => {
  const violations: string[] = [];
  page.on("console", (message) => {
    if (/Content Security Policy|Refused to/.test(message.text())) {
      violations.push(message.text());
    }
  });
  await serve(page, "ok");

  const response = await page.goto(PAGE);

  await expect(rows(page)).toHaveCount(8);
  expect(violations).toEqual([]);
  expect(response?.headers()["content-security-policy"]).toContain(
    "connect-src 'self' https://fixwelldemo.com https://*.fixwelldemo.com;",
  );
});

test("the request carries no credentials and asks for JSON", async ({
  page,
  context,
}) => {
  await context.addCookies([
    {
      name: "probe",
      value: "1",
      domain: "app.fixwelldemo.com",
      path: "/",
      secure: true,
      sameSite: "None",
    },
  ]);
  const sent: Array<Record<string, string>> = [];
  await page.route(ENDPOINT, async (route) => {
    sent.push(await route.request().allHeaders());
    await reply(route, fixture("ok"));
  });

  await page.goto(PAGE);
  await expect(rows(page)).toHaveCount(8);

  expect(sent.length).toBeGreaterThan(0);
  for (const headers of sent) {
    expect(headers["accept"]).toBe("application/json");
    expect(headers["cookie"]).toBeUndefined();
    expect(headers["authorization"]).toBeUndefined();
    expect(headers["referer"]).toBeUndefined();
  }
});
