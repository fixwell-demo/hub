import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, afterEach, describe, expect, it, vi } from "vitest";
import { allSkills } from "@/lib/showcase/catalog";
import { getCatalog, loadCatalog, readFixtureFiles } from "@/lib/showcase/load";

// Only works inside Next.
vi.mock("next/cache", () => ({ cacheLife: () => {} }));

// Inside the project (the loader requires it) and ignored by git.
mkdirSync("test-results", { recursive: true });
const empty = mkdtempSync(join("test-results", "empty-"));
afterAll(() => rmSync(empty, { recursive: true, force: true }));

describe("readFixtureFiles", () => {
  it("reads every file, sorted, naming the expected project", async () => {
    const files = await readFixtureFiles("tests/fixtures/showcase/valid");
    expect(files.map((file) => file.expectedProject)).toEqual([
      "ai-desk",
      "infra",
      "ops-app",
    ]);
    expect(files[0]?.origin).toBe("tests/fixtures/showcase/valid/ai-desk.yml");
    expect(files[0]?.text).toContain("project: ai-desk");
  });

  it("fails on a directory without files", async () => {
    await expect(readFixtureFiles(empty)).rejects.toThrow(/no \*\.yml files/);
  });

  it.each(["..", tmpdir(), "tests/../../elsewhere"])(
    "rejects %s, outside the project",
    async (dir) => {
      await expect(readFixtureFiles(dir)).rejects.toThrow(/inside the project/);
    },
  );
});

describe("loadCatalog", () => {
  it("builds the catalog from a directory", async () => {
    const catalog = await loadCatalog(
      "tests/fixtures/showcase/valid",
      "fixwell-demo",
    );
    expect(catalog.projects).toHaveLength(3);
  });
});

describe("getCatalog", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
  });

  it("reads SHOWCASE_DIR and says when the catalog was built", async () => {
    vi.useFakeTimers({
      now: new Date("2026-12-24T11:00:00Z"),
      toFake: ["Date"],
    });
    vi.stubEnv("SHOWCASE_DIR", "tests/fixtures/showcase/valid");

    const catalog = await getCatalog();

    expect(catalog.builtAt).toBe("2026-12-24T11:00:00.000Z");
    expect(catalog.projects).toHaveLength(3);
    // Cached results have to survive serialisation.
    expect(JSON.parse(JSON.stringify(catalog))).toStrictEqual(catalog);
  });

  it("keeps the time set by the build", async () => {
    vi.stubEnv("SHOWCASE_DIR", "tests/fixtures/showcase/valid");
    vi.stubEnv("CATALOG_BUILT_AT", "2026-01-02T03:04:05.000Z");

    expect((await getCatalog()).builtAt).toBe("2026-01-02T03:04:05.000Z");
  });
});

describe("the fixtures the site is built from", () => {
  it("has the current showcase.yml of this repository", async () => {
    expect(await readFile("fixtures/showcase/hub.yml", "utf8")).toBe(
      await readFile("showcase.yml", "utf8"),
    );
  });

  it("builds a catalog of 9 projects", async () => {
    const catalog = await loadCatalog("fixtures/showcase", "fixwell-demo");
    expect(catalog.projects).toHaveLength(9);
    expect(allSkills(catalog)).toHaveLength(48);
  });
});
