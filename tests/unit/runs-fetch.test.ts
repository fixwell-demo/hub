import { describe, expect, it, vi } from "vitest";
import { fetchRuns } from "@/lib/runs/fetch";

const URL_OK = "https://app.fixwelldemo.com/demo/runs?skill=sample";
const run = {
  at: "2026-12-24T10:15:00Z",
  input: "An inquiry",
  output: "A category",
  duration_ms: 420,
  result: "ok",
};
const body = JSON.stringify({ runs: [run] });
const unavailable = { status: "unavailable" };

function respond(
  content: string,
  {
    status = 200,
    headers = {},
  }: { status?: number; headers?: Record<string, string> } = {},
) {
  return vi.fn<typeof fetch>(
    async () =>
      new Response(content, {
        status,
        headers: { "content-type": "application/json", ...headers },
      }),
  );
}

describe("fetchRuns", () => {
  it("returns the runs and sends a request without credentials", async () => {
    const stub = respond(body);
    const result = await fetchRuns(URL_OK, { fetch: stub });

    expect(result).toMatchObject({
      status: "ok",
      runs: [{ input: "An inquiry", durationMs: 420 }],
    });
    expect(stub).toHaveBeenCalledExactlyOnceWith(URL_OK, {
      method: "GET",
      credentials: "omit",
      mode: "cors",
      cache: "no-store",
      redirect: "error",
      referrerPolicy: "no-referrer",
      headers: { Accept: "application/json" },
      signal: expect.any(AbortSignal),
    });
  });

  it.each([
    "application/json; charset=utf-8",
    "application/problem+json",
    "Application/JSON",
  ])("accepts the content type %s", async (type) => {
    const stub = respond(body, { headers: { "content-type": type } });
    expect((await fetchRuns(URL_OK, { fetch: stub })).status).toBe("ok");
  });

  it.each([
    "http://app.fixwelldemo.com/runs",
    "https://example.com/runs",
    "https://fixwelldemo.com.evil.example/x",
    "https://notfixwelldemo.com/x",
    "https://app.fixwelldemo.com:8443/x",
    "/runs",
    "not a url",
  ])("refuses %s without a request", async (url) => {
    const stub = respond(body);
    expect(await fetchRuns(url, { fetch: stub })).toEqual(unavailable);
    expect(stub).not.toHaveBeenCalled();
  });

  it("is unavailable when the request fails", async () => {
    const stub = vi.fn<typeof fetch>(async () => {
      throw new TypeError("Failed to fetch");
    });
    expect(await fetchRuns(URL_OK, { fetch: stub })).toEqual(unavailable);
  });

  it.each([404, 500])("is unavailable on status %i", async (status) => {
    const stub = respond(body, { status });
    expect(await fetchRuns(URL_OK, { fetch: stub })).toEqual(unavailable);
  });

  it.each<[string, ReturnType<typeof respond>]>([
    ["HTML", respond(body, { headers: { "content-type": "text/html" } })],
    ["invalid JSON", respond("not json")],
    ["no usable run", respond('{"runs":[]}')],
    [
      "a declared length over the cap",
      respond(body, { headers: { "content-length": "262145" } }),
    ],
    ["a body over the cap", respond(`${body}${" ".repeat(262_144)}`)],
  ])("is unavailable for %s", async (_name, stub) => {
    expect(await fetchRuns(URL_OK, { fetch: stub })).toEqual(unavailable);
  });

  it("measures the body in bytes", async () => {
    const content = JSON.stringify({
      runs: [{ ...run, input: "é".repeat(100) }],
    });
    const result = await fetchRuns(URL_OK, {
      fetch: respond(content),
      maxBytes: content.length,
    });
    expect(result).toEqual(unavailable);
  });

  it("gives up after the timeout", async () => {
    const stub = vi.fn<typeof fetch>(
      (_url, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () =>
            reject(init.signal?.reason),
          );
        }),
    );
    expect(await fetchRuns(URL_OK, { fetch: stub, timeoutMs: 20 })).toEqual(
      unavailable,
    );
  });
});
