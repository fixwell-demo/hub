import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseShowcase, ShowcaseError } from "@/lib/showcase/parse";

function invalid(name: string): string {
  return readFileSync(
    new URL(`../fixtures/showcase/invalid/${name}.yml`, import.meta.url),
    "utf8",
  );
}

function failure(text: string): ShowcaseError {
  try {
    parseShowcase(text, "sample.yml");
  } catch (error) {
    if (error instanceof ShowcaseError) return error;
    throw error;
  }
  throw new Error("expected the file to be rejected");
}

const URL_REASON = "must be an https URL";
const PATH_REASON = "must be a path inside the repository";

describe("parseShowcase", () => {
  it("returns the parsed file", () => {
    const text = readFileSync(
      new URL("../fixtures/showcase/valid/ops-app.yml", import.meta.url),
      "utf8",
    );
    const parsed = parseShowcase(text, "ops-app.yml");
    expect(parsed.project).toBe("ops-app");
    expect(parsed.entries.map((entry) => entry.status)).toEqual([
      "live",
      "live",
      "planned",
    ]);
  });

  it.each<[string, string | RegExp]>([
    ["not-yaml", /^\(file\): not valid YAML: .+/],
    ["alias", /^\(file\): not valid YAML: anchors and aliases/],
    ["anchor", /^\(file\): not valid YAML: anchors and aliases/],
    ["custom-tag", /^\(file\): not valid YAML: .*tag/i],
    ["two-documents", /^\(file\): not valid YAML: .*multiple documents/],
    ["duplicate-key", /^\(file\): not valid YAML: .*unique/],
    ["not-a-mapping", "(file): must be a mapping"],
    ["missing-project", "project: is required"],
    ["missing-entries", "entries: is required"],
    ["empty-entries", "entries: must have at least 1 item"],
    ["too-many-entries", "entries: must have at most 40 items"],
    ["slug-underscore", /^entries\[0\]\.skill: must be a slug/],
    ["slug-leading-dash", /^entries\[0\]\.skill: must be a slug/],
    ["slug-too-long", "entries[0].skill: must be at most 64 characters"],
    ["unknown-status", 'entries[0].status: must be "planned" or "live"'],
    ["unknown-entry-key", 'entries[0]: unknown key "owner"'],
    ["unknown-top-key", '(file): unknown key "owner"'],
    ["url-http", `entries[0].url: ${URL_REASON}`],
    ["url-javascript", `entries[0].url: ${URL_REASON}`],
    ["url-credentials", `entries[0].url: ${URL_REASON}`],
    ["url-space", `entries[0].url: ${URL_REASON}`],
    ["url-protocol-relative", `entries[0].url: ${URL_REASON}`],
    ["runs-http", `entries[0].runs: ${URL_REASON}`],
    ["source-absolute", `entries[0].source: ${PATH_REASON}`],
    ["source-parent", `entries[0].source: ${PATH_REASON}`],
    ["source-inner-parent", `entries[0].source: ${PATH_REASON}`],
    ["source-url", `entries[0].source: ${PATH_REASON}`],
    ["source-space", `entries[0].source: ${PATH_REASON}`],
    ["source-backslash", `entries[0].source: ${PATH_REASON}`],
    ["live-without-url", "entries[0].url: is required"],
    ["live-without-try", "entries[0].try: is required"],
    ["live-without-source", "entries[0].source: is required"],
    ["live-short-try", "entries[0].try: must be at least 10 characters"],
    ["title-too-long", "entries[0].title: must be at most 120 characters"],
    [
      "title-control-character",
      "entries[0].title: must not contain control characters",
    ],
    ["title-number", "entries[0].title: must be a string"],
    ["too-large", "(file): larger than 64 KiB"],
    [
      "duplicate-skill",
      'entries[3].skill: duplicate of entries[1].skill ("supabase-rls")',
    ],
  ])("rejects %s", (name, expected) => {
    const { problems } = failure(invalid(name));
    expect(problems).toHaveLength(1);
    if (typeof expected === "string") expect(problems[0]).toBe(expected);
    else expect(problems[0]).toMatch(expected);
  });

  it("points at the line of an unquoted colon in a title", () => {
    const text =
      "project: sample\nentries:\n  - skill: sample\n    title: Custom theme: child of another\n    status: planned\n";
    expect(failure(text).problems).toEqual([
      "(file): not valid YAML: Nested mappings are not allowed in compact mappings at line 4, column 12",
    ]);
  });

  it("measures the size limit in bytes", () => {
    expect(failure(`# ${"é".repeat(33_000)}\n`).problems).toEqual([
      "(file): larger than 64 KiB",
    ]);
  });

  it("reports every problem, in file order, in the documented format", () => {
    const error = failure(invalid("three-problems"));
    expect(error.origin).toBe("sample.yml");
    expect(error.problems).toHaveLength(3);
    expect(error.message).toBe(
      [
        "Invalid showcase.yml in sample.yml:",
        "  - entries[0].skill: must be a slug (lowercase letters, digits and single dashes)",
        `  - entries[0].url: ${URL_REASON}`,
        `  - entries[0].source: ${PATH_REASON}`,
      ].join("\n"),
    );
  });

  it.each([
    `project: ${"Z".repeat(500)}\nentries: []\n`,
    `${"Z".repeat(500)}: 1\nproject: sample\nentries: []\n`,
    `project: !${"Z".repeat(500)} sample\n`,
  ])("never echoes more than 80 characters of a value", (text) => {
    expect(failure(text).message).not.toContain("Z".repeat(81));
  });

  it("survives deeply nested input", () => {
    expect(failure("[".repeat(60_000)).problems[0]).toMatch(/not valid YAML/);
  });
});
