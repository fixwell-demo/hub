import { describe, expect, it } from "vitest";
import { orderProjects, projectInfo } from "@/lib/projects";

describe("projectInfo", () => {
  it("describes a known project", () => {
    expect(projectInfo("ops-app")).toEqual({
      label: "Operations app",
      description: "Back-office app for inquiries, jobs, deposits and payouts.",
    });
  });

  it.each(["mystery", "constructor", "__proto__"])(
    "falls back to the name for %s",
    (name) => {
      expect(projectInfo(name)).toEqual({ label: name, description: "" });
    },
  );
});

describe("orderProjects", () => {
  it("puts known projects in display order and unknown ones after, by name", () => {
    const input = [
      "zeta",
      "hub",
      "ai-desk",
      "alpha",
      "website",
      "infra",
      "ops-app",
    ].map((name) => ({ name }));

    expect(orderProjects(input).map(({ name }) => name)).toEqual([
      "website",
      "ops-app",
      "ai-desk",
      "infra",
      "hub",
      "alpha",
      "zeta",
    ]);
    expect(input[0]?.name).toBe("zeta");
  });
});
