import {
  parseDatabaseEnvironment,
  runMigrations,
  walletChallenges,
} from "@frostbite/database";
import { walletChallengeRow } from "@frostbite/database/test-expired-rows";
import { freePort } from "@frostbite/test-kit/docker";
import { startServiceProcess } from "@frostbite/test-kit/service-process";
import { waitFor } from "@frostbite/test-kit/wait-for";
import { beforeAll, describe, expect, it } from "vitest";

import { clearJobs, database } from "./support/database.ts";
import { createScenario } from "./support/scenario.ts";

// Starts the real entry point as a process, against the real database and its installed job queue. The storage settings are invalid, so
// every cleanup pass fails; the worker must stay up, report that it is taking jobs, keep answering liveness, log without secrets, and stop
// cleanly on SIGTERM. Secret values are planted in the environment and must never appear in a log line (a message may name a missing
// setting, which is not a secret). A challenge that expired before the process started is there for the row sweep to find: it must be
// removed and reported, which shows the sweep is running.
const sentinels = ["sentinel-r2-secret-value", "sentinel-r2-key-id-value"];
const minute = 60_000;
beforeAll(async () => {
  const scenario = createScenario();
  await runMigrations(parseDatabaseEnvironment(process.env), () =>
    scenario.installQueue(),
  );
  await scenario.stop();
  // The process under test takes whatever is queued, and its storage is deliberately invalid: it starts with an empty queue.
  await clearJobs();
});

describe("the worker process", () => {
  it("starts, takes jobs, sweeps expired rows, logs safely, and stops on SIGTERM", async () => {
    await database.delete(walletChallenges);
    await database
      .insert(walletChallenges)
      .values(walletChallengeRow(new Date(), 10 * minute, 5 * minute));
    const port = await freePort();
    const env: NodeJS.ProcessEnv = {
      ...process.env,
      PORT: String(port),
      R2_ACCESS_KEY_ID: sentinels[1],
      R2_ENDPOINT: "http://storage.invalid.example.test",
      R2_SECRET_ACCESS_KEY: sentinels[0],
    };
    const worker = await startServiceProcess({
      cwd: new URL("..", import.meta.url),
      entry: "src/main.ts",
      env,
      readyLine: "worker listening",
    });
    try {
      await waitFor(
        () =>
          worker.lines().some((line) => line.includes("cleanup pass failed"))
            ? true
            : undefined,
        30_000,
        'a "cleanup pass failed" line',
      );
      expect((await fetch(`http://127.0.0.1:${port}/health`)).status).toBe(200);
      await waitFor(
        async () => {
          const { checks } = await (
            await fetch(`http://127.0.0.1:${port}/ready`)
          ).json();
          return checks.some(
            (check: { name: string; status: string }) =>
              check.name === "job-queue" && check.status === "ok",
          )
            ? true
            : undefined;
        },
        30_000,
        "the job queue to report ready",
      );
      expect(
        worker.lines().filter((line) => line.includes("job queue failed")),
      ).toEqual([]);
      // The row sweep runs against the real database in the same process: it removes the expired challenge, says so, and does not fail.
      await waitFor(
        () =>
          worker
            .lines()
            .some(
              (line) =>
                line.includes("expired rows removed") &&
                line.includes('"walletChallenges":1'),
            )
            ? true
            : undefined,
        30_000,
        'an "expired rows removed" line',
      );
      expect(await database.select().from(walletChallenges)).toEqual([]);
      expect(
        worker.lines().filter((line) => line.includes("row sweep failed")),
      ).toEqual([]);
      expect(await worker.stop()).toBe(0);
      const lines = worker.lines();
      expect(lines.some((line) => line.includes("worker stopped"))).toBe(true);
      for (const line of lines) {
        const entry: unknown = JSON.parse(line);
        expect(entry).toMatchObject({
          level: expect.stringMatching(/^(error|info)$/u),
          message: expect.any(String),
        });
        expect(line).not.toContain(process.env.DATABASE_URL ?? "never-set");
        expect(line).not.toMatch(/password/iu);
        for (const sentinel of sentinels) expect(line).not.toContain(sentinel);
      }
    } finally {
      await worker.stop();
    }
  }, 120_000);
});
