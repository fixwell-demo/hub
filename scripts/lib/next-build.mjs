// Runs `next build` into a dist directory other than .next.
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

export const root = fileURLToPath(new URL("../..", import.meta.url));

export function nextBuild({ distDir, fixturesDir }) {
  // `next build` adds the types of a custom dist directory to these files.
  const rewritten = ["tsconfig.json", "next-env.d.ts"].map((name) => {
    const path = join(root, name);
    return { path, content: existsSync(path) ? readFileSync(path) : null };
  });

  const next = createRequire(import.meta.url).resolve("next/dist/bin/next");
  try {
    return spawnSync(process.execPath, [next, "build"], {
      cwd: root,
      encoding: "utf8",
      timeout: 300_000,
      env: {
        ...process.env,
        NEXT_DIST_DIR: distDir,
        SHOWCASE_FIXTURES_DIR: fixturesDir,
      },
    });
  } finally {
    for (const { path, content } of rewritten) {
      if (content === null) rmSync(path, { force: true });
      else writeFileSync(path, content);
    }
  }
}
