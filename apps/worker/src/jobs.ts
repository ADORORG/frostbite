import "@frostbite/jobs/provider-service";
import type {
  JobConsumer,
  JobHandler,
  QueueDefinition,
} from "@frostbite/jobs/queue";
import type { ProviderRegistry } from "@frostbite/plugin-kit/providers";

// A started consumer taking one queue's jobs, or a failure with nothing left running. A job whose run fails is reported here, since
// the queue records it but tells no one, and is thrown on so the queue retries it.
export async function connectJobConsumer(input: {
  readonly handler: JobHandler;
  onError(error: Error): void;
  readonly providers: ProviderRegistry;
  readonly queue: QueueDefinition;
}): Promise<JobConsumer> {
  const factory = await input.providers.resolve(
    "workflow-orchestration:job-consumer",
  );
  const consumer = factory.createConsumer({ onError: input.onError });
  try {
    await consumer.start();
    await consumer.consume(input.queue, async (data) => {
      try {
        await input.handler(data);
      } catch (error) {
        input.onError(
          error instanceof Error ? error : new Error("Job failed."),
        );
        throw error;
      }
    });
  } catch (error) {
    // The failure that matters is the start's; a stop that fails on top of it must not replace it.
    await consumer.stop(0).catch(() => undefined);
    throw error;
  }
  return consumer;
}
