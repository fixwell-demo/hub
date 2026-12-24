import { parseDocument, visit, type Document } from "yaml";
import type * as z from "zod";
import { showcaseFileSchema, type ShowcaseFile } from "./schema";

const MAX_BYTES = 64 * 1024;
const MAX_VALUE_LENGTH = 80;
const MAX_YAML_MESSAGE_LENGTH = 200;

export class ShowcaseError extends Error {
  readonly origin: string;
  readonly problems: string[];

  constructor(origin: string, problems: string[]) {
    const lines = problems.map((problem) => `\n  - ${problem}`).join("");
    super(`Invalid showcase.yml in ${origin}:${lines}`);
    this.name = "ShowcaseError";
    this.origin = origin;
    this.problems = problems;
  }
}

export function quote(value: string): string {
  const short =
    value.length > MAX_VALUE_LENGTH
      ? `${value.slice(0, MAX_VALUE_LENGTH - 3)}...`
      : value;
  return JSON.stringify(short);
}

// The first line of a parser message ends in ":" when a source excerpt follows.
// Messages can quote the input, so long unbroken runs are cut as well.
function yamlProblem(message: string): string {
  const [line = ""] = message.split("\n");
  const safe = line
    .replace(/:$/, "")
    .replace(/\S{81,}/g, (run) => `${run.slice(0, 77)}...`);
  return `(file): not valid YAML: ${safe.slice(0, MAX_YAML_MESSAGE_LENGTH)}`;
}

function hasAnchorOrAlias(document: Document): boolean {
  let found = false;
  visit(document, {
    Alias: () => {
      found = true;
      return visit.BREAK;
    },
    Node: (_key, node) => {
      if (!node.anchor) return undefined;
      found = true;
      return visit.BREAK;
    },
  });
  return found;
}

function readYaml(text: string, origin: string): unknown {
  const fail = (message: string) =>
    new ShowcaseError(origin, [yamlProblem(message)]);
  try {
    const document = parseDocument(text, {
      schema: "core",
      resolveKnownTags: false,
      stringKeys: true,
      uniqueKeys: true,
      merge: false,
    });
    // An unknown tag is only a warning to the parser.
    const [problem] = [...document.errors, ...document.warnings];
    if (problem) throw fail(problem.message);
    // Refused outright, so that no file can expand into a much larger value.
    if (hasAnchorOrAlias(document)) {
      throw fail("anchors and aliases are not allowed");
    }
    return document.toJS({ maxAliasCount: 0 });
  } catch (error) {
    if (error instanceof ShowcaseError) throw error;
    // For example a stack overflow on deeply nested input.
    throw fail(error instanceof Error ? error.message : "cannot be parsed");
  }
}

function formatPath(path: PropertyKey[]): string {
  let out = "";
  for (const part of path) {
    if (typeof part === "number") out += `[${part}]`;
    else out += out ? `.${String(part)}` : String(part);
  }
  return out || "(file)";
}

function valueAt(data: unknown, path: PropertyKey[]): unknown {
  let value = data;
  for (const part of path) {
    if (typeof value !== "object" || value === null) return undefined;
    value = Reflect.get(value, part);
  }
  return value;
}

function plural(count: number | bigint, noun: string): string {
  return `${count} ${noun}${Number(count) === 1 ? "" : "s"}`;
}

const TYPE_NAMES: Record<string, string> = {
  object: "a mapping",
  array: "a list",
  string: "a string",
};

function reason(issue: z.core.$ZodIssue, data: unknown): string {
  if (issue.path.length > 0 && valueAt(data, issue.path) === undefined) {
    return "is required";
  }
  switch (issue.code) {
    case "invalid_type":
      return `must be ${TYPE_NAMES[issue.expected] ?? issue.expected}`;
    case "too_small":
      return issue.origin === "array"
        ? `must have at least ${plural(issue.minimum, "item")}`
        : `must be at least ${plural(issue.minimum, "character")}`;
    case "too_big":
      return issue.origin === "array"
        ? `must have at most ${plural(issue.maximum, "item")}`
        : `must be at most ${plural(issue.maximum, "character")}`;
    case "unrecognized_keys":
      return `unknown ${issue.keys.length === 1 ? "key" : "keys"} ${issue.keys.map(quote).join(", ")}`;
    case "invalid_union":
      return 'must be "planned" or "live"';
    default:
      return issue.message;
  }
}

function duplicateSkills({ entries }: ShowcaseFile): string[] {
  const seen = new Map<string, number>();
  return entries.flatMap(({ skill }, index) => {
    const first = seen.get(skill);
    if (first === undefined) {
      seen.set(skill, index);
      return [];
    }
    return [
      `entries[${index}].skill: duplicate of entries[${first}].skill (${quote(skill)})`,
    ];
  });
}

export function parseShowcase(text: string, origin: string): ShowcaseFile {
  if (Buffer.byteLength(text, "utf8") > MAX_BYTES) {
    throw new ShowcaseError(origin, ["(file): larger than 64 KiB"]);
  }
  const data = readYaml(text, origin);
  const result = showcaseFileSchema.safeParse(data);
  if (!result.success) {
    const problems = result.error.issues.map(
      (issue) => `${formatPath(issue.path)}: ${reason(issue, data)}`,
    );
    throw new ShowcaseError(origin, [...new Set(problems)]);
  }
  const duplicates = duplicateSkills(result.data);
  if (duplicates.length > 0) throw new ShowcaseError(origin, duplicates);
  return result.data;
}
