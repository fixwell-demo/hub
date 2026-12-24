import { describe, expect, it } from "vitest";
import { formatDuration, formatUtc } from "@/lib/format";

describe("formatDuration", () => {
  it.each([
    [0, "0 ms"],
    [85, "85 ms"],
    [999, "999 ms"],
    [1000, "1 s"],
    [1200, "1.2 s"],
    [2000, "2 s"],
    [59_900, "59.9 s"],
    [59_999, "1 min 0 s"],
    [60_000, "1 min 0 s"],
    [125_000, "2 min 5 s"],
  ])("formats %i ms as %j", (ms, expected) => {
    expect(formatDuration(ms)).toBe(expected);
  });
});

describe("formatUtc", () => {
  it.each([
    ["2026-12-24T11:00:00.000Z", "24 Dec 2026, 11:00 UTC"],
    ["2027-09-05T00:07:59.999Z", "5 Sep 2027, 00:07 UTC"],
    ["2027-01-01T01:30:00+02:00", "31 Dec 2026, 23:30 UTC"],
  ])("formats %s as %j", (iso, expected) => {
    expect(formatUtc(iso)).toBe(expected);
  });

  it.each(["", "yesterday", "2026-13-01T00:00:00Z"])(
    "returns %j, not a date, as it is",
    (value) => {
      expect(formatUtc(value)).toBe(value);
    },
  );
});
