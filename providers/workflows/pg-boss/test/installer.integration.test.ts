import { PgBoss } from "pg-boss";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { createPgBossInstaller } from "../src/installer.ts";
import { queueSchema } from "../src/settings.ts";
import { environment, install, testQueue } from "./support/queue.ts";

const reader = new PgBoss({
  connectionString: environment.DATABASE_URL ?? "",
  schedule: false,
  schema: queueSchema,
  supervise: false,
});
const unreachable = "postgresql://nobody:nothing@127.0.0.1:1/none";

beforeAll(async () => {
  await install();
  await reader.start();
});
afterAll(async () => reader.stop());

describe("installing queues", () => {
  it("applies the definition, and a changed one on the next release", async () => {
    const queue = testQueue({ retries: 2, retryDelayMaxSeconds: 30 });
    await install(queue);
    await install(queue);
    expect(await reader.getQueue(queue.name)).toMatchObject({
      deleteAfterSeconds: 3_600,
      expireInSeconds: 120,
      heartbeatSeconds: 10,
      policy: "singleton",
      retentionSeconds: 7_200,
      retryBackoff: true,
      retryDelay: 1,
      retryDelayMax: 30,
      retryLimit: 2,
    });
    await install({ ...queue, retries: 7, runTimeoutSeconds: 60 });
    expect(await reader.getQueue(queue.name)).toMatchObject({
      expireInSeconds: 60,
      policy: "singleton",
      retryLimit: 7,
    });
  });

  it("uses the migration connection when there is one", async () => {
    const queue = testQueue();
    await createPgBossInstaller({
      ...environment,
      DATABASE_MIGRATION_URL: environment.DATABASE_URL,
      DATABASE_URL: unreachable,
    }).install([queue]);
    expect(await reader.getQueue(queue.name)).not.toBeNull();
  });

  it("is not brought down by an error pg-boss reports beside the call", async () => {
    const start = PgBoss.prototype.start;
    const spy = vi
      .spyOn(PgBoss.prototype, "start")
      .mockImplementationOnce(async function (this: PgBoss) {
        // With nothing listening, this would throw and end the release step.
        this.emit("error", new Error("idle connection lost"));
        return start.call(this);
      });
    const queue = testQueue();
    await install(queue);
    spy.mockRestore();
    expect(await reader.getQueue(queue.name)).not.toBeNull();
  });

  it("closes its pool when it cannot even start", async () => {
    const stop = vi.spyOn(PgBoss.prototype, "stop");
    await expect(
      createPgBossInstaller({
        ...environment,
        DATABASE_URL: unreachable,
      }).install([testQueue()]),
    ).rejects.toThrow();
    expect(stop).toHaveBeenCalledOnce();
    stop.mockRestore();
  });

  it("fails the release step when it cannot install", async () => {
    await expect(
      createPgBossInstaller({
        ...environment,
        DATABASE_URL: unreachable,
      }).install([testQueue()]),
    ).rejects.toThrow();
    // A queue pg-boss refuses (spaces in its name) is a failure too, not a skipped queue.
    await expect(install(testQueue({ name: "not a queue" }))).rejects.toThrow();
  });
});
