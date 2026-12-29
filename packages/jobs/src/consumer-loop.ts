import type { JobConsumer } from "./queue.ts";

export interface ConsumerLoopDependencies {
  // Builds the consumer and registers its handlers. Built again after a failed start, so a provider that is unavailable now can
  // recover later.
  connect(): Promise<JobConsumer>;
  readonly graceSeconds: number;
  onError(error: Error): void;
  // Told whether jobs are being taken, for readiness.
  onRunning(running: boolean): void;
  // How long to wait after a failed start.
  readonly retryDelayMs: number;
  // Resolves after `delayMs`, or early when the signal aborts.
  sleep(delayMs: number, signal: AbortSignal): Promise<void>;
  readonly signal: AbortSignal;
}

// Keeps a consumer running until aborted. A start that fails (the queue not yet installed, the database away) is reported and tried
// again after the error delay, so one failure never stops the worker; once running, the provider polls by itself.
export async function runJobConsumer(
  dependencies: ConsumerLoopDependencies,
): Promise<void> {
  const { connect, graceSeconds, onError, onRunning, signal, sleep } =
    dependencies;
  while (!signal.aborted) {
    let consumer: JobConsumer;
    try {
      consumer = await connect();
    } catch (error) {
      onError(error instanceof Error ? error : new Error("Queue failed."));
      if (!signal.aborted) await sleep(dependencies.retryDelayMs, signal);
      continue;
    }
    onRunning(true);
    if (!signal.aborted)
      await new Promise<void>((resolve) => {
        signal.addEventListener("abort", () => resolve(), { once: true });
      });
    onRunning(false);
    // A stop that fails is reported; the worker still goes on to close what it holds.
    try {
      await consumer.stop(graceSeconds);
    } catch (error) {
      onError(error instanceof Error ? error : new Error("Queue stop failed."));
    }
  }
}
