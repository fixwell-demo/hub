// Runs in the browser, so hand-written: the schema in ./schema.ts would bring zod
// into the bundle.
export interface RunRow {
  at: string;
  atMs: number;
  input: string;
  output: string;
  durationMs: number;
  result: "ok" | "error";
}

export const MAX_RUNS = 50;
export const MAX_TEXT = 500;
const MAX_AT_LENGTH = 40;

// Date.parse alone also takes local times and free-form dates, and it shifts an
// impossible date (30 February, hour 24) to a real one instead of refusing it.
const ISO_DATE_TIME =
  /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d+)?(?:Z|[+-](\d{2}):(\d{2}))$/;

function parseTime(at: string): number | undefined {
  const match = ISO_DATE_TIME.exec(at);
  if (!match) return undefined;
  const [
    year,
    month,
    day,
    hour,
    minute,
    second,
    offsetHour = 0,
    offsetMinute = 0,
  ] = match
    .slice(1)
    .map((part) => (part === undefined ? undefined : Number(part)));
  if (
    year === undefined ||
    month === undefined ||
    day === undefined ||
    hour === undefined ||
    minute === undefined ||
    second === undefined
  ) {
    return undefined;
  }
  const date = new Date(Date.UTC(year, month - 1, day));
  const exists =
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day;
  if (
    !exists ||
    hour > 23 ||
    minute > 59 ||
    second > 59 ||
    offsetHour > 23 ||
    offsetMinute > 59
  ) {
    return undefined;
  }
  const ms = Date.parse(at);
  return Number.isNaN(ms) ? undefined : ms;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function clean(text: string): string {
  const flat = text.replace(/[\p{C}\u2028\u2029\s]+/gu, " ").trim();
  const points = Array.from(flat);
  return points.length > MAX_TEXT
    ? `${points.slice(0, MAX_TEXT).join("")}…`
    : flat;
}

function readRun(item: unknown): RunRow | undefined {
  if (!isObject(item)) return undefined;
  const { at, input, output, duration_ms: durationMs, result } = item;
  if (
    typeof at !== "string" ||
    at.length > MAX_AT_LENGTH ||
    typeof input !== "string" ||
    typeof output !== "string" ||
    typeof durationMs !== "number" ||
    !Number.isSafeInteger(durationMs) ||
    durationMs < 0 ||
    (result !== "ok" && result !== "error")
  ) {
    return undefined;
  }
  const atMs = parseTime(at);
  if (atMs === undefined) return undefined;
  return {
    at,
    atMs,
    input: clean(input),
    output: clean(output),
    durationMs,
    result,
  };
}

export function readRuns(data: unknown): RunRow[] {
  if (!isObject(data) || !Array.isArray(data.runs)) return [];
  return data.runs.slice(0, MAX_RUNS).flatMap((item) => readRun(item) ?? []);
}
