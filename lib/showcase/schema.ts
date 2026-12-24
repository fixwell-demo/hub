import * as z from "zod";
import { RUNS_DOMAIN } from "../site";

export const slugSchema = z
  .string()
  .max(64)
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, {
    error: "must be a slug (lowercase letters, digits and single dashes)",
    abort: true,
  });

const URL_MESSAGE = "must be an https URL";

// Host: dot-separated ASCII labels ending in a name, so no credentials, no IP
// literal, no single-label or dot-terminated host. Then no whitespace and no
// control or invisible format characters. Kept as one pattern so that the
// generated JSON Schema carries the same rule.
const HTTPS_URL =
  /^https:\/\/(?:[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?\.)+[A-Za-z][A-Za-z0-9-]*[A-Za-z0-9](?::\d{1,5})?(?:[/?#][^\s\p{C}]*)?$/u;

function parsesAsHttps(value: string): boolean {
  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
}

export const httpsUrlSchema = z
  .string()
  .max(300)
  .regex(HTTPS_URL, { error: URL_MESSAGE, abort: true })
  .refine(parsesAsHttps, { error: URL_MESSAGE });

// A runs endpoint is fetched by the visitor's browser, which the content security
// policy allows for the lab's own domain only (default port).
const RUNS_URL = new RegExp(
  `^https:\\/\\/(?:[A-Za-z0-9-]+\\.)*${RUNS_DOMAIN.replaceAll(".", "\\.")}(?:[/?#].*)?$`,
  "u",
);

export const runsUrlSchema = z
  .string()
  .max(300)
  .regex(HTTPS_URL, { error: URL_MESSAGE, abort: true })
  .regex(RUNS_URL, {
    error: `host must be ${RUNS_DOMAIN} or a subdomain of it`,
    abort: true,
  })
  .refine(parsesAsHttps, { error: URL_MESSAGE });

export const repoPathSchema = z
  .string()
  .max(200)
  // Brackets and parentheses are in the set because framework route folders use them.
  .regex(/^(?!\/)(?!.*(^|\/)\.\.?(\/|$))[A-Za-z0-9._/@+()[\]-]+$/, {
    error: "must be a path inside the repository",
    abort: true,
  });

// No control or invisible format characters (which could reorder or hide text) and
// no Unicode line separators; multi-line text also allows a newline. Patterns, so
// that the generated JSON Schema carries the same rule.
const SINGLE_LINE = /^[^\p{C}\u2028\u2029]*$/u;
const MULTI_LINE = /^(?:[^\p{C}\u2028\u2029]|\n)*$/u;

function text(min: number, max: number, { multiline = false } = {}) {
  return z
    .string()
    .min(min)
    .max(max)
    .regex(multiline ? MULTI_LINE : SINGLE_LINE, {
      error: "must not contain control characters",
    });
}

const common = {
  skill: slugSchema.meta({
    description: "Slug of the skill, unique across the organization.",
  }),
  title: text(3, 120).meta({ description: "Name of the feature." }),
  summary: text(0, 600, { multiline: true })
    .nullish()
    .meta({ description: "Longer text about what the feature shows." }),
  tests: repoPathSchema
    .nullish()
    .meta({ description: "Path of the tests in the repository." }),
  runs: runsUrlSchema.nullish().meta({
    description:
      "Public endpoint that returns the last runs. Its host must be fixwelldemo.com or a subdomain of it.",
  }),
};

const URL_DESCRIPTION = "Where a visitor can try the feature.";
const TRY_DESCRIPTION = "What a visitor should do to try it.";
const SOURCE_DESCRIPTION = "Path of the source in the repository.";

const plannedEntry = z
  .strictObject({
    ...common,
    status: z
      .literal("planned")
      .meta({ description: "The feature cannot be tried yet." }),
    url: httpsUrlSchema.nullish().meta({ description: URL_DESCRIPTION }),
    try: text(0, 600, { multiline: true })
      .nullish()
      .meta({ description: TRY_DESCRIPTION }),
    source: repoPathSchema.nullish().meta({ description: SOURCE_DESCRIPTION }),
  })
  .meta({ id: "plannedEntry", title: "Planned feature" });

const liveEntry = z
  .strictObject({
    ...common,
    status: z
      .literal("live")
      .meta({ description: "A visitor can try the feature." }),
    url: httpsUrlSchema.meta({ description: URL_DESCRIPTION }),
    try: text(10, 600, { multiline: true }).meta({
      description: TRY_DESCRIPTION,
    }),
    source: repoPathSchema.meta({ description: SOURCE_DESCRIPTION }),
  })
  .meta({ id: "liveEntry", title: "Live feature" });

const entrySchema = z.discriminatedUnion("status", [plannedEntry, liveEntry]);

export const showcaseFileSchema = z.strictObject({
  project: slugSchema.meta({
    description: "Name of the repository that holds the file.",
  }),
  entries: z
    .array(entrySchema)
    .min(1)
    .max(40)
    .meta({ description: "One entry per demonstrated feature." }),
});

export type ShowcaseFile = z.infer<typeof showcaseFileSchema>;
export type ShowcaseEntry = z.infer<typeof entrySchema>;
