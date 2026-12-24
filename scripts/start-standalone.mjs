import { spawn } from "node:child_process";
import { cpSync, existsSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const distDir = process.env.NEXT_DIST_DIR || ".next";
const standalone = join(root, distDir, "standalone");
const server = join(standalone, "server.js");

if (!existsSync(server)) {
  console.error(
    `${distDir}/standalone/server.js not found: run npm run build first`,
  );
  process.exit(1);
}

// The standalone server does not include static assets; it expects them beside it.
for (const dir of ["public", `${distDir}/static`]) {
  const source = join(root, dir);
  if (existsSync(source)) {
    cpSync(source, join(standalone, dir), { recursive: true });
  }
}

const child = spawn(process.execPath, [server], {
  stdio: "inherit",
  env: {
    ...process.env,
    // Not the ambient HOSTNAME: shells in containers and CI set it to the machine
    // name, and the server would bind to that address.
    HOSTNAME: process.env.HUB_HOST || "127.0.0.1",
    PORT: process.env.PORT || "3000",
  },
});

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => child.kill(signal));
}

child.on("error", (error) => {
  console.error(error);
  process.exit(1);
});
child.on("exit", (code, signal) => {
  process.exit(signal ? 1 : (code ?? 1));
});
