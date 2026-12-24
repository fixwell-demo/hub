import { describe, expect, it } from "vitest";
import { runsResponseSchema } from "@/lib/runs/schema";

const run = {
  at: "2026-12-24T10:15:00+02:00",
  input: "An inquiry",
  output: "A category",
  duration_ms: 420,
  result: "ok",
};

function accepts(value: unknown): boolean {
  return runsResponseSchema.safeParse(value).success;
}

describe("runsResponseSchema", () => {
  it("accepts a response, with and without the skill", () => {
    expect(accepts({ skill: "sample", runs: [run] })).toBe(true);
    expect(accepts({ runs: [] })).toBe(true);
    expect(accepts({ runs: [{ ...run, at: "2026-12-24T10:15:00Z" }] })).toBe(
      true,
    );
  });

  it("strips unknown keys", () => {
    expect(
      runsResponseSchema.parse({ extra: 1, runs: [{ ...run, secret: "x" }] }),
    ).toStrictEqual({ runs: [run] });
  });

  it.each<[string, unknown]>([
    ["missing runs", { skill: "sample" }],
    ["51 runs", { runs: Array.from({ length: 51 }, () => run) }],
    ["negative duration", { runs: [{ ...run, duration_ms: -1 }] }],
    ["fractional duration", { runs: [{ ...run, duration_ms: 1.5 }] }],
    ["bad date", { runs: [{ ...run, at: "yesterday" }] }],
    ["date without offset", { runs: [{ ...run, at: "2026-12-24T10:15:00" }] }],
    ["unknown result", { runs: [{ ...run, result: "maybe" }] }],
    ["long input", { runs: [{ ...run, input: "x".repeat(501) }] }],
    ["a non-object", "runs"],
    ["a bare array", [run]],
  ])("rejects %s", (_name, value) => {
    expect(accepts(value)).toBe(false);
  });
});
