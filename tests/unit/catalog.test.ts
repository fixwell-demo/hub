import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  allSkills,
  buildCatalog,
  CatalogError,
  findProject,
  findSkill,
  type ShowcaseSourceFile,
} from "@/lib/showcase/catalog";

const ORG = "fixwell-demo";

function source(project: string): ShowcaseSourceFile {
  return {
    origin: `${project}.yml`,
    expectedProject: project,
    text: readFileSync(
      new URL(`../fixtures/showcase/valid/${project}.yml`, import.meta.url),
      "utf8",
    ),
  };
}

function inline(
  project: string,
  skill: string,
  expectedProject = project,
  origin = `${project}.yml`,
): ShowcaseSourceFile {
  return {
    origin,
    expectedProject,
    text: `project: ${project}\nentries:\n  - skill: ${skill}\n    title: Sample feature\n    status: planned\n`,
  };
}

function failure(files: ShowcaseSourceFile[]): string {
  try {
    buildCatalog(files, ORG);
  } catch (error) {
    if (error instanceof CatalogError) return error.message;
    throw error;
  }
  throw new Error("expected the catalog to be rejected");
}

const catalog = buildCatalog(
  [source("ops-app"), source("ai-desk"), source("infra")],
  ORG,
);

describe("buildCatalog", () => {
  it("sorts projects by name and keeps the order of skills", () => {
    expect(catalog.projects.map((project) => project.name)).toEqual([
      "ai-desk",
      "infra",
      "ops-app",
    ]);
    expect(allSkills(catalog).map((skill) => skill.slug)).toEqual([
      "sample-triage",
      "sample-evals",
      "sample-backups",
      "sample-markup",
      "sample-rls",
      "sample-job-board",
      "sample-payouts",
    ]);
  });

  it("links to the repository and to paths in it", () => {
    expect(findProject(catalog, "ops-app")?.repoUrl).toBe(
      "https://github.com/fixwell-demo/ops-app",
    );
    expect(findSkill(catalog, "sample-rls")?.source).toEqual({
      path: "supabase/migrations/",
      href: "https://github.com/fixwell-demo/ops-app/tree/HEAD/supabase/migrations",
    });
  });

  it("encodes each segment of a path in its link", () => {
    expect(findSkill(catalog, "sample-job-board")?.source).toEqual({
      path: "app/(board)/[company]/",
      href: "https://github.com/fixwell-demo/ops-app/tree/HEAD/app/(board)/%5Bcompany%5D",
    });
  });

  it("stores links in their normalised form", () => {
    const [project] = buildCatalog(
      [
        {
          origin: "sample.yml",
          expectedProject: "sample",
          text: [
            "project: sample",
            "entries:",
            "  - skill: sample",
            "    title: Sample feature",
            "    status: live",
            "    url: https://APP.fixwelldemo.com",
            "    try: Open the page and look.",
            "    source: src/",
            "    runs: https://APP.fixwelldemo.com/runs?skill=sample",
          ].join("\n"),
        },
      ],
      "fixwell-demo",
    ).projects;
    expect(project?.skills[0]).toMatchObject({
      url: "https://app.fixwelldemo.com/",
      runsUrl: "https://app.fixwelldemo.com/runs?skill=sample",
    });
  });

  it("leaves absent and null fields out", () => {
    expect(findSkill(catalog, "sample-payouts")).toStrictEqual({
      slug: "sample-payouts",
      title: "Payouts in test mode",
      status: "planned",
      project: "ops-app",
    });
  });

  it("maps every field of a live entry", () => {
    expect(findSkill(catalog, "sample-rls")).toMatchObject({
      status: "live",
      url: "https://app.fixwelldemo.com/demo/rls",
      runsUrl: "https://app.fixwelldemo.com/demo/runs?skill=sample-rls",
      summary: expect.stringContaining("Two demo companies"),
      try: "Log in as each demo company and compare the job lists.",
    });
  });

  it("is plain JSON", () => {
    expect(JSON.parse(JSON.stringify(catalog))).toStrictEqual(catalog);
  });

  it("finds nothing for unknown names", () => {
    expect(findSkill(catalog, "nope")).toBeUndefined();
    expect(findProject(catalog, "nope")).toBeUndefined();
  });

  it("rejects a project that is not the repository it came from", () => {
    expect(failure([inline("x", "one", "y", "y.yml")])).toBe(
      'Invalid showcase.yml in y.yml:\n  - project: is "x" but the repository is "y"',
    );
  });

  it("rejects a slug used by two projects, on the later file", () => {
    expect(failure([inline("zeta", "same"), inline("alpha", "same")])).toBe(
      'Invalid showcase.yml in alpha.yml:\n  - entries[0].skill: "same" is already used by zeta',
    );
  });

  it("rejects two files with the same project", () => {
    expect(
      failure([
        inline("sample", "one"),
        inline("sample", "two", "sample", "copy.yml"),
      ]),
    ).toBe(
      'Invalid showcase.yml in copy.yml:\n  - project: "sample" is already declared by sample.yml',
    );
  });

  const withRuns = (runs: string): ShowcaseSourceFile => ({
    origin: "sample.yml",
    expectedProject: "sample",
    text: `project: sample\nentries:\n  - skill: sample\n    title: Sample feature\n    status: planned\n    runs: ${runs}\n`,
  });
  const RUNS_PROBLEM =
    "Invalid showcase.yml in sample.yml:\n  - entries[0].runs: host must be fixwelldemo.com or a subdomain of it";

  it("rejects the fixture with a runs endpoint elsewhere", () => {
    const text = readFileSync(
      new URL(
        "../fixtures/showcase/invalid/runs-foreign-host.yml",
        import.meta.url,
      ),
      "utf8",
    );
    expect(
      failure([{ origin: "sample.yml", expectedProject: "sample", text }]),
    ).toBe(RUNS_PROBLEM);
  });

  it.each([
    "https://example.com/x",
    "https://fixwelldemo.com.evil.example/x",
    "https://notfixwelldemo.com/x",
    // The content security policy only allows the default port.
    "https://app.fixwelldemo.com:8443/x",
    // The published pattern is literal: lower case and no port.
    "https://a.b.FixwellDemo.com:443/runs",
  ])("rejects the runs endpoint %s", (runs) => {
    expect(failure([withRuns(runs)])).toBe(RUNS_PROBLEM);
  });

  it.each([
    "https://fixwelldemo.com/runs",
    "https://app.fixwelldemo.com/runs",
    "https://a.b.fixwelldemo.com/runs?skill=sample#top",
  ])("accepts the runs endpoint %s", (runs) => {
    expect(() => buildCatalog([withRuns(runs)], ORG)).not.toThrow();
  });

  it("reports every bad file at once", () => {
    const bad = (name: string) => ({
      origin: `${name}.yml`,
      expectedProject: name,
      text: "project: [\n",
    });
    const message = failure([bad("one"), inline("fine", "ok"), bad("two")]);
    expect(message).toContain("Invalid showcase.yml in one.yml:");
    expect(message).toContain("\n\nInvalid showcase.yml in two.yml:");
  });

  it.each(["", "-a", "a-", "a/b", "a.b", "a".repeat(40)])(
    "rejects the organization %j",
    (org) => {
      expect(() => buildCatalog([], org)).toThrow(/organization/);
    },
  );
});
