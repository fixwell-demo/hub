import { existsSync, mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { readdir, readFile, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  fetchShowcaseFiles,
  writeShowcaseDir,
} from "../../scripts/fetch-showcase.mjs";

const TOKEN = "test-token-not-real";
const API = "https://api.github.com";
const LIST = `${API}/orgs/fixwell-demo/repos?type=public&per_page=100`;
const PAGE_2 = `${API}/organizations/1/repos?type=public&per_page=100&page=2`;

const repo = (name: string, extra: object = {}) => ({
  name,
  default_branch: "main",
  archived: false,
  fork: false,
  private: false,
  ...extra,
});
const list = (repos: unknown, next?: string) =>
  new Response(JSON.stringify(repos), {
    headers: next ? { link: `<${next}>; rel="next"` } : {},
  });
const file = (name: string, ref = "main") =>
  `${API}/repos/fixwell-demo/${name}/contents/showcase.yml?ref=${ref}`;

type Routes = Record<string, () => Response>;

function stub(routes: Routes) {
  const calls: { url: string; init: RequestInit }[] = [];
  const logs: string[] = [];
  const fetch = async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    calls.push({ url, init: init ?? {} });
    return routes[url]?.() ?? new Response("not found", { status: 404 });
  };
  const options = {
    org: "fixwell-demo",
    token: TOKEN,
    fetch,
    log: (line: string) => void logs.push(line),
  };
  return { calls, logs, options };
}

async function failure(promise: Promise<unknown>): Promise<string> {
  const error: unknown = await promise.then(
    () => new Error("expected a failure"),
    (reason: unknown) => reason,
  );
  return error instanceof Error
    ? `${error.message}\n${String(error.cause ?? "")}`
    : String(error);
}

describe("fetchShowcaseFiles", () => {
  it("reads every page and returns the files sorted by name", async () => {
    const { calls, logs, options } = stub({
      [LIST]: () => list([repo("website")], PAGE_2),
      [PAGE_2]: () => list([repo("ai-desk", { default_branch: "trunk/v2" })]),
      [file("website")]: () => new Response("project: website\n"),
      [file("ai-desk", "trunk%2Fv2")]: () => new Response("project: ai-desk\n"),
    });

    const result = await fetchShowcaseFiles(options);

    expect(result).toEqual({
      files: [
        { name: "ai-desk", text: "project: ai-desk\n" },
        { name: "website", text: "project: website\n" },
      ],
      skipped: [],
    });
    expect(calls).toHaveLength(4);
    expect(logs).toContain("read website (17 bytes)");
  });

  it("asks the API for the raw file of the default branch", async () => {
    const { calls, options } = stub({
      [LIST]: () => list([repo("website", { default_branch: "release/1.x" })]),
      [file("website", "release%2F1.x")]: () => new Response("x"),
    });

    const { files } = await fetchShowcaseFiles(options);

    expect(files).toEqual([{ name: "website", text: "x" }]);
    const headers = new Headers(calls[1]?.init.headers);
    expect(headers.get("accept")).toBe("application/vnd.github.raw+json");
    expect(headers.get("x-github-api-version")).toBe("2026-03-10");
  });

  it("sends the token with every request, all of them to the API, and follows no redirect", async () => {
    const { calls, options } = stub({
      [LIST]: () => list([repo("website")], PAGE_2),
      [PAGE_2]: () => list([repo("ai-desk")]),
      [file("website")]: () => new Response("x"),
    });

    await fetchShowcaseFiles(options);

    expect(calls).toHaveLength(4);
    for (const { url, init } of calls) {
      expect(url.startsWith(`${API}/`)).toBe(true);
      const headers = new Headers(init.headers);
      expect(headers.get("authorization")).toBe(`Bearer ${TOKEN}`);
      expect(headers.get("user-agent")).toBe("fixwell-hub-build");
      expect(init.redirect).toBe("error");
      expect(init.signal).toBeInstanceOf(AbortSignal);
      expect(url).not.toContain(TOKEN);
    }
    expect(new Headers(calls[0]?.init.headers).get("accept")).toBe(
      "application/vnd.github+json",
    );
  });

  it("sends no authorization without a token", async () => {
    const { calls, options } = stub({ [LIST]: () => list([]) });

    await fetchShowcaseFiles({ ...options, token: "" });

    expect(new Headers(calls[0]?.init.headers).has("authorization")).toBe(
      false,
    );
  });

  it("skips repositories that are not to be read, saying why", async () => {
    const { calls, logs, options } = stub({
      [LIST]: () =>
        list([
          repo("old", { archived: true }),
          repo("copy", { fork: true }),
          repo("hidden", { private: true }),
          repo(".github"),
          repo("Bad_Name"),
          repo("odd", { default_branch: "a/../b" }),
          repo("query", { default_branch: "a?b" }),
          repo("empty"),
        ]),
    });

    const { files, skipped } = await fetchShowcaseFiles(options);

    expect(files).toEqual([]);
    expect(skipped).toEqual([
      { repo: "old", reason: "archived" },
      { repo: "copy", reason: "fork" },
      { repo: "hidden", reason: "private" },
      { repo: ".github", reason: "name is not a slug" },
      { repo: "Bad_Name", reason: "name is not a slug" },
      { repo: "odd", reason: "unusable default branch name" },
      { repo: "query", reason: "unusable default branch name" },
      { repo: "empty", reason: "no showcase.yml" },
    ]);
    expect(calls.map(({ url }) => url)).toEqual([LIST, file("empty")]);
    expect(logs).toContain("skipped .github: name is not a slug");
  });

  it.each(["", "-a", "a/b", "a.b", "a".repeat(40)])(
    "rejects the organization %j before any request",
    async (org) => {
      const { calls, options } = stub({});
      await expect(fetchShowcaseFiles({ ...options, org })).rejects.toThrow(
        /organization/,
      );
      expect(calls).toEqual([]);
    },
  );

  it.each<[string, Routes, RegExp]>([
    [
      "an error listing",
      { [LIST]: () => new Response(TOKEN, { status: 500 }) },
      /500/,
    ],
    [
      "the primary rate limit",
      {
        [LIST]: () =>
          new Response("{}", {
            status: 403,
            headers: { "x-ratelimit-remaining": "0" },
          }),
      },
      /403.*rate limit/,
    ],
    [
      "a secondary rate limit",
      {
        [LIST]: () =>
          new Response(
            '{"message":"You have exceeded a secondary rate limit"}',
            {
              status: 403,
            },
          ),
      },
      /403.*rate limit/,
    ],
    [
      "an unexpected list",
      { [LIST]: () => list({ message: "hello" }) },
      /unexpected/i,
    ],
    [
      "a next page on another host",
      { [LIST]: () => list([], "https://example.com/page2") },
      /another host/,
    ],
    [
      "an error reading a file",
      {
        [LIST]: () => list([repo("website")]),
        [file("website")]: () => new Response("boom", { status: 500 }),
      },
      /website.*500/,
    ],
    [
      "a rate limit reading a file",
      {
        [LIST]: () => list([repo("website")]),
        [file("website")]: () =>
          new Response("{}", {
            status: 429,
            headers: { "retry-after": "60" },
          }),
      },
      /website.*429.*rate limit/,
    ],
    [
      "a file over 64 KiB",
      {
        [LIST]: () => list([repo("website")]),
        [file("website")]: () => new Response("x".repeat(64 * 1024 + 1)),
      },
      /website.*64 KiB/,
    ],
  ])("fails on %s without showing the token", async (_, routes, expected) => {
    const { logs, options } = stub(routes);

    const message = await failure(fetchShowcaseFiles(options));

    expect(message).toMatch(expected);
    expect([message, ...logs].join("\n")).not.toContain(TOKEN);
  });

  it("accepts a file of exactly 64 KiB", async () => {
    const { options } = stub({
      [LIST]: () => list([repo("website")]),
      [file("website")]: () => new Response("x".repeat(64 * 1024)),
    });
    const { files } = await fetchShowcaseFiles(options);
    expect(files[0]?.text).toHaveLength(64 * 1024);
  });

  it("gives up after 5 pages rather than leaving repositories out", async () => {
    const { calls, options } = stub({
      [LIST]: () => list([], LIST),
    });
    await expect(fetchShowcaseFiles(options)).rejects.toThrow(/5 pages/);
    expect(calls).toHaveLength(5);
  });

  it("does not repeat what a failed request said", async () => {
    const { options } = stub({});
    const fetch = async () => {
      throw new TypeError(`"Bearer ${TOKEN}" is an invalid header value`);
    };
    const message = await failure(fetchShowcaseFiles({ ...options, fetch }));
    expect(message).toMatch(/request to .* failed/);
    expect(message).not.toContain(TOKEN);
  });

  it("rejects a token that cannot be a header, without showing it", async () => {
    const { calls, options } = stub({});
    const message = await failure(
      fetchShowcaseFiles({ ...options, token: `${TOKEN}\nx` }),
    );
    expect(message).toMatch(/GITHUB_TOKEN/);
    expect(message).not.toContain(TOKEN);
    expect(calls).toEqual([]);
  });
});

describe("writeShowcaseDir", () => {
  let root: string;
  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), "showcase-"));
  });
  afterEach(() => rmSync(root, { recursive: true, force: true }));

  const files = [{ name: "website", text: "project: website\n" }];

  it("creates the directory and replaces what was written before", async () => {
    await writeShowcaseDir(".showcase", [{ name: "old", text: "" }], { root });
    await writeShowcaseDir(".showcase", files, { root });

    expect(await readdir(join(root, ".showcase"))).toEqual(["website.yml"]);
    expect(await readFile(join(root, ".showcase/website.yml"), "utf8")).toBe(
      "project: website\n",
    );
  });

  it("refuses a directory that holds anything but *.yml files", async () => {
    mkdirSync(join(root, "docs"));
    await writeFile(join(root, "docs/notes.md"), "keep");
    mkdirSync(join(root, "nested/inner.yml"), { recursive: true });

    for (const dir of ["docs", "nested"]) {
      await expect(writeShowcaseDir(dir, files, { root })).rejects.toThrow(
        /refusing/i,
      );
    }
    expect(await readFile(join(root, "docs/notes.md"), "utf8")).toBe("keep");
  });

  it.each([
    ".",
    "..",
    "../elsewhere",
    "fixtures",
    "Fixtures/showcase",
    "tests/x",
    "app",
    "lib",
    ".github/workflows",
  ])("refuses %s", async (dir) => {
    await expect(writeShowcaseDir(dir, files, { root })).rejects.toThrow(
      /refusing/i,
    );
  });

  it("refuses a link that leads out of the project", async () => {
    const outside = mkdtempSync(join(tmpdir(), "outside-"));
    await symlink(outside, join(root, "link"));

    for (const dir of ["link", "link/sub"]) {
      await expect(writeShowcaseDir(dir, files, { root })).rejects.toThrow(
        /refusing/i,
      );
    }
    expect(await readdir(outside)).toEqual([]);
    rmSync(outside, { recursive: true, force: true });
  });

  it("refuses a name that is not a slug", async () => {
    await expect(
      writeShowcaseDir(".showcase", [{ name: "../x", text: "" }], { root }),
    ).rejects.toThrow(/slug/);
    expect(existsSync(join(root, "x.yml"))).toBe(false);
  });

  it("is limited to the project when no root is given", async () => {
    await expect(writeShowcaseDir(root, files)).rejects.toThrow(/refusing/i);
  });
});
