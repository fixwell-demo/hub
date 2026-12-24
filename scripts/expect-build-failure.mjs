// Proves that an invalid showcase.yml fails `next build`, without touching .next.
import { rmSync } from "node:fs";
import { join } from "node:path";
import { nextBuild, root } from "./lib/next-build.mjs";

const distDir = ".next-bad-build";
const expected = [
  "Invalid showcase.yml in tests/fixtures/showcase/broken-build/hub.yml",
  "- entries[0].url: must be an https URL",
];

const build = nextBuild({
  distDir,
  fixturesDir: "tests/fixtures/showcase/broken-build",
});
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
