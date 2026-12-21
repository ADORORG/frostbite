import {
  createDatabaseClient,
  createDatabasePool,
  parseDatabaseEnvironment,
} from "@frostbite/database";
import { describe, expect, it } from "vitest";

import { pgBossProducer } from "../src/producer.ts";
import {
  database,
  environment,
  install,
  jobsOf,
  send,
  testJob,
  testQueue,
} from "./support/queue.ts";

describe("sending a job", () => {
  it("adds it when the caller's transaction commits, grouped by queue and keyed", async () => {
    const queue = testQueue();
    await install(queue);
    const job = testJob("asset-1");
    await send(queue, job);
    expect(await jobsOf(queue)).toEqual([
      {
        group_id: queue.name,
        id: job.id,
        retry_count: 0,
        singleton_key: "asset-1",
        state: "created",
      },
    ]);
  });

  it("adds nothing when the caller's transaction rolls back", async () => {
    const queue = testQueue();
    await install(queue);
    await expect(
      database.transaction(async (transaction) => {
        await pgBossProducer.send(transaction, queue, testJob("asset-1"));
        throw new Error("the rest of the change failed");
      }),
    ).rejects.toThrow("the rest of the change failed");
    expect(await jobsOf(queue)).toEqual([]);
  });

  it("adds a job once however often it is sent", async () => {
    const queue = testQueue();
    await install(queue);
    const job = testJob("asset-1");
    await send(queue, job);
    await send(queue, job, job);
    expect(await jobsOf(queue)).toHaveLength(1);
  });

  it("needs no connection beyond the transaction's own, even from a full pool", async () => {
    const queue = testQueue();
    await install(queue);
    const pool = createDatabasePool({
      ...parseDatabaseEnvironment(environment),
      DATABASE_ACQUIRE_TIMEOUT_MS: 2_000,
      DATABASE_POOL_MAX: 1,
    });
    try {
      const only = createDatabaseClient(pool);
      await Promise.all(
        ["a", "b", "c"].map((key) =>
          only.transaction((transaction) =>
            pgBossProducer.send(transaction, queue, testJob(key)),
          ),
        ),
      );
    } finally {
      await pool.end();
    }
    expect(await jobsOf(queue)).toHaveLength(3);
  });

  it("fails the caller's transaction when the queue was never installed", async () => {
    await install();
    await expect(send(testQueue(), testJob("asset-1"))).rejects.toThrow();
  });
});
