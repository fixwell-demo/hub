// Builds the app from the test fixtures for the browser tests, without touching .next.
import { nextBuild } from "./lib/next-build.mjs";

const build = nextBuild({
  distDir: ".next-e2e",
  fixturesDir: "tests/fixtures/showcase/valid",
});

process.stdout.write(`${build.stdout ?? ""}${build.stderr ?? ""}`);
if (build.status !== 0) {
  if (build.error) console.error(build.error);
  console.error("The end-to-end test build failed.");
  process.exit(1);
}
