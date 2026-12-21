import { waitFor } from "@frostbite/test-kit/wait-for";
import { drizzle } from "drizzle-orm/node-postgres";
import { afterEach, describe, expect, it } from "vitest";

import { createPgBossConsumerFactory } from "../src/consumer.ts";
import { createPgBossInstaller } from "../src/installer.ts";
import {
  dropQueueSchema,
  emptyDatabase,
  environment,
  install,
  jobsOf,
  send,
  testJob,
  testQueue,
} from "./support/queue.ts";

const open: { stop(graceSeconds: number): Promise<void> }[] = [];
const errors: Error[] = [];

async function consumer(env: NodeJS.ProcessEnv = environment) {
  const made = createPgBossConsumerFactory(env).createConsumer({
    onError: (error) => errors.push(error),
  });
  await made.start();
  open.push(made);
  return made;
}
afterEach(async () => {
  await Promise.all(open.splice(0).map((each) => each.stop(1)));
  errors.length = 0;
});

const pause = (ms: number) => new Promise((done) => setTimeout(done, ms));
const allIn =
  (queue: ReturnType<typeof testQueue>, state: string, count: number) =>
  async () =>
    (await jobsOf(queue)).filter((job) => job.state === state).length === count
      ? true
      : undefined;

describe("taking jobs", () => {
  it("hands the sent data to the handler and completes the job", async () => {
    const queue = testQueue();
    await install(queue);
    const job = testJob("asset-1");
    await send(queue, job);
    const seen: unknown[] = [];
    await (
      await consumer()
    ).consume(queue, async (data) => void seen.push(data));
    await waitFor(allIn(queue, "completed", 1), 20_000, "completion");
    expect(seen).toEqual([job.data]);
  });

  it("runs one job per key at a time and no more than the queue's concurrency across workers", async () => {
    const queue = testQueue({ concurrency: 2 });
    await install(queue);
    const running = new Map<string, number>();
    let total = 0;
    let peak = 0;
    let keyPeak = 0;
    const handler = async (data: { payload: unknown }) => {
      const key = JSON.stringify(data.payload);
      running.set(key, (running.get(key) ?? 0) + 1);
      total += 1;
      peak = Math.max(peak, total);
      keyPeak = Math.max(keyPeak, running.get(key) ?? 0);
      await pause(300);
      running.set(key, (running.get(key) ?? 0) - 1);
      total -= 1;
    };
    await (await consumer()).consume(queue, handler);
    await (await consumer()).consume(queue, handler);
    await send(
      queue,
      ...Array.from({ length: 12 }, (_, index) =>
        testJob(`asset-${index % 3}`),
      ),
    );
    await waitFor(allIn(queue, "completed", 12), 60_000, "all completions");
    expect({ keyPeak, peak }).toEqual({ keyPeak: 1, peak: 2 });
  }, 90_000);

  it("retries a job whose handler throws, as often as the queue says, then leaves it failed", async () => {
    const queue = testQueue({ retries: 1 });
    await install(queue);
    await send(queue, testJob("asset-1"));
    let attempts = 0;
    await (
      await consumer()
    ).consume(queue, async () => {
      attempts += 1;
      throw new Error("storage down");
    });
    await waitFor(allIn(queue, "failed", 1), 30_000, "the failure");
    expect(attempts).toBe(2);
    expect((await jobsOf(queue))[0]?.retry_count).toBe(1);
  }, 60_000);

  it("waits for a running job when stopped within the grace period", async () => {
    const queue = testQueue();
    await install(queue);
    await send(queue, testJob("asset-1"));
    let started = false;
    const made = await consumer();
    await made.consume(queue, async () => {
      started = true;
      await pause(1_500);
    });
    await waitFor(() => (started ? true : undefined), 20_000, "the start");
    await made.stop(20);
    expect((await jobsOf(queue))[0]?.state).toBe("completed");
  });

  it("leaves a job still running at the end of the grace period to be retried", async () => {
    const queue = testQueue();
    await install(queue);
    await send(queue, testJob("asset-1"));
    let started = false;
    let release = () => undefined as void;
    const made = await consumer();
    await made.consume(queue, () => {
      started = true;
      return new Promise<void>((resolve) => {
        release = resolve;
      });
    });
    await waitFor(() => (started ? true : undefined), 20_000, "the start");
    await made.stop(1);
    release();
    expect((await jobsOf(queue))[0]?.state).toBe("retry");
  });

  it("refuses to take from a queue that was never installed", async () => {
    await install();
    await expect(
      (await consumer()).consume(testQueue(), async () => undefined),
    ).rejects.toThrow("is not installed");
  });

  it("refuses to start before the release step, and reports a queue that goes away under it", async () => {
    const env = await emptyDatabase();
    await expect(consumer(env)).rejects.toThrow("not installed");
    const queue = testQueue();
    await createPgBossInstaller(env).install([queue]);
    await (await consumer(env)).consume(queue, async () => undefined);
    const direct = drizzle(env.DATABASE_URL ?? "");
    await dropQueueSchema(direct);
    await waitFor(
      () => (errors.length > 0 ? true : undefined),
      20_000,
      "a reported fault",
    );
    await direct.$client.end();
  }, 60_000);
});
