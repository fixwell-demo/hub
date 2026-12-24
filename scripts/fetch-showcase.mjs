// Downloads the showcase.yml of every public repository of a GitHub organization,
// for `next build` to read. It does not parse them: the build does.
import {
  lstat,
  mkdir,
  readdir,
  realpath,
  rm,
  writeFile,
} from "node:fs/promises";
import { realpathSync } from "node:fs";
import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const ORG_PATTERN = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?$/;
const SLUG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const BRANCH_PATTERN = /^[A-Za-z0-9._/-]{1,100}$/;
const API_VERSION = "2026-03-10";
const USER_AGENT = "fixwell-hub-build";
const MAX_PAGES = 5;
const MAX_BYTES = 64 * 1024;
// All hold source files; some would pass for output because they are all *.yml.
const PROTECTED = [".git", ".github", "app", "fixtures", "lib", "tests"];

/**
 * @typedef {{ name: string, text: string }} ShowcaseText
 * @typedef {{ repo: string, reason: string }} Skipped
 * @typedef {(input: string, init?: RequestInit) => Promise<Response>} Fetch
 * @typedef {{ name: string, default_branch: string, archived: boolean, fork: boolean, private: boolean }} Repository
 */

/**
 * @param {Fetch} fetch
 * @param {string} url
 * @param {Record<string, string>} headers
 * @param {number} timeoutMs
 */
async function request(fetch, url, headers, timeoutMs) {
  try {
    return await fetch(url, {
      headers: { "user-agent": USER_AGENT, ...headers },
      redirect: "error",
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (error) {
    throw requestError(url, error);
  }
}

/**
 * Only the kind of failure is kept: a message about a header repeats its value.
 * @param {string} url
 * @param {unknown} error
 */
function requestError(url, error) {
  const kind = error instanceof Error ? error.name : "unknown error";
  return new Error(`The request to ${url} failed (${kind})`);
}

/** @param {Response} response */
async function isRateLimit(response) {
  if (response.status !== 403 && response.status !== 429) return false;
  return (
    response.headers.get("x-ratelimit-remaining") === "0" ||
    response.headers.has("retry-after") ||
    /rate limit/i.test(await response.text().catch(() => ""))
  );
}

/**
 * @param {string} what
 * @param {Response} response
 */
async function statusError(what, response) {
  const limited = (await isRateLimit(response)) ? " (rate limit)" : "";
  return new Error(`${what} failed with status ${response.status}${limited}`);
}

/**
 * @param {unknown} value
 * @returns {value is Repository}
 */
function isRepository(value) {
  if (typeof value !== "object" || value === null) return false;
  const repo = /** @type {Record<string, unknown>} */ (value);
  return (
    typeof repo.name === "string" &&
    typeof repo.default_branch === "string" &&
    typeof repo.archived === "boolean" &&
    typeof repo.fork === "boolean" &&
    typeof repo.private === "boolean"
  );
}

/**
 * @param {string} accept
 * @param {string | undefined} token
 */
function apiHeaders(accept, token) {
  /** @type {Record<string, string>} */
  const headers = { accept, "x-github-api-version": API_VERSION };
  if (token) headers.authorization = `Bearer ${token}`;
  return headers;
}

/**
 * @param {{ org: string, token: string | undefined, fetch: Fetch, apiUrl: string, timeoutMs: number }} options
 */
async function listRepositories({ org, token, fetch, apiUrl, timeoutMs }) {
  const headers = apiHeaders("application/vnd.github+json", token);
  /** @type {Repository[]} */
  const repositories = [];
  /** @type {string | undefined} */
  let url = `${apiUrl}/orgs/${org}/repos?type=public&per_page=100`;
  for (let page = 0; url; page += 1) {
    if (page === MAX_PAGES) {
      throw new Error(
        `${org} has more than ${MAX_PAGES} pages of repositories`,
      );
    }
    const response = await request(fetch, url, headers, timeoutMs);
    if (response.status !== 200) {
      throw await statusError(`Listing the repositories of ${org}`, response);
    }
    /** @type {unknown} */
    const body = await response.json().catch(() => undefined);
    if (!Array.isArray(body) || !body.every(isRepository)) {
      throw new Error("Unexpected answer when listing the repositories");
    }
    repositories.push(...body);
    url = response.headers.get("link")?.match(/<([^>]*)>;\s*rel="next"/)?.[1];
    // The token goes with the request, so the link may not lead elsewhere.
    if (url && new URL(url).origin !== new URL(apiUrl).origin) {
      throw new Error("The next page of repositories is on another host");
    }
  }
  return repositories;
}

/** @param {Repository} repo */
function skipReason(repo) {
  if (repo.private) return "private";
  if (repo.fork) return "fork";
  if (repo.archived) return "archived";
  // The name becomes a file name.
  if (!SLUG_PATTERN.test(repo.name)) return "name is not a slug";
  const branch = repo.default_branch;
  if (!BRANCH_PATTERN.test(branch) || branch.includes("..")) {
    return "unusable default branch name";
  }
  return undefined;
}

/**
 * Reads the body, giving up as soon as it is over the limit.
 * @param {Response} response
 * @param {string} url
 * @param {string} repo
 */
async function readCapped(response, url, repo) {
  /** @type {Uint8Array[]} */
  const chunks = [];
  let bytes = 0;
  try {
    for await (const chunk of response.body ?? []) {
      bytes += chunk.byteLength;
      if (bytes > MAX_BYTES) break;
      chunks.push(chunk);
    }
  } catch (error) {
    throw requestError(url, error);
  }
  if (bytes > MAX_BYTES) {
    throw new Error(`The showcase.yml of ${repo} is larger than 64 KiB`);
  }
  return { text: Buffer.concat(chunks).toString("utf8"), bytes };
}

/**
 * @param {{ org: string, token?: string, fetch?: Fetch, apiUrl?: string, timeoutMs?: number, log?: (line: string) => void }} options
 * @returns {Promise<{ files: ShowcaseText[], skipped: Skipped[] }>}
 */
export async function fetchShowcaseFiles({
  org,
  token,
  fetch = globalThis.fetch,
  apiUrl = "https://api.github.com",
  timeoutMs = 15000,
  log = console.log,
}) {
  if (!ORG_PATTERN.test(org)) {
    throw new Error(
      `Invalid GitHub organization name: ${JSON.stringify(org.slice(0, 80))}`,
    );
  }
  if (token && !/^[\x21-\x7e]+$/.test(token)) {
    throw new Error("GITHUB_TOKEN contains spaces or control characters");
  }

  /** @type {ShowcaseText[]} */
  const files = [];
  /** @type {Skipped[]} */
  const skipped = [];
  /** @type {(repo: string, reason: string) => void} */
  const skip = (repo, reason) => {
    skipped.push({ repo, reason });
    log(`skipped ${repo}: ${reason}`);
  };

  const repositories = await listRepositories({
    org,
    token,
    fetch,
    apiUrl,
    timeoutMs,
  });
  for (const repo of repositories) {
    const reason = skipReason(repo);
    if (reason) {
      skip(repo.name, reason);
      continue;
    }
    // Not the raw file host: it serves a branch from a cache that is minutes old.
    const url = `${apiUrl}/repos/${org}/${repo.name}/contents/showcase.yml?ref=${encodeURIComponent(repo.default_branch)}`;
    const headers = apiHeaders("application/vnd.github.raw+json", token);
    const response = await request(fetch, url, headers, timeoutMs);
    if (response.status === 404) {
      skip(repo.name, "no showcase.yml");
      continue;
    }
    if (response.status !== 200) {
      throw await statusError(
        `Reading the showcase.yml of ${repo.name}`,
        response,
      );
    }
    const { text, bytes } = await readCapped(response, url, repo.name);
    files.push({ name: repo.name, text });
    log(`read ${repo.name} (${bytes} bytes)`);
  }
  files.sort((a, b) => (a.name < b.name ? -1 : 1));
  return { files, skipped };
}

/**
 * @param {string} root
 * @param {string} path
 */
function isInside(root, path) {
  const fromRoot = relative(root, path);
  return (
    fromRoot !== "" &&
    fromRoot !== ".." &&
    !fromRoot.startsWith(`..${sep}`) &&
    !isAbsolute(fromRoot)
  );
}

/** @param {string} path */
async function statIfPresent(path) {
  try {
    return await lstat(path);
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "ENOENT") {
      return undefined;
    }
    throw error;
  }
}

/**
 * The directory is emptied, so it must be new or look like earlier output.
 * @param {string} root
 * @param {string} dir
 */
async function outputDirectory(root, dir) {
  const target = resolve(root, dir);
  /** @param {string} why */
  const refuse = (why) => new Error(`Refusing to write to ${dir}: ${why}`);

  if (!isInside(root, target)) throw refuse("it is not inside the project");
  const [first = ""] = relative(root, target).split(sep);
  if (PROTECTED.includes(first.toLowerCase())) {
    throw refuse(`${first} holds source files`);
  }

  // A link on the way could lead anywhere.
  let existing = target;
  while (!(await statIfPresent(existing))) existing = dirname(existing);
  const expected = join(await realpath(root), relative(root, existing));
  if ((await realpath(existing)) !== expected) {
    throw refuse("it goes through a symbolic link");
  }

  if (existing === target) {
    if (!(await lstat(target)).isDirectory()) {
      throw refuse("it is not a directory");
    }
    const entries = await readdir(target, { withFileTypes: true });
    if (!entries.every((item) => item.isFile() && item.name.endsWith(".yml"))) {
      throw refuse("it contains something other than *.yml files");
    }
  }
  return target;
}

/**
 * @param {string} dir
 * @param {ShowcaseText[]} files
 * @param {{ root?: string }} [options]
 */
export async function writeShowcaseDir(dir, files, { root = ROOT } = {}) {
  const target = await outputDirectory(resolve(root), dir);
  const bad = files.find(({ name }) => !SLUG_PATTERN.test(name));
  if (bad) throw new Error(`Not a slug: ${JSON.stringify(bad.name)}`);

  await rm(target, { recursive: true, force: true });
  await mkdir(target, { recursive: true });
  await Promise.all(
    files.map(({ name, text }) => writeFile(join(target, `${name}.yml`), text)),
  );
}

async function main() {
  const [dir, ...rest] = process.argv.slice(2);
  if (!dir || rest.length > 0) {
    throw new Error("Usage: node scripts/fetch-showcase.mjs <dir>");
  }
  const { files, skipped } = await fetchShowcaseFiles({
    org: process.env.GITHUB_ORG || "fixwell-demo",
    token: process.env.GITHUB_TOKEN || undefined,
  });
  await writeShowcaseDir(resolve(dir), files);
  console.log(
    `Wrote ${files.length} files to ${dir}, skipped ${skipped.length} repositories`,
  );
}

const entry = process.argv[1];
if (entry && import.meta.url === pathToFileURL(realpathSync(entry)).href) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  });
}
