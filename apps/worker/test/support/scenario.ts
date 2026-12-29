import "@frostbite/jobs/provider-service";
import {
  assetPipelineQueue,
  assetPipelineQueueName,
} from "@frostbite/jobs/asset-pipeline-queue";
import { resolveWorkflowPolicy } from "@frostbite/jobs/policy";
import {
  createProviderRegistry,
  defineProvider,
} from "@frostbite/plugin-kit/providers";
import { pgBossWorkflowProvider } from "@frostbite/provider-workflows-pg-boss/registration";
import { waitFor } from "@frostbite/test-kit/wait-for";
import type { UploadCleanupResult } from "@frostbite/uploads";
import { sql } from "drizzle-orm";

import { createWorkerRuntime, type WorkerRuntime } from "../../src/runtime.ts";
import { clearJobs, database } from "./database.ts";
import { countingProcessor, memoryStorage } from "./fakes.ts";
import { rowSweepLimits } from "./row-sweep-limits.ts";

// One provider that hands back a test's own service for one capability.
function fakeProvider<
  Capability extends
    "object-storage:s3-compatible" | "media-processing:image-derivatives",
>(id: string, capability: Capability, service: unknown) {
  const manifest = {
    capabilities: [capability],
    id,
    requiredDecisionGates: [],
    version: "1.0.0",
  };
  return defineProvider({
    load: async () => ({
      ...manifest,
      createServices: () => ({ [capability]: service }),
    }),
    manifest,
  });
}

// Everything a chain test needs, wired the way production wires it (the real job queue in the test database) except for the two ports
// faked at their boundary: object storage and the media decoder.
export function createScenario() {
  const storage = memoryStorage();
  const decoder = countingProcessor();
  const providers = createProviderRegistry([
    fakeProvider(
      "test-object-storage",
      "object-storage:s3-compatible",
      storage.storage,
    ),
    fakeProvider(
      "test-media-processing",
      "media-processing:image-derivatives",
      decoder.processor,
    ),
    pgBossWorkflowProvider,
  ]);
  const worker: WorkerRuntime = createWorkerRuntime({
    environment: process.env,
    providers,
    rowSweepLimits,
  });
  async function runCleanup(
    results: UploadCleanupResult[],
    check: () => Promise<true | undefined>,
    timeoutMs: number,
  ): Promise<void> {
    const stop = new AbortController();
    const running = worker.runCleanup(stop.signal, {
      onError: () => undefined,
      onResult: (result) => void results.push(result),
    });
    try {
      await waitFor(check, timeoutMs, "the expected cleanup state");
    } finally {
      stop.abort();
      await running;
    }
  }
  return {
    decoder,
    // Installs the queue as the release step does, then applies retry numbers short enough for a test to see them used up.
    async installQueue(
      retries: number = resolveWorkflowPolicy().assetPipeline.retries,
    ): Promise<void> {
      const installer = await providers.resolve(
        "workflow-orchestration:job-installer",
      );
      await installer.install([
        {
          ...assetPipelineQueue(resolveWorkflowPolicy()),
          pollingIntervalSeconds: 0.5,
          retries,
          retryDelayMaxSeconds: 1,
          retryDelaySeconds: 1,
        },
      ]);
    },
    // What the queue holds for one event.
    async jobOf(eventId: string) {
      const found = await database.execute<{
        retry_count: number;
        state: string;
      }>(
        sql`select state, retry_count from pgboss.job where name = ${assetPipelineQueueName} and id = ${eventId}`,
      );
      return found.rows;
    },
    clearJobs,
    // Runs the cleanup loop until `check` holds, then stops it.
    async runCleanupUntil(
      check: () => Promise<true | undefined>,
      timeoutMs = 30_000,
    ): Promise<readonly UploadCleanupResult[]> {
      const results: UploadCleanupResult[] = [];
      await runCleanup(results, check, timeoutMs);
      return results;
    },
    // Runs the cleanup loop until it has reported one pass that found work, then stops it.
    async runCleanupOnce(
      timeoutMs = 30_000,
    ): Promise<readonly UploadCleanupResult[]> {
      const results: UploadCleanupResult[] = [];
      await runCleanup(
        results,
        async () => (results.length > 0 ? true : undefined),
        timeoutMs,
      );
      return results;
    },
    // Takes jobs until `check` holds, then stops; answers what was reported as an error on the way.
    async runJobsUntil(
      check: () => Promise<true | undefined>,
      timeoutMs = 60_000,
    ): Promise<readonly Error[]> {
      const stop = new AbortController();
      const errors: Error[] = [];
      const running = worker.runJobs(stop.signal, {
        onError: (error) => errors.push(error),
      });
      try {
        await waitFor(check, timeoutMs, "the expected state");
      } finally {
        stop.abort();
        await running;
      }
      return errors;
    },
    jobs: () => providers.resolve("workflow-orchestration:job-producer"),
    providers,
    storage,
    stop: () => worker.close(),
    worker,
  };
}
