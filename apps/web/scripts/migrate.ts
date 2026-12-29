import { parseDatabaseEnvironment, runMigrations } from "@frostbite/database";
import { installQueues } from "@frostbite/jobs/install-queues";
import { providerRegistry } from "@repo/configs/providers";

// The release step: the application's migrations, then the job queue's own schema, under one database lock.
await runMigrations(parseDatabaseEnvironment(process.env), () =>
  installQueues(providerRegistry),
);
