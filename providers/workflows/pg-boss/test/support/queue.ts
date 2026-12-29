import { randomUUID } from "node:crypto";

import {
  createDatabaseClient,
  createDatabasePool,
  parseDatabaseEnvironment,
} from "@frostbite/database";
import { domainEventEnvelopeSchema } from "@frostbite/events";
import type { Job, QueueDefinition } from "@frostbite/jobs/queue";
import { sql } from "drizzle-orm";

import { createPgBossInstaller } from "../../src/installer.ts";
import { pgBossProducer } from "../../src/producer.ts";

export const environment = process.env;

export const database = createDatabaseClient(
  createDatabasePool(parseDatabaseEnvironment(environment)),
);

// A queue of its own for each use, so test files running side by side never take each other's jobs.
export function testQueue(
  change: Partial<QueueDefinition> = {},
): QueueDefinition {
  return {
    concurrency: 2,
    finishedRetentionSeconds: 3_600,
    heartbeatSeconds: 10,
    name: `test-${randomUUID()}`,
    pollingIntervalSeconds: 0.5,
    retries: 2,
    retryDelayMaxSeconds: 1,
    retryDelaySeconds: 1,
    runTimeoutSeconds: 120,
    unclaimedRetentionSeconds: 7_200,
    ...change,
  };
}

export const install = (...queues: QueueDefinition[]) =>
  createPgBossInstaller(environment).install(queues);

export function testJob(key: string, id: string = randomUUID()): Job {
  return {
    data: domainEventEnvelopeSchema.parse({
      causationId: null,
      correlationId: randomUUID(),
      eventId: id,
      name: "test.job.requested.v1",
      occurredAt: new Date().toISOString(),
      payload: { keyId: key },
      schemaVersion: 1,
    }),
    id,
    key,
  };
}

export const send = (queue: QueueDefinition, ...jobs: Job[]) =>
  database.transaction(async (transaction) => {
    for (const job of jobs) await pgBossProducer.send(transaction, queue, job);
  });

export async function jobsOf(queue: QueueDefinition) {
  const found = await database.execute<{
    group_id: string;
    id: string;
    retry_count: number;
    singleton_key: string;
    state: string;
  }>(
    sql`select id, state, retry_count, singleton_key, group_id from pgboss.job where name = ${queue.name} order by created_on, id`,
  );
  return found.rows;
}

// A second, empty database on the same server, for what must happen before a queue is installed or after it is gone.
export async function emptyDatabase(): Promise<NodeJS.ProcessEnv> {
  const name = `queue_${randomUUID().replaceAll("-", "")}`;
  await database.execute(sql.raw(`create database ${name}`));
  const url = new URL(environment.DATABASE_URL ?? "");
  url.pathname = `/${name}`;
  return { ...environment, DATABASE_URL: url.toString() };
}

const deadlockDetected = "40P01";
const dropAttempts = 5;

// Removes the queue's schema from under a running worker. Postgres picks one side of a lock-order clash with the worker's poll and
// cancels it, and says so with this code: that is the case to try again, once the worker's statement is out of the way.
export async function dropQueueSchema(
  target: Pick<typeof database, "execute">,
  attempt = 1,
): Promise<void> {
  try {
    await target.execute(sql`drop schema pgboss cascade`);
  } catch (error) {
    const cause = error instanceof Error ? error.cause : undefined;
    const code =
      cause instanceof Error && "code" in cause ? cause.code : undefined;
    if (code !== deadlockDetected || attempt >= dropAttempts) throw error;
    await dropQueueSchema(target, attempt + 1);
  }
}
