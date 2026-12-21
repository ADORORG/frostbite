import type { JobProducer } from "@frostbite/jobs/queue";
import { sql } from "drizzle-orm";
import { fromDrizzle, PgBoss } from "pg-boss";

import { queueGroup, queueSchema } from "./settings.ts";

// A sender only: it is never started, so it migrates nothing, runs no timer and takes no job. One is made for each send over the
// caller's transaction, so both of its statements (reading the queue's row, inserting the job) run on the connection the caller
// already holds: a second one from the pool could wait for ever on a pool full of transactions doing the same. That sending works
// unstarted is checked by this provider's tests.
export const pgBossProducer: JobProducer = {
  async send(transaction, queue, job) {
    const db = fromDrizzle(transaction, sql);
    await new PgBoss({ db, schema: queueSchema }).send(queue.name, job.data, {
      db,
      group: queueGroup(queue),
      id: job.id,
      singletonKey: job.key,
    });
  },
};
