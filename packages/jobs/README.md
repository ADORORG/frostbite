# `@frostbite/jobs`

What background work there is and how it runs, independent of any queue product.

## Public API

- `@frostbite/jobs/queue` — the ports a queue provider implements (`JobProducer`, `JobConsumerFactory`, `JobInstaller`) and the
  `QueueDefinition` every queue is described by.
- `@frostbite/jobs/provider-service` — the capability names those ports are registered under.
- `@frostbite/jobs/asset-pipeline-queue` — the one queue so far: its definition, the job for a "process this asset" request, and the
  handler a worker runs.
- `@frostbite/jobs/install-queues` — `installQueues(providers)` installs every queue the application has. Add a new queue here.
- `@frostbite/jobs/consumer-loop` — keeps a consumer running until stopped, trying again when it cannot start.
- `@frostbite/jobs/asset-pipeline` — the work itself, `runAssetPipeline`; `@frostbite/jobs/activities` is what it calls.
- `@frostbite/jobs/drain-loop` — runs a bounded pass until stopped (again at once after work, idle delay after none, backoff after a
  failure), for the worker's sweeps.
- `@frostbite/jobs/policy` — the typed, overridable numbers: each queue's concurrency, retries, timeouts and retention, the shutdown grace,
  and the slow maintenance loop.

## Invariants

- A job carries identifiers only, never file content or a secret.
- A job is added in the same transaction as the change that asks for it.
- A handler is safe to run again. A failure retrying cannot fix completes the job and is reported; anything else is retried.

## Adding a queue

Add its policy to `workflow-policy.ts`, a module like `asset-pipeline-queue.ts` (definition, job, handler), its name to `applicationQueues`
in `install-queues.ts`, and take it in `apps/worker`. No provider changes.

## Verification

`typecheck`, `test:unit`, `test:integration`, `test:coverage`. The queue itself is tested in its provider against real PostgreSQL.

## Ownership

Platform engineering.
