import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { MAX_RUNS, MAX_TEXT, readRuns } from "@/lib/runs/read";
import { runsResponseSchema } from "@/lib/runs/schema";

const run = {
  at: "2026-12-24T10:15:00Z",
  input: "An inquiry",
  output: "A category",
  duration_ms: 420,
  result: "ok",
};

const inputOf = (input: string) =>
  readRuns({ runs: [{ ...run, input }] })[0]?.input;

describe("readRuns", () => {
  it("maps a valid run and drops unknown keys", () => {
    expect(readRuns({ runs: [{ ...run, secret: "x" }] })).toStrictEqual([
      {
        at: run.at,
        atMs: Date.parse(run.at),
        input: "An inquiry",
        output: "A category",
        durationMs: 420,
        result: "ok",
      },
    ]);
  });

  it.each<[string, unknown]>([
    ["null", null],
    ["undefined", undefined],
    ["a number", 3],
    ["a string", "runs"],
    ["an array", [run]],
    ["no runs", {}],
    ["runs as a string", { runs: "x" }],
    ["runs as an object", { runs: { 0: run } }],
    ["junk items", { runs: [null, 1, "x", []] }],
    ["nested arrays", { runs: [[[run]]] }],
  ])("returns nothing for %s", (_name, data) => {
    expect(readRuns(data)).toEqual([]);
  });

  it("looks only at the first 50 items", () => {
    const runs = Array.from({ length: 60 }, (_, i) => ({
      ...run,
      input: `${i}`,
    }));
    expect(MAX_RUNS).toBe(50);
    expect(readRuns({ runs }).map((row) => row.input)).toEqual(
      runs.slice(0, 50).map((item) => item.input),
    );
    const broken = Array.from({ length: 50 }, () => null);
    expect(readRuns({ runs: [...broken, run] })).toEqual([]);
  });

  it.each<[string, object]>([
    ["at is missing", { at: undefined }],
    ["at is a number", { at: 0 }],
    ["at is words", { at: "yesterday" }],
    ["at has no offset", { at: "2026-12-24T10:15:00" }],
    ["at is a date only", { at: "2026-12-24" }],
    ["at does not exist", { at: "2026-13-41T10:15:00Z" }],
    ["at is 30 February", { at: "2026-02-30T10:15:00Z" }],
    ["at is 29 February in a common year", { at: "2026-02-29T10:15:00Z" }],
    ["at is hour 24", { at: "2026-12-24T24:00:00Z" }],
    ["at is minute 60", { at: "2026-12-24T10:60:00Z" }],
    ["at has no seconds", { at: "2026-12-24T10:15Z" }],
    ["at has an impossible offset", { at: "2026-12-24T10:15:00+24:00" }],
    ["at is too long", { at: `2026-12-24T10:15:00.${"0".repeat(30)}Z` }],
    ["input is a number", { input: 42 }],
    ["output is missing", { output: undefined }],
    ["duration is negative", { duration_ms: -1 }],
    ["duration is fractional", { duration_ms: 1.5 }],
    ["duration is unsafe", { duration_ms: 2 ** 53 }],
    ["duration is a string", { duration_ms: "1" }],
    ["result is unknown", { result: "maybe" }],
  ])("skips a run when %s", (_name, change) => {
    const rows = readRuns({ runs: [{ ...run, ...change }, run] });
    expect(rows).toHaveLength(1);
    expect(rows[0]?.input).toBe("An inquiry");
  });

  it.each([
    "2026-12-24T10:15:00Z",
    "2026-12-24T10:15:00+02:00",
    "2026-12-24T10:15:00.123-05:30",
  ])("accepts the time %s", (at) => {
    expect(readRuns({ runs: [{ ...run, at }] })).toHaveLength(1);
  });

  it("replaces control characters and collapses whitespace", () => {
    expect(inputOf("  a\u0000b\u202Ec\u2028d\u2029e\n\n\tf   g  ")).toBe(
      "a b c d e f g",
    );
  });

  it("cuts long text by code point and marks the cut", () => {
    expect(MAX_TEXT).toBe(500);
    expect(inputOf("x".repeat(500))).toBe("x".repeat(500));
    expect(inputOf("x".repeat(501))).toBe(`${"x".repeat(500)}…`);
    expect(inputOf("𝒜".repeat(501))).toBe(`${"𝒜".repeat(500)}…`);
  });

  it("agrees with the published schema on valid data", () => {
    const data: unknown = JSON.parse(
      readFileSync(
        new URL("../fixtures/runs/ok.json", import.meta.url),
        "utf8",
      ),
    );
    const parsed = runsResponseSchema.parse(data);
    expect(readRuns(data)).toHaveLength(parsed.runs.length);
    expect(parsed.runs).toHaveLength(8);
  });
});
