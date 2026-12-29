// The connection entry only: this module is bundled into the web server, and the package's root brings the migration runner, which
// needs its own folder on disk and fails inside a bundle.
import {
  parseDatabaseEnvironment,
  resolveMigrationUrl,
  toPoolConfig,
} from "@frostbite/database/connection";
import type { QueueDefinition } from "@frostbite/jobs/queue";

// The queue's own schema, beside the application's. pg-boss creates and upgrades what is in it.
export const queueSchema = "pgboss";

// The connection settings pg-boss gets: the application's own database settings, and nothing of its own to configure.
export function connectionOptions(
  environment: NodeJS.ProcessEnv,
  use: "runtime" | "migration",
) {
  const database = parseDatabaseEnvironment(environment);
  return use === "migration"
    ? toPoolConfig(database, resolveMigrationUrl(database))
    : toPoolConfig(database);
}

// How each of a definition's numbers is called by pg-boss. `singleton` is its policy for "one active job per key".
export const queuePolicy = "singleton";

export function queueOptions(queue: QueueDefinition) {
  return {
    deleteAfterSeconds: queue.finishedRetentionSeconds,
    expireInSeconds: queue.runTimeoutSeconds,
    heartbeatSeconds: queue.heartbeatSeconds,
    retentionSeconds: queue.unclaimedRetentionSeconds,
    retryBackoff: true,
    retryDelay: queue.retryDelaySeconds,
    retryDelayMax: queue.retryDelayMaxSeconds,
    retryLimit: queue.retries,
  };
}

// The group every job of a queue is sent in, so the queue's concurrency is counted across workers.
export const queueGroup = (queue: QueueDefinition) => ({ id: queue.name });
