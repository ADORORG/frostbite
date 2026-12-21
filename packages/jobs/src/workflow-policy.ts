import { z } from "zod";

import { queuePolicySchema } from "./queue.ts";

// Each queue's retry, concurrency and timing numbers; its name belongs to the job it carries.
const workflowPolicySchema = z.strictObject({
  assetPipeline: queuePolicySchema,
  // How long a stopping worker waits for the jobs it is running.
  shutdownGraceSeconds: z.number().int().positive(),
});

export type WorkflowPolicy = Readonly<z.infer<typeof workflowPolicySchema>>;

const day = 24 * 60 * 60;

export const defaultWorkflowPolicy: WorkflowPolicy = Object.freeze({
  assetPipeline: Object.freeze({
    // Each media run buffers the source plus decoded pixels, so concurrency is bounded here.
    concurrency: 2,
    finishedRetentionSeconds: 7 * day,
    heartbeatSeconds: 60,
    pollingIntervalSeconds: 2,
    retries: 4,
    retryDelayMaxSeconds: 300,
    retryDelaySeconds: 10,
    runTimeoutSeconds: 15 * 60,
    unclaimedRetentionSeconds: 30 * day,
  }),
  shutdownGraceSeconds: 30,
});

export function resolveWorkflowPolicy(
  overrides: Partial<WorkflowPolicy> = {},
): WorkflowPolicy {
  return Object.freeze(
    workflowPolicySchema.parse({ ...defaultWorkflowPolicy, ...overrides }),
  );
}

export const drainLoopPolicySchema = z
  .object({
    errorDelayMs: z.number().int().positive(),
    idleDelayMs: z.number().int().positive(),
  })
  .strict();

export type DrainLoopPolicy = z.infer<typeof drainLoopPolicySchema>;

// Housekeeping sweeps (abandoned uploads) have no latency target: eligibility is measured in hours, so
// they poll slowly and back off for a minute after a failure.
export const defaultMaintenanceLoopPolicy: DrainLoopPolicy = Object.freeze(
  drainLoopPolicySchema.parse({ errorDelayMs: 60_000, idleDelayMs: 300_000 }),
);

// How long the worker waits before trying again to start taking jobs.
export const consumerRetryDelayMs = 5_000;
