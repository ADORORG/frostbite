import { waitFor } from "@frostbite/test-kit/wait-for";
import { PgBoss } from "pg-boss";
import { describe, expect, it } from "vitest";

import { createPgBossConsumerFactory } from "../src/consumer.ts";
import { queueSchema } from "../src/settings.ts";
import {
  environment,
  install,
  jobsOf,
  send,
  testJob,
  testQueue,
} from "./support/queue.ts";

describe("a worker that dies with a job", () => {
  it("loses it to a live worker once it has been silent for the heartbeat", async () => {
    // A run timeout far beyond the wait: only the heartbeat can give the job away in time.
    const queue = testQueue({ runTimeoutSeconds: 3_600 });
    await install(queue);
    const job = testJob("asset-1");
    await send(queue, job);
    // Takes the job and never says anything again: what a killed process leaves behind.
    const dead = new PgBoss({
      connectionString: environment.DATABASE_URL ?? "",
      schedule: false,
      schema: queueSchema,
      supervise: false,
    });
    await dead.start();
    expect(await dead.fetch(queue.name)).toHaveLength(1);
    await dead.stop({ graceful: false });
    expect((await jobsOf(queue))[0]?.state).toBe("active");

    const alive = createPgBossConsumerFactory(environment).createConsumer({
      onError: () => undefined,
    });
    await alive.start();
    try {
      const taken: string[] = [];
      await alive.consume(queue, async (data) => void taken.push(data.eventId));
      await waitFor(
        () => (taken.length > 0 ? true : undefined),
        90_000,
        "redelivery",
      );
      expect(taken).toEqual([job.id]);
    } finally {
      await alive.stop(1);
    }
  }, 100_000);
});
