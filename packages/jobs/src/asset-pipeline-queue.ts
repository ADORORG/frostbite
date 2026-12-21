import { domainEventEnvelopeSchema } from "@frostbite/events";
import {
  assetProcessingRequestedEvent,
  assetProcessingRequestedPayloadSchema,
} from "@frostbite/shared/uploads";

import type { AssetPipelineActivities } from "./pipeline-activities.ts";
import { PermanentWorkflowError, runAssetPipeline } from "./asset-pipeline.ts";
import { queueDefinitionSchema, type Job, type JobHandler } from "./queue.ts";
import type { WorkflowPolicy } from "./workflow-policy.ts";

export const assetPipelineQueueName = "asset-pipeline";

export function assetPipelineQueue(policy: WorkflowPolicy) {
  return queueDefinitionSchema.parse({
    ...policy.assetPipeline,
    name: assetPipelineQueueName,
  });
}

const notARequest = "Job is not a processing request.";
const requestSchema = domainEventEnvelopeSchema.refine(
  ({ name }) => name === assetProcessingRequestedEvent.name,
  notARequest,
);

// The request and the asset it names, from untrusted job data; undefined when it is not a processing request.
function processingRequest(data: Job["data"]) {
  const request = requestSchema.safeParse(data);
  if (!request.success) return undefined;
  const payload = assetProcessingRequestedPayloadSchema.safeParse(
    request.data.payload,
  );
  return payload.success
    ? { assetId: payload.data.assetId, envelope: request.data }
    : undefined;
}

// The job for one "process this asset" request: at most one run per asset at a time, and the event's id as the job's. The event is
// checked here, so nothing malformed is ever queued.
export function assetPipelineJob(data: Job["data"]): Job {
  const request = processingRequest(data);
  if (!request) throw new Error(notARequest);
  const { assetId, envelope } = request;
  return { data: envelope, id: envelope.eventId, key: assetId };
}

// What a worker does with such a job. A failure retrying cannot fix (a job that is not a processing request, an asset that does not
// exist) is reported and completes the job; anything else is thrown, so the queue retries it.
export function createAssetPipelineHandler(input: {
  readonly activities: () => Promise<AssetPipelineActivities>;
  onPermanentFailure(error: Error): void;
}): JobHandler {
  return async (data) => {
    try {
      const request = processingRequest(data);
      if (!request) throw new PermanentWorkflowError(notARequest);
      await runAssetPipeline({
        activities: await input.activities(),
        assetId: request.assetId,
      });
    } catch (error) {
      if (!(error instanceof PermanentWorkflowError)) throw error;
      input.onPermanentFailure(error);
    }
  };
}
