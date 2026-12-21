import type { JobInstaller } from "@frostbite/jobs/queue";
import { PgBoss } from "pg-boss";

import {
  connectionOptions,
  queueOptions,
  queuePolicy,
  queueSchema,
} from "./settings.ts";

// Creates or upgrades pg-boss's schema and applies each queue's definition. It runs in the locked migration step, over the migration
// connection, and leaves nothing running.
export function createPgBossInstaller(
  environment: NodeJS.ProcessEnv,
): JobInstaller {
  return {
    async install(queues) {
      const boss = new PgBoss({
        ...connectionOptions(environment, "migration"),
        registerInstance: false,
        schedule: false,
        schema: queueSchema,
        supervise: false,
      });
      // A failure also arrives as an event; the call that hit it rejects with it, which is what stops the step.
      boss.on("error", () => undefined);
      // Started inside, so a start that fails still closes the pool it opened.
      try {
        await boss.start();
        for (const queue of queues) {
          const options = queueOptions(queue);
          await boss.createQueue(queue.name, {
            ...options,
            policy: queuePolicy,
          });
          // Creating an existing queue changes nothing, so a changed definition is applied here (its policy cannot change).
          await boss.updateQueue(queue.name, options);
        }
      } finally {
        await boss.stop();
      }
    },
  };
}
