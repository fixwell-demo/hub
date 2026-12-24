import { readdir, readFile } from "node:fs/promises";
import { isAbsolute, join, relative, resolve, sep } from "node:path";
import { cacheLife } from "next/cache";
import { buildCatalog, type Catalog, type ShowcaseSourceFile } from "./catalog";

function insideProject(dir: string): string {
  // The ignore comments stop the bundler from tracing the whole project into the
  // build output; next.config.ts lists the files that belong there.
  const fromRoot = relative(
    process.cwd(),
    resolve(/* turbopackIgnore: true */ process.cwd(), dir),
  );
  if (
    fromRoot === ".." ||
    fromRoot.startsWith(`..${sep}`) ||
    isAbsolute(fromRoot)
  ) {
    throw new Error(
      `The showcase directory must be inside the project: ${dir}`,
    );
  }
  return fromRoot || ".";
}

export async function readFixtureFiles(
  dir: string,
): Promise<ShowcaseSourceFile[]> {
  const fromRoot = insideProject(dir);
  const found = await readdir(/* turbopackIgnore: true */ fromRoot, {
    withFileTypes: true,
  });
  const names = found
    .filter((item) => item.isFile() && item.name.endsWith(".yml"))
    .map((item) => item.name)
    .sort();
  if (names.length === 0) {
    throw new Error(`Found no *.yml files in ${fromRoot}`);
  }
  return Promise.all(
    names.map(async (name) => {
      const origin = join(/* turbopackIgnore: true */ fromRoot, name);
      return {
        origin,
        expectedProject: name.slice(0, -".yml".length),
        text: await readFile(/* turbopackIgnore: true */ origin, "utf8"),
      };
    }),
  );
}

export async function loadCatalog(dir: string, org: string): Promise<Catalog> {
  return buildCatalog(await readFixtureFiles(dir), org);
}

export type BuiltCatalog = Catalog & { builtAt: string };

export async function getCatalog(): Promise<BuiltCatalog> {
  "use cache";
  // The files are part of the build, so they do not change while it is deployed.
  cacheLife("max");
  const catalog = await loadCatalog(
    process.env.SHOWCASE_DIR || "fixtures/showcase",
    process.env.GITHUB_ORG || "fixwell-demo",
  );
  // Set by next.config.ts when building; the clock only serves outside Next.
  const builtAt = process.env.CATALOG_BUILT_AT || new Date().toISOString();
  return { ...catalog, builtAt };
}
