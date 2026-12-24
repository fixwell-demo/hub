import * as z from "zod";

export const slugSchema = z
  .string()
  .max(64)
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, {
    error: "must be a slug (lowercase letters, digits and single dashes)",
    abort: true,
  });

const URL_MESSAGE = "must be an https URL";

function isPublicHttpsUrl(value: string): boolean {
  // The URL parser silently drops or encodes these, so check the raw text.
  if (/[\s\p{Cc}]/u.test(value)) return false;
  try {
    const url = new URL(value);
    return (
      url.protocol === "https:" &&
      url.username === "" &&
      url.password === "" &&
      url.hostname.includes(".")
    );
  } catch {
    return false;
  }
}

export const httpsUrlSchema = z
  .string()
  .max(300)
  .regex(/^https:\/\/\S+$/, { error: URL_MESSAGE, abort: true })
  .refine(isPublicHttpsUrl, { error: URL_MESSAGE });

export const repoPathSchema = z
  .string()
  .max(200)
  // Brackets and parentheses are in the set because framework route folders use them.
  .regex(/^(?!\/)(?!.*(^|\/)\.\.?(\/|$))[A-Za-z0-9._/@+()[\]-]+$/, {
    error: "must be a path inside the repository",
    abort: true,
  });

// C0 control characters; multi-line text also allows a newline.
function text(min: number, max: number, { multiline = false } = {}) {
  const forbidden = multiline
    ? /[\u0000-\u0009\u000b-\u001f]/
    : /[\u0000-\u001f]/;
  return z
    .string()
    .min(min)
    .max(max)
    .refine((value) => !forbidden.test(value), {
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
  runs: httpsUrlSchema
    .nullish()
    .meta({ description: "Public endpoint that returns the last runs." }),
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
