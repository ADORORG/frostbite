import {
  assetDerivatives,
  assets,
  parseDatabaseEnvironment,
  runMigrations,
} from "@frostbite/database";
import { waitFor } from "@frostbite/test-kit/wait-for";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { clearDatabase, database } from "./support/database.ts";
import { createScenario } from "./support/scenario.ts";
import { seedCompletedUpload, validPng } from "./support/seeds.ts";

const scenario = createScenario();

beforeAll(async () =>
  runMigrations(parseDatabaseEnvironment(process.env), () =>
    scenario.installQueue(),
  ),
);
beforeEach(async () => {
  await scenario.clearJobs();
  await clearDatabase();
});
afterAll(async () => {
  await scenario.clearJobs();
  await clearDatabase();
  await scenario.stop();
});

const stateOf = async (assetId: string) =>
  (await database.select().from(assets).where(eq(assets.id, assetId)))[0];
const reached = (assetId: string, state: string) => async () =>
  (await stateOf(assetId))?.processingState === state ? true : undefined;
const jobReached = (eventId: string, state: string) => async () =>
  (await scenario.jobOf(eventId))[0]?.state === state ? true : undefined;

async function upload(bytes: Buffer) {
  const seeded = await seedCompletedUpload({
    bytes,
    jobs: await scenario.jobs(),
  });
  scenario.storage.objects.set(seeded.objectKey, bytes);
  return seeded;
}

const ready = async () => {
  const response = await scenario.worker.handle(
    new Request("http://worker/ready"),
  );
  const { checks } = await response.json();
  return checks.find(({ name }: { name: string }) => name === "job-queue")
    .status;
};

describe("the upload pipeline through the real worker, database, and job queue", () => {
  it("keeps a completed upload queued while no worker runs, then processes it once", async () => {
    const { assetId, eventId } = await upload(validPng());
    expect(await scenario.jobOf(eventId)).toEqual([
      { retry_count: 0, state: "created" },
    ]);
    expect((await stateOf(assetId))?.processingState).toBe(
      "pending-validation",
    );
    expect(await ready()).toBe("failed");

    let whileRunning: string | undefined;
    const errors = await scenario.runJobsUntil(async () => {
      whileRunning = await ready();
      return jobReached(eventId, "completed")();
    });

    expect(errors).toEqual([]);
    expect(whileRunning).toBe("ok");
    expect(await ready()).toBe("failed");
    expect(await stateOf(assetId)).toMatchObject({
      contentSha256: expect.stringMatching(/^[0-9a-f]{64}$/u),
      heightPixels: 5,
      processingState: "processed",
      widthPixels: 7,
    });
    expect(
      await database
        .select()
        .from(assetDerivatives)
        .where(eq(assetDerivatives.assetId, assetId)),
    ).toHaveLength(2);
    expect(scenario.decoder.calls()).toBe(1);
  }, 120_000);

  it("completes the job of a rejected upload without processing it or retrying", async () => {
    const decoded = scenario.decoder.calls();
    const written = scenario.storage.writes.length;
    const { assetId, eventId } = await upload(
      Buffer.from("<svg xmlns='http://www.w3.org/2000/svg'></svg>"),
    );
    const errors = await scenario.runJobsUntil(
      jobReached(eventId, "completed"),
    );
    expect(errors).toEqual([]);
    expect(await stateOf(assetId)).toMatchObject({
      contentSha256: null,
      rejectionReason: "unsupported-format",
    });
    expect(await scenario.jobOf(eventId)).toEqual([
      { retry_count: 0, state: "completed" },
    ]);
    expect(scenario.decoder.calls()).toBe(decoded);
    expect(scenario.storage.writes).toHaveLength(written);
  }, 120_000);

  it("retries while storage fails, then leaves the job failed and the asset pending", async () => {
    await scenario.installQueue(1);
    scenario.storage.failReads(true);
    try {
      const { assetId, eventId } = await upload(validPng());
      const errors = await scenario.runJobsUntil(jobReached(eventId, "failed"));
      expect(errors).toHaveLength(2);
      expect(await scenario.jobOf(eventId)).toEqual([
        { retry_count: 1, state: "failed" },
      ]);
      expect(await stateOf(assetId)).toMatchObject({
        contentSha256: null,
        processingState: "pending-validation",
      });
    } finally {
      scenario.storage.failReads(false);
      await scenario.installQueue();
    }
  }, 120_000);

  it("processes on the retry when storage recovers", async () => {
    await scenario.installQueue(3);
    scenario.storage.failReads(true);
    try {
      const { assetId, eventId } = await upload(validPng());
      const errors: Error[] = [];
      const stop = new AbortController();
      const running = scenario.worker.runJobs(stop.signal, {
        onError: (error) => {
          errors.push(error);
          scenario.storage.failReads(false);
        },
      });
      try {
        await waitFor(
          reached(assetId, "processed"),
          60_000,
          "the processed asset",
        );
        await waitFor(
          jobReached(eventId, "completed"),
          30_000,
          "the finished job",
        );
      } finally {
        stop.abort();
        await running;
      }
      expect(errors).toHaveLength(1);
      expect(await scenario.jobOf(eventId)).toEqual([
        { retry_count: 1, state: "completed" },
      ]);
    } finally {
      scenario.storage.failReads(false);
      await scenario.installQueue();
    }
  }, 120_000);
});
