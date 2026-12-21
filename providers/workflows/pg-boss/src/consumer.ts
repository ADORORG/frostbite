import type {
  JobConsumer,
  JobConsumerFactory,
  JobHandler,
} from "@frostbite/jobs/queue";
import type { DomainEventEnvelope } from "@frostbite/events";
import { PgBoss } from "pg-boss";

import { connectionOptions, queueSchema } from "./settings.ts";

const millisecondsPerSecond = 1_000;

// Takes and runs jobs. It never changes the schema (the migration step owns that), and runs pg-boss's maintenance, which gives a
// silent worker's job to another and deletes finished jobs past their retention.
export function createPgBossConsumerFactory(
  environment: NodeJS.ProcessEnv,
): JobConsumerFactory {
  return {
    createConsumer({ onError }): JobConsumer {
      const boss = new PgBoss({
        ...connectionOptions(environment, "runtime"),
        createSchema: false,
        migrate: false,
        schedule: false,
        schema: queueSchema,
      });
      boss.on("error", onError);
      return {
        async consume(queue, handler: JobHandler) {
          // Taking from a queue that was never installed would only fail on every poll.
          if ((await boss.getQueue(queue.name)) === null)
            throw new Error(`Queue ${queue.name} is not installed.`);
          await boss.work<DomainEventEnvelope>(
            queue.name,
            {
              groupConcurrency: queue.concurrency,
              localConcurrency: queue.concurrency,
              pollingIntervalSeconds: queue.pollingIntervalSeconds,
            },
            async (jobs) => {
              for (const job of jobs) await handler(job.data);
            },
          );
        },
        async start() {
          await boss.start();
        },
        async stop(graceSeconds) {
          await boss.stop({ timeout: graceSeconds * millisecondsPerSecond });
        },
      };
    },
  };
}
