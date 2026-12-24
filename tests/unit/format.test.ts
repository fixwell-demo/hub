import { describe, expect, it } from "vitest";
import { formatDuration } from "@/lib/format";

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
