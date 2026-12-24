import { isOnRunsDomain } from "../site";
import { readRuns, type RunRow } from "./read";

export type RunsResult =
  { status: "ok"; runs: RunRow[] } | { status: "unavailable" };

interface Options {
  fetch?: typeof fetch;
  timeoutMs?: number;
  maxBytes?: number;
}

const TIMEOUT_MS = 8000;
const MAX_BYTES = 256 * 1024;
const UNAVAILABLE: RunsResult = { status: "unavailable" };

function isAllowed(url: string): boolean {
  try {
    const { protocol, host } = new URL(url);
    return protocol === "https:" && isOnRunsDomain(host);
  } catch {
    return false;
  }
}

function isJson(contentType: string | null): boolean {
  const [type = ""] = (contentType ?? "").split(";");
  const essence = type.trim().toLowerCase();
  return essence === "application/json" || essence.endsWith("+json");
}

// Stops reading at the cap, so that an endless body is never held in memory.
async function readCapped(
  response: Response,
  maxBytes: number,
): Promise<string | undefined> {
  if (Number(response.headers.get("content-length")) > maxBytes) {
    return undefined;
  }
  const reader = response.body?.getReader();
  if (!reader) return undefined;
  const decoder = new TextDecoder();
  let text = "";
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return text + decoder.decode();
    size += value.byteLength;
    if (size > maxBytes) {
      await reader.cancel();
      return undefined;
    }
    text += decoder.decode(value, { stream: true });
  }
}

export async function fetchRuns(
  url: string,
  options: Options = {},
): Promise<RunsResult> {
  const {
    fetch: send = fetch,
    timeoutMs = TIMEOUT_MS,
    maxBytes = MAX_BYTES,
  } = options;
  // The build checks the address too; this holds for any caller.
  if (!isAllowed(url)) return UNAVAILABLE;
  try {
    const response = await send(url, {
      method: "GET",
      credentials: "omit",
      mode: "cors",
      cache: "no-store",
      redirect: "error",
      referrerPolicy: "no-referrer",
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!response.ok || !isJson(response.headers.get("content-type"))) {
      return UNAVAILABLE;
    }
    const body = await readCapped(response, maxBytes);
    if (body === undefined) return UNAVAILABLE;
    const runs = readRuns(JSON.parse(body));
    return runs.length > 0 ? { status: "ok", runs } : UNAVAILABLE;
  } catch {
    // Network, CORS, timeout and parse failures all look the same to a visitor.
    return UNAVAILABLE;
  }
}
