import { readFileSync, writeFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import * as z from "zod";
import { runsResponseSchema } from "@/lib/runs/schema";
import { showcaseFileSchema } from "@/lib/showcase/schema";

const contracts = [
  {
    name: "showcase",
    title: "showcase.yml",
    description:
      'The file every repository of the organization keeps at its root. The hub builds one page per entry and fails its build on a file that does not match. A key with no value means "not yet". Skill slugs must be unique across the organization.',
    schema: showcaseFileSchema,
  },
  {
    name: "runs",
    title: "Runs endpoint response",
    description:
      "What a project's public runs endpoint (the `runs` URL of a showcase.yml entry) returns. The hub fetches it from the visitor's browser: answer GET over https with JSON, allow the hub's origin with CORS, need no credentials, and mask personal-looking fields. The host must be fixwelldemo.com or a subdomain of it. Most recent run first. The hub reads at most the first 50 runs, shortens text longer than 500 characters and skips runs that do not match. When the fetch fails or nothing usable is left it shows \"No runs available.\"",
    schema: runsResponseSchema,
  },
];

function generate({
  name,
  title,
  description,
  schema,
}: (typeof contracts)[number]): string {
  // "input" describes what a producer may send: the unknown keys that the hub
  // strips stay allowed, while strict objects still forbid them.
  const { $schema, ...rest } = z.toJSONSchema(schema, {
    target: "draft-2020-12",
    io: "input",
  });
  const contract = {
    $schema,
    $id: `https://fixwelldemo.com/contracts/${name}.schema.json`,
    ...rest,
    title,
    description,
  };
  return `${JSON.stringify(contract, null, 2)}\n`;
}

const entrySchema = z.object({
  required: z.array(z.string()),
  additionalProperties: z.literal(false),
});
const showcaseContract = z.object({
  $defs: z.object({ liveEntry: entrySchema, plannedEntry: entrySchema }),
});

describe("committed contracts", () => {
  it.each(contracts)("$name matches the schema in the code", (contract) => {
    const file = new URL(
      `../../contracts/${contract.name}.schema.json`,
      import.meta.url,
    );
    const generated = generate(contract);
    if (process.env.UPDATE_CONTRACTS === "1") writeFileSync(file, generated);
    expect(readFileSync(file, "utf8")).toBe(generated);
  });

  it("requires what a live entry needs and allows no other keys", () => {
    const [showcase] = contracts
      .filter(({ name }) => name === "showcase")
      .map((contract) =>
        showcaseContract.parse(JSON.parse(generate(contract))),
      );
    expect(showcase?.$defs.liveEntry.required).toEqual(
      expect.arrayContaining(["url", "try", "source"]),
    );
    expect(showcase?.$defs.plannedEntry.required).not.toContain("url");
  });
});
