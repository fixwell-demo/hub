import { describe, expect, it } from "vitest";
import { showcaseFileSchema } from "@/lib/showcase/schema";

const planned = {
  skill: "sample",
  title: "Sample feature",
  status: "planned",
};

const live = {
  ...planned,
  status: "live",
  url: "https://app.fixwelldemo.com/demo",
  try: "Open the page and look.",
  source: "src/",
};

function accepts(entry: object): boolean {
  return showcaseFileSchema.safeParse({ project: "sample", entries: [entry] })
    .success;
}

describe("showcaseFileSchema", () => {
  it("accepts a planned entry whose fields are all null", () => {
    const nulls = {
      summary: null,
      url: null,
      try: null,
      source: null,
      tests: null,
      runs: null,
    };
    expect(accepts({ ...planned, ...nulls })).toBe(true);
  });

  it("accepts a planned entry without the optional keys", () => {
    expect(accepts(planned)).toBe(true);
  });

  it("accepts a live entry with and without the optional keys", () => {
    expect(accepts(live)).toBe(true);
    expect(accepts({ ...live, summary: null, tests: null, runs: null })).toBe(
      true,
    );
  });

  it.each(["app/(board)/[company]/page.tsx", "packages/@scope/a+b", ".github"])(
    "accepts the path %s",
    (source) => {
      expect(accepts({ ...live, source })).toBe(true);
    },
  );

  it.each(["url", "try", "source"])("does not let a live %s be null", (key) => {
    expect(accepts({ ...live, [key]: null })).toBe(false);
  });

  it("allows newlines in summary and try but not in the title", () => {
    expect(accepts({ ...live, summary: "a\nb", try: "Open it.\nLook." })).toBe(
      true,
    );
    expect(accepts({ ...live, title: "one\ntwo" })).toBe(false);
    expect(accepts({ ...live, summary: "bell\u0007" })).toBe(false);
  });

  it.each([
    "https://localhost/",
    "https://app.fixwelldemo.com/a\u0000b",
    "https://",
    "HTTPS://app.fixwelldemo.com/",
  ])("rejects the url %j", (url) => {
    expect(accepts({ ...live, url })).toBe(false);
  });
});
