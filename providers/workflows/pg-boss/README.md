# `@frostbite/provider-workflows-pg-boss`

The job queue, on the application's own PostgreSQL ([pg-boss](https://github.com/timgit/pg-boss), ADR-022). It implements the three ports of
`@frostbite/jobs/queue`, and it is the only place that knows pg-boss.

## Public API

`@frostbite/provider-workflows-pg-boss/registration` registers these capabilities:

- `workflow-orchestration:job-producer` — adds a job inside the caller's database transaction, so the job exists if and only if the change
  does. It is never started and uses no connection beyond the transaction's own.
- `workflow-orchestration:job-consumer` — the worker's side: takes jobs, and runs pg-boss's maintenance (a silent worker's job goes to
  another; finished jobs are deleted after their retention).
- `workflow-orchestration:job-installer` — creates or upgrades the queue's schema (`pgboss`) and applies each queue's definition. It runs
  in the release step (`pnpm --filter web migrate`), under the migration lock.

## Dependencies and configuration

`pg-boss`, `drizzle-orm`, `@frostbite/database` and `@frostbite/jobs`. It has no settings of its own: it connects with the application's
`DATABASE_*` settings, and installs over `DATABASE_MIGRATION_URL` when one is set. It works over a direct connection and through a
transaction-mode pooler. What a queue does (concurrency, retries, timeouts, retention) is its definition in `@frostbite/jobs`.

## Invariants

- At most one active job per key in a queue, and no more than the queue's `concurrency` across all workers.
- Delivery is at least once: a handler must be safe to run again. A job whose worker dies is given to another after `heartbeatSeconds`
  (pg-boss looks about once a minute, so allow that on top).
- Sending a job id again adds nothing while the first is still stored.
- Only the release step changes the schema. On a database without it a worker takes no jobs: it says so, tries again, and reports not ready.
- A queue's policy cannot change once created; every other number is applied again at each release.

## Tests

`test:integration` runs against a real PostgreSQL: install and upgrade, the transaction rules, concurrency across two consumers, retries,
stopping, and redelivery after a dead worker (that one waits out a real heartbeat, about a minute). Run `typecheck`, `test:unit`,
`test:integration` and `test:coverage`.

## Ownership

Platform engineering.
