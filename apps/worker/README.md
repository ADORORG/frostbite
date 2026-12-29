# `worker`

The standalone background service: it runs the queued jobs, the abandoned-upload cleanup and the
finished-row sweeps. It is a second deployable beside the web app and shares the platform's typed environment inventory
(ADR-012, ADR-022).

## What it does

- **Queued jobs.** It takes jobs from the database queue through the registered queue provider and runs them: today, asset validation then
  derivative generation, from the uploads feature, at most the queue's `concurrency` at once. A failed run is logged (`job queue failed`)
  and retried by the queue; see `@frostbite/jobs` and the provider's README. If the queue cannot be taken from (not installed, database
  away) it says so and tries again.
- **Abandoned-upload cleanup.** A slow loop (five-minute idle delay, one-minute backoff after a
  failure; `defaultMaintenanceLoopPolicy`) removes the private objects of uploads that were never
  completed once their cleanup time has passed, and records it. Each pass logs what it found; failed
  removals are logged and retried on later passes. See `@frostbite/uploads` for the rules.
- **Finished-row sweeps.** A second slow loop (the same `defaultMaintenanceLoopPolicy`) removes rows that have finished their work, from
  `removeExpiredRows` in `@frostbite/database`, at most `expiredRowPolicy.batchSize` from each table per pass and again at once while a pass
  removed anything: expired wallet, passkey and passkey sign-in challenges; contact codes once they have expired **and** are older than the send limits'
  look-back (`contactCodeRetentionMs`, the send window: the limits count expired codes too, so an expired code inside the window is kept). A pass that
  removed something logs `expired rows removed` with the counts per table; a failed pass logs `row sweep failed` and backs off. It is its
  own loop so a storage outage in the upload cleanup cannot stop it.
- **Health.** `GET /health` answers `{ "status": "ok" }` and says nothing about dependencies. `GET /ready` checks the database, object
  storage and that jobs are being taken (`job-queue`).

## Structure

- `src/main.ts` — the process shell: signals, an HTTP listener, the runtime. Excluded from in-process
  coverage; a smoke test starts it as a real process.
- `src/runtime.ts` — composes the worker from the provider registry, environment and the row sweep limits: the job consumer, the cleanup
  loop and the row sweep loop. `src/sweeps.ts` is one sweep pass (its progress is the rows removed) and `src/sweep-limits.ts` turns the
  platform's `expiredRowPolicy` into the limits a removal takes.
- `src/jobs.ts`, `src/routes.ts`, `src/cleanup.ts`, `src/config.ts`, `src/log.ts` — starting the consumer, the health routes, one cleanup
  pass with injectable dependencies (it reports what it removed as its progress), the port, and the one log line format.

## Configuration

The environment inventory is the same as the web app's; `apps/worker/.env.example` mirrors it exactly.
`PORT` is a platform-injected system variable outside the inventory and defaults to 3001 locally.
Start with `pnpm --filter worker start` (reads `apps/worker/.env.local` when present).

## Operations

What a queue does (concurrency, retries, timeouts, retention) and the shutdown grace are typed policy in `@frostbite/jobs/policy`, not
environment; how long finished rows are kept and how many a sweep removes is `expiredRowPolicy` in `configs/expired-rows.ts`. The queue
needs only the database settings. A missing or invalid provider setting fails on first use, is logged, and does not stop the process. Each
media run buffers up to the upload size cap plus decoded pixels, and the asset queue's `concurrency` bounds how many run at once; a hard
memory limit belongs to the container. On SIGTERM it takes no new job and waits `shutdownGraceSeconds` for running ones; what is still
running is retried.

## Tests

`test:unit` covers configuration, routing, the consumer's start, the sweeps and the runtime. `test:integration` runs against real
PostgreSQL and the real queue: an upload completion to a processed asset, a job waiting while no worker runs, retries with storage failing
and recovering, a rejected upload, abandoned-upload cleanup (including a storage outage and a later run), the finished-row sweeps in
batches, and the real process. Platform engineering owns this service.

## Ownership

Platform operations.
