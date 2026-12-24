import { describe, expect, it } from "vitest";
import { catalogBuiltAt } from "@/lib/build-env";

const NOW = new Date("2026-12-24T11:00:00Z");

describe("catalogBuiltAt", () => {
  it.each([undefined, ""])("takes the clock when given %j", (value) => {
    expect(catalogBuiltAt(value, NOW)).toBe("2026-12-24T11:00:00.000Z");
  });

  it.each([
    "2026-01-02T03:04:05.000Z",
    "2026-01-02T03:04:05Z",
    "2026-01-02T03:04+02:00",
  ])("keeps %s", (value) => {
    expect(catalogBuiltAt(value, NOW)).toBe(value);
  });

  it.each([
    "yesterday",
    "1",
    "2026-01-02",
    "2026-01-02T03:04:05",
    "2026-13-01T00:00:00Z",
    "Fri, 02 Jan 2026 03:04:05 GMT",
  ])("rejects %j", (value) => {
    expect(() => catalogBuiltAt(value, NOW)).toThrow(
      `CATALOG_BUILT_AT must be an ISO 8601 date-time, got "${value}"`,
    );
  });

  it("shows no more than 40 characters of a bad value", () => {
    expect(() => catalogBuiltAt("x".repeat(100), NOW)).toThrow(
      new RegExp(`got "x{40}"$`),
    );
  });
});
