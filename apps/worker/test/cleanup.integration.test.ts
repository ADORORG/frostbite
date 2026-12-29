import {
  parseDatabaseEnvironment,
  runMigrations,
  uploadIntents,
} from "@frostbite/database";
import { defaultUploadPolicy } from "@frostbite/shared/uploads";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { clearDatabase, clearJobs, database } from "./support/database.ts";
import { createScenario } from "./support/scenario.ts";
import {
  seedAbandonedUpload,
  seedCompletedUpload,
  validPng,
} from "./support/seeds.ts";

// A completed upload queues a job, so the queue has to be installed.
beforeAll(async () => {
  const scenario = createScenario();
  await runMigrations(parseDatabaseEnvironment(process.env), () =>
    scenario.installQueue(),
  );
  await scenario.stop();
});
beforeEach(clearDatabase);
afterAll(async () => {
  await clearJobs();
  await clearDatabase();
});

const intent = async (id: string) =>
  (
    await database.select().from(uploadIntents).where(eq(uploadIntents.id, id))
  )[0];
const removed = (id: string) => async () =>
  (await intent(id))?.objectRemovedAt === null ? undefined : true;

describe("abandoned upload cleanup through the real worker and database", () => {
  it("removes an abandoned upload's object and records it, and leaves every other upload alone", async () => {
    const scenario = createScenario();
    try {
      const bytes = validPng();
      const abandoned = await seedAbandonedUpload({
        bytes,
        storage: scenario.storage,
      });
      const neverStarted = await seedAbandonedUpload({
        storage: scenario.storage,
      });
      const completed = await seedCompletedUpload({
        bytes,
        jobs: await scenario.jobs(),
      });
      scenario.storage.objects.set(completed.objectKey, bytes);
      const results = await scenario.runCleanupUntil(
        removed(neverStarted.intentId),
      );
      expect(await intent(abandoned.intentId)).toMatchObject({
        objectRemovedAt: expect.any(Date),
        state: "abandoned",
      });
      expect(scenario.storage.objects.has(abandoned.objectKey)).toBe(false);
      expect(scenario.storage.deletions.sort()).toEqual(
        [abandoned.objectKey, neverStarted.objectKey].sort(),
      );
      // The completed upload and its object are untouched.
      expect(await intent(completed.intentId)).toMatchObject({
        objectRemovedAt: null,
        state: "completed",
      });
      expect(scenario.storage.objects.has(completed.objectKey)).toBe(true);
      expect(results[0]).toMatchObject({ failures: [], removed: 2 });
    } finally {
      await scenario.stop();
    }
  });

  it("drains a backlog in policy-sized batches, the next one straight away", async () => {
    const scenario = createScenario();
    try {
      const backlog = defaultUploadPolicy.cleanupBatchSize + 1;
      const seeded = await Promise.all(
        Array.from({ length: backlog }, () =>
          seedAbandonedUpload({ storage: scenario.storage }),
        ),
      );
      const results = await scenario.runCleanupUntil(async () =>
        (await database.select().from(uploadIntents)).every(
          ({ objectRemovedAt }) => objectRemovedAt !== null,
        )
          ? true
          : undefined,
      );
      expect(results.map(({ claimed }) => claimed)).toEqual([
        defaultUploadPolicy.cleanupBatchSize,
        1,
      ]);
      expect(scenario.storage.deletions).toHaveLength(seeded.length);
    } finally {
      await scenario.stop();
    }
  });

  it("keeps an abandoned upload pending through a storage outage and removes it once storage returns", async () => {
    const scenario = createScenario();
    try {
      const abandoned = await seedAbandonedUpload({
        bytes: validPng(),
        storage: scenario.storage,
      });
      scenario.storage.failDeletes(true);
      const outage = await scenario.runCleanupOnce();
      expect(await intent(abandoned.intentId)).toMatchObject({
        objectRemovedAt: null,
        state: "abandoned",
      });
      expect(scenario.storage.objects.has(abandoned.objectKey)).toBe(true);
      expect(outage).toHaveLength(1);
      expect(outage[0]).toMatchObject({ claimed: 1, removed: 0 });
      expect(outage[0]?.failures).toHaveLength(1);
      // The failure is recorded and the next try put off, so a key that always fails does not take a place in every pass.
      const failed = await intent(abandoned.intentId);
      expect(failed?.cleanupAttempts).toBe(1);
      expect(failed?.cleanupRetryAt?.getTime()).toBeGreaterThan(Date.now());
      // Once the wait has passed, a later run (after a restart, say) finds it again and finishes the job.
      await database
        .update(uploadIntents)
        .set({ cleanupRetryAt: new Date(Date.now() - 1_000) })
        .where(eq(uploadIntents.id, abandoned.intentId));
      scenario.storage.failDeletes(false);
      await scenario.runCleanupUntil(removed(abandoned.intentId));
      expect(scenario.storage.objects.has(abandoned.objectKey)).toBe(false);
    } finally {
      await scenario.stop();
    }
  });
});
