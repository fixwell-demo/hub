import { describe, expect, it } from "vitest";
import { filterProjects, type StatusFilter } from "@/lib/filter";
import type { Project, Skill } from "@/lib/showcase/catalog";

function project(
  name: string,
  skills: Array<[string, string, Skill["status"]]>,
) {
  return {
    name,
    repoUrl: `https://github.com/fixwell-demo/${name}`,
    skills: skills.map(([slug, title, status]) => ({
      slug,
      title,
      status,
      project: name,
    })),
  };
}

const projects: Project[] = [
  project("ops-app", [
    ["sample-rls", "Row-level security", "live"],
    ["sample-payouts", "Payouts in test mode", "planned"],
  ]),
  project("ai-desk", [["sample-triage", "Inquiry triage", "live"]]),
  project("infra", [["sample-backups", "Nightly backups", "planned"]]),
];

function slugs(query: string, status: StatusFilter = "all"): string[] {
  return filterProjects(projects, { query, status }).flatMap(({ skills }) =>
    skills.map(({ slug }) => slug),
  );
}

describe("filterProjects", () => {
  it("returns the input unchanged without a query or status", () => {
    expect(filterProjects(projects, { query: "  ", status: "all" })).toBe(
      projects,
    );
  });

  it("requires every term, each in any field", () => {
    expect(slugs("row security")).toEqual(["sample-rls"]);
    expect(slugs("ops rls")).toEqual(["sample-rls"]);
    expect(slugs("row triage")).toEqual([]);
  });

  it("ignores case", () => {
    expect(slugs("INQUIRY Triage")).toEqual(["sample-triage"]);
  });

  it("matches the slug, the project name and the project label", () => {
    expect(slugs("sample-backups")).toEqual(["sample-backups"]);
    expect(slugs("ai-desk")).toEqual(["sample-triage"]);
    expect(slugs("infrastructure")).toEqual(["sample-backups"]);
    expect(slugs("operations")).toEqual(["sample-rls", "sample-payouts"]);
  });

  it("filters by status, with and without a query", () => {
    expect(slugs("", "live")).toEqual(["sample-rls", "sample-triage"]);
    expect(slugs("", "planned")).toEqual(["sample-payouts", "sample-backups"]);
    expect(slugs("payouts", "live")).toEqual([]);
  });

  it("drops empty projects, keeps the order and leaves the input alone", () => {
    const result = filterProjects(projects, { query: "", status: "live" });

    expect(result.map(({ name }) => name)).toEqual(["ops-app", "ai-desk"]);
    expect(projects[0]?.skills).toHaveLength(2);
  });

  it("uses only the first 100 characters of the query", () => {
    const padded = "triage".padEnd(100, " ");
    expect(slugs(`${padded}nothing`)).toEqual(["sample-triage"]);
    expect(slugs(`${padded.slice(0, 93)}nothing`)).toEqual([]);
  });
});
