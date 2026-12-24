import * as z from "zod";
import { slugSchema } from "../showcase/schema";

export const runSchema = z.object({
  at: z.iso
    .datetime({ offset: true })
    .meta({ description: "When the run happened, with a time zone offset." }),
  input: z.string().max(500).meta({ description: "What came in, masked." }),
  output: z.string().max(500).meta({ description: "What went out, masked." }),
  duration_ms: z
    .int()
    .min(0)
    .meta({ description: "How long the run took, in milliseconds." }),
  result: z
    .enum(["ok", "error"])
    .meta({ description: "Whether the run succeeded." }),
});

export const runsResponseSchema = z.object({
  skill: slugSchema
    .optional()
    .meta({ description: "Slug of the skill the runs belong to." }),
  runs: z
    .array(runSchema)
    .max(50)
    .meta({ description: "The last runs, most recent first, at most 50." }),
});

export type Run = z.infer<typeof runSchema>;
export type RunsResponse = z.infer<typeof runsResponseSchema>;
