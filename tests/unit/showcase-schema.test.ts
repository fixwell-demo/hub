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
    "https://localhost./x",
    "https://127.0.0.1/",
    "https://169.254.169.254/x",
    "https://[::1]/",
    "https://\\evil.example/",
    "https://app.fixwelldemo.com\\@evil.example/",
    "https://app.fixwelldemo.com/\u202Ex",
    "https://app.fixwelldemo.com/\u0085",
    "https://b\u00fccher.example/",
  ])("rejects the url %j", (url) => {
    expect(accepts({ ...live, url })).toBe(false);
  });

  it.each([
    "https://app.fixwelldemo.com",
    "https://app.fixwelldemo.com:8443/demo/runs?skill=sample&n=5#top",
    "https://xn--bcher-kva.example/caf\u00e9",
  ])("accepts the url %j", (url) => {
    expect(accepts({ ...live, url })).toBe(true);
  });

  it.each([
    "abc\u202Edef",
    "abc\u0085",
    "abc\u007f",
    "abc\u200Bdef",
    "a\u2028b",
  ])("rejects invisible characters in the title %j", (title) => {
    expect(accepts({ ...live, title })).toBe(false);
    expect(accepts({ ...live, summary: title })).toBe(false);
  });
});
