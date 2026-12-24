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

// Date.parse alone also takes local times and free-form dates.
const ISO_DATE_TIME =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})$/;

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
    !ISO_DATE_TIME.test(at) ||
    typeof input !== "string" ||
    typeof output !== "string" ||
    typeof durationMs !== "number" ||
    !Number.isSafeInteger(durationMs) ||
    durationMs < 0 ||
    (result !== "ok" && result !== "error")
  ) {
    return undefined;
  }
  const atMs = Date.parse(at);
  if (Number.isNaN(atMs)) return undefined;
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
