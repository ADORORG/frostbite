import { setTimeout as delay } from "node:timers/promises";

import {
  removeExpiredRows,
  type ExpiredRowCounts,
  type ExpiredRowLimits,
} from "@frostbite/database";
import {
  createDatabaseClient,
  createDatabasePool,
  databaseReadinessProbe,
  parseDatabaseEnvironment,
} from "@frostbite/database/connection";
import {
  createUploadCleanupResolver,
  type UploadCleanupResult,
} from "@frostbite/feature-uploads/cleanup";
import { createAssetPipelineResolver } from "@frostbite/feature-uploads/pipeline";
import { runReadiness } from "@frostbite/http/readiness";
import {
  assetPipelineQueue,
  createAssetPipelineHandler,
} from "@frostbite/jobs/asset-pipeline-queue";
import { runJobConsumer } from "@frostbite/jobs/consumer-loop";
import { runDrainLoop } from "@frostbite/jobs/drain-loop";
import {
  defaultMaintenanceLoopPolicy,
  consumerRetryDelayMs,
  resolveWorkflowPolicy,
} from "@frostbite/jobs/policy";
import { storageReadinessProbe } from "@frostbite/object-storage/readiness";
import type { ProviderRegistry } from "@frostbite/plugin-kit/providers";

import { createCleanupPass } from "./cleanup.ts";
import { connectJobConsumer } from "./jobs.ts";
import { log } from "./log.ts";
import { createRowSweepPass } from "./sweeps.ts";
import { createWorkerRoutes } from "./routes.ts";

export interface CleanupHandlers {
  onError(error: Error): void;
  // Called for every pass that found abandoned uploads, with what became of them.
  onResult(result: UploadCleanupResult): void;
}

export interface RowSweepHandlers {
  onError(error: Error): void;
  // Called for every pass that removed something, with what went from each table.
  onResult(counts: ExpiredRowCounts): void;
}

export interface JobHandlers {
  // A queue fault, or a job's failed run (which the queue retries or gives up on by its definition).
  onError(error: Error): void;
}

export interface WorkerRuntime {
  close(): Promise<void>;
  readonly handle: (request: Request) => Promise<Response>;
  // Removes abandoned uploads' private objects periodically until the signal aborts.
  runCleanup(signal: AbortSignal, handlers: CleanupHandlers): Promise<void>;
  // Removes finished rows (expired challenges and codes) periodically until the signal aborts.
  runRowSweeps(signal: AbortSignal, handlers: RowSweepHandlers): Promise<void>;
  // Takes and runs queued jobs until the signal aborts.
  runJobs(signal: AbortSignal, handlers: JobHandlers): Promise<void>;
}

// Resolves after `delayMs`, or early (without error) when the signal aborts.
const sleep = (delayMs: number, abort: AbortSignal): Promise<void> =>
  delay(delayMs, undefined, { signal: abort }).catch(() => undefined);

// Composes the worker from the provider registry and validated environment: the job consumer with
// its activities, the finished-row sweeps and the abandoned-upload cleanup. Provider services
// resolve lazily, so a missing provider setting surfaces on first use instead of at import.
export function createWorkerRuntime(dependencies: {
  readonly environment: NodeJS.ProcessEnv;
  readonly providers: ProviderRegistry;
  // How long finished rows are kept and how many one pass removes (the platform's `expiredRowPolicy`).
  readonly rowSweepLimits: ExpiredRowLimits;
}): WorkerRuntime {
  const { environment, providers, rowSweepLimits } = dependencies;
  const pool = createDatabasePool(parseDatabaseEnvironment(environment));
  const database = createDatabaseClient(pool);
  const activities = createAssetPipelineResolver(providers, { database });
  const policy = resolveWorkflowPolicy();
  let takingJobs = false;
  const cleanup = createUploadCleanupResolver(providers, { database });
  return {
    close: () => pool.end(),
    handle: createWorkerRoutes({
      readiness: () =>
        runReadiness(
          [
            databaseReadinessProbe(database),
            {
              check: async (signal) =>
                storageReadinessProbe(
                  await providers.resolve("object-storage:s3-compatible"),
                ).check(signal),
              name: "object-storage",
            },
            {
              check: async () => {
                if (!takingJobs) throw new Error("No jobs are being taken.");
              },
              name: "job-queue",
            },
          ],
          {
            onFailure: (name, error) =>
              log("error", `readiness: ${name} is not ready`, {
                error: error.message,
              }),
          },
        ),
    }),
    runCleanup: (signal, handlers) =>
      runDrainLoop(
        {
          failureMessage: "Cleanup failed.",
          onError: handlers.onError,
          pass: createCleanupPass({
            onResult: handlers.onResult,
            sweep: async () => (await cleanup()).sweep,
          }),
          signal,
          sleep,
        },
        defaultMaintenanceLoopPolicy,
      ),
    runRowSweeps: (signal, handlers) =>
      runDrainLoop(
        {
          failureMessage: "Row sweep failed.",
          onError: handlers.onError,
          pass: createRowSweepPass({
            clock: () => new Date(),
            onResult: handlers.onResult,
            remove: (now) => removeExpiredRows(database, now, rowSweepLimits),
          }),
          signal,
          sleep,
        },
        defaultMaintenanceLoopPolicy,
      ),
    runJobs: (signal, handlers) =>
      runJobConsumer({
        connect: () =>
          connectJobConsumer({
            handler: createAssetPipelineHandler({
              activities,
              onPermanentFailure: handlers.onError,
            }),
            onError: handlers.onError,
            providers,
            queue: assetPipelineQueue(policy),
          }),
        graceSeconds: policy.shutdownGraceSeconds,
        onError: handlers.onError,
        onRunning: (running) => {
          takingJobs = running;
        },
        retryDelayMs: consumerRetryDelayMs,
        signal,
        sleep,
      }),
  };
}
