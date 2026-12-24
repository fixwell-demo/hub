import { describe, expect, it } from "vitest";
import { buildCsp, securityHeaders } from "@/lib/security-headers";

function directives(csp: string): Map<string, string[]> {
  return new Map(
    csp.split(";").map((part) => {
      const [name = "", ...values] = part.trim().split(" ");
      return [name, values];
    }),
  );
}

function headerMap(isDev: boolean): Map<string, string> {
  return new Map(
    securityHeaders({ isDev }).map(({ key, value }) => [key, value]),
  );
}

describe("buildCsp", () => {
  const prod = buildCsp({ isDev: false });
  const dev = buildCsp({ isDev: true });

  it("allows same-origin and inline scripts only, and no eval, in production", () => {
    expect(directives(prod).get("script-src")).toEqual([
      "'self'",
      "'unsafe-inline'",
    ]);
    expect(prod).not.toContain("unsafe-eval");
  });

  it("keeps styles and the fallback same-origin in production", () => {
    expect(directives(prod).get("style-src")).toEqual(["'self'"]);
    expect(directives(prod).get("default-src")).toEqual(["'self'"]);
  });

  it.each([
    ["production", prod],
    ["development", dev],
  ])("allows connections to the lab's domain only, in %s", (_mode, csp) => {
    expect(directives(csp).get("connect-src")).toEqual([
      "'self'",
      "https://fixwelldemo.com",
      "https://*.fixwelldemo.com",
    ]);
  });

  it("locks down framing, plugins and the base URL in production", () => {
    expect(prod).toContain("frame-ancestors 'none'");
    expect(prod).toContain("object-src 'none'");
    expect(prod).toContain("base-uri 'self'");
  });

  it("relaxes only what the dev server needs", () => {
    expect(directives(dev).get("script-src")).toEqual([
      "'self'",
      "'unsafe-inline'",
      "'unsafe-eval'",
    ]);
    expect(directives(dev).get("style-src")).toEqual([
      "'self'",
      "'unsafe-inline'",
    ]);
  });

  // Safari applies the directive to loopback too, which breaks the container over http.
  it("does not upgrade requests, so the image also works over plain http", () => {
    expect(prod).not.toContain("upgrade-insecure-requests");
  });

  it("is a single line without double spaces", () => {
    for (const csp of [prod, dev]) {
      expect(csp).not.toMatch(/[\r\n]| {2}/);
    }
  });
});

describe("securityHeaders", () => {
  it("sends the no-index, nosniff and HSTS headers in production", () => {
    const headers = headerMap(false);
    expect(headers.get("Content-Security-Policy")).toBe(
      buildCsp({ isDev: false }),
    );
    expect(headers.get("X-Robots-Tag")).toBe("noindex, nofollow, noarchive");
    expect(headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(headers.get("Strict-Transport-Security")).toBe(
      "max-age=63072000; includeSubDomains",
    );
  });

  it("omits HSTS in development", () => {
    expect(headerMap(true).has("Strict-Transport-Security")).toBe(false);
  });

  it.each([true, false])("has no duplicate keys (isDev: %s)", (isDev) => {
    const keys = securityHeaders({ isDev }).map(({ key }) => key.toLowerCase());
    expect(new Set(keys).size).toBe(keys.length);
  });
});
