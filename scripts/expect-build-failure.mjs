// Proves that an invalid showcase.yml fails `next build`, without touching .next.
import { spawnSync } from "node:child_process";
import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const distDir = ".next-bad-build";
const expected = [
  "Invalid showcase.yml in tests/fixtures/showcase/broken-build/hub.yml",
  "- entries[0].url: must be an https URL",
];

// `next build` adds the types of a custom dist directory to these files.
const rewritten = ["tsconfig.json", "next-env.d.ts"].map((name) => {
  const path = join(root, name);
  return { path, content: readFileSync(path) };
});

const next = createRequire(import.meta.url).resolve("next/dist/bin/next");
const build = spawnSync(process.execPath, [next, "build"], {
  cwd: root,
  encoding: "utf8",
  timeout: 300_000,
  env: {
    ...process.env,
    NEXT_DIST_DIR: distDir,
    SHOWCASE_FIXTURES_DIR: "tests/fixtures/showcase/broken-build",
  },
});

for (const { path, content } of rewritten) writeFileSync(path, content);
rmSync(join(root, distDir), { recursive: true, force: true });

const output = `${build.stdout}${build.stderr}`;
const failedAsExpected =
  build.status !== null &&
  build.status !== 0 &&
  expected.every((line) => output.includes(line));

if (!failedAsExpected) {
  console.error(output);
  if (build.error) console.error(build.error);
  console.error(
    `Expected the build to fail and to print:\n${expected.join("\n")}`,
  );
  process.exit(1);
}
console.log(`The build failed as expected:\n${expected.join("\n")}`);
