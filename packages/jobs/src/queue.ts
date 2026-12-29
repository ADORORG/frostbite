import type { DatabaseTransaction } from "@frostbite/database/connection";
import type { DomainEventEnvelope } from "@frostbite/events";
import { z } from "zod";

const positiveInteger = z.number().int().positive();

// How one queue treats its jobs. A queue is a typed record, never literals at a call site, so another kind of job adds a record and a
// handler and nothing in a provider changes. The bounds are what a queue provider can honour.
export const queuePolicySchema = z
  .strictObject({
    // How many of this queue's jobs run at once, counted across every worker.
    concurrency: z.number().int().min(1).max(64),
    // How long a finished (completed or failed) job is kept before it is deleted.
    finishedRetentionSeconds: positiveInteger,
    // A running job whose worker stays silent this long is given to another one.
    heartbeatSeconds: z.number().int().min(10),
    pollingIntervalSeconds: z.number().min(0.5),
    retries: z.number().int().min(0).max(20),
    // The delay before a retry doubles from this, up to the maximum.
    retryDelayMaxSeconds: positiveInteger,
    retryDelaySeconds: positiveInteger,
    // The longest one run may take, however alive its worker is.
    runTimeoutSeconds: positiveInteger,
    // How long a job nobody has picked up is kept: a worker outage shorter than this loses nothing.
    unclaimedRetentionSeconds: positiveInteger,
  })
  .refine(
    ({ retryDelayMaxSeconds, retryDelaySeconds }) =>
      retryDelayMaxSeconds >= retryDelaySeconds,
    {
      message: "Retry maximum must be at least the first retry delay.",
      path: ["retryDelayMaxSeconds"],
    },
  );

export const queueDefinitionSchema = queuePolicySchema.safeExtend({
  name: z.string().regex(/^[a-z][a-z0-9-]*$/),
});

export type QueueDefinition = Readonly<z.infer<typeof queueDefinitionSchema>>;

export interface Job {
  // What was asked for: identifiers only, never file content or a secret.
  readonly data: DomainEventEnvelope;
  // Sending the same id again adds nothing.
  readonly id: string;
  // Jobs of one queue that share a key run one at a time.
  readonly key: string;
}

export interface JobProducer {
  // Adds the job inside the caller's transaction: it exists if and only if that transaction commits.
  send(
    transaction: DatabaseTransaction,
    queue: QueueDefinition,
    job: Job,
  ): Promise<void>;
}

export interface JobInstaller {
  // Creates or upgrades the queue's own storage and applies the definitions. Safe to repeat.
  install(queues: readonly QueueDefinition[]): Promise<void>;
}

// Throwing retries the job; resolving completes it.
export type JobHandler = (data: DomainEventEnvelope) => Promise<void>;

export interface JobConsumer {
  consume(queue: QueueDefinition, handler: JobHandler): Promise<void>;
  // Fails when the queue's storage has not been installed.
  start(): Promise<void>;
  // Takes no more jobs and waits up to `graceSeconds` for the running ones; what is still running then is retried.
  stop(graceSeconds: number): Promise<void>;
}

export interface JobConsumerFactory {
  createConsumer(input: {
    // Told of the provider's own faults (a lost connection, a failed maintenance pass).
    onError(error: Error): void;
  }): JobConsumer;
}
