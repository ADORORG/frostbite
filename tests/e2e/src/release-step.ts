import { execFile } from "node:child_process";
import { promisify } from "node:util";

const webApp = new URL("../../../apps/web/", import.meta.url);

// The release step a deployment runs, as a deployment runs it: the application's migrations and the job queue's installation.
export async function releaseStep(
  environment: NodeJS.ProcessEnv,
): Promise<void> {
  await promisify(execFile)(
    process.execPath,
    [
      "--disable-warning=ExperimentalWarning",
      "--experimental-strip-types",
      "scripts/migrate.ts",
    ],
    { cwd: webApp, env: { ...process.env, ...environment } },
  );
}
