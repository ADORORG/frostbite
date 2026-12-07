import { spawn } from "node:child_process";
import { resolve } from "node:path";

import { browserTestBuildEnvironment } from "../src/build-settings.ts";

// `pnpm --filter @repo/e2e build:app`: the production build the browser tests run against, in CI and on a developer's machine alike.
const child = spawn("pnpm", ["exec", "turbo", "run", "build"], {
  cwd: resolve(import.meta.dirname, "../../.."),
  env: browserTestBuildEnvironment(process.env),
  stdio: "inherit",
});
child.on("error", (error) => {
  throw error;
});
child.on("exit", (code) => {
  process.exitCode = code ?? 1;
});
