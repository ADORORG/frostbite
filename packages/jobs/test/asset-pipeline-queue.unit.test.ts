import { domainEventEnvelopeSchema } from "@frostbite/events";
import { assetProcessingRequestedEvent } from "@frostbite/shared/uploads";
import { describe, expect, it } from "vitest";

import { PermanentWorkflowError } from "../src/asset-pipeline.ts";
import {
  assetPipelineJob,
  assetPipelineQueue,
  createAssetPipelineHandler,
} from "../src/asset-pipeline-queue.ts";
import type { AssetPipelineActivities } from "../src/pipeline-activities.ts";
import { resolveWorkflowPolicy } from "../src/workflow-policy.ts";

const assetId = "01994b10-0000-7000-8000-0000000000a1";
// A valid envelope whose payload names something else: the envelope refuses an empty one before the asset is looked for.
const withoutAsset = { otherId: assetId };
const event = domainEventEnvelopeSchema.parse({
  causationId: null,
  correlationId: "01994b10-0000-7000-8000-0000000000c1",
  eventId: "01994b10-0000-7000-8000-0000000000e1",
  name: assetProcessingRequestedEvent.name,
  occurredAt: "2026-01-01T00:00:00.000Z",
  payload: {
    assetId,
    uploadIntentId: "01994b10-0000-7000-8000-0000000000b1",
  },
  schemaVersion: 1,
});

function handler(activities: Partial<AssetPipelineActivities> = {}) {
  const processed: string[] = [];
  const permanent: Error[] = [];
  const run = createAssetPipelineHandler({
    activities: async () => ({
      processAsset: async (input) => {
        processed.push(input.assetId);
        return "processed";
      },
      validateAsset: async () => "validated",
      ...activities,
    }),
    onPermanentFailure: (error) => permanent.push(error),
  });
  return { permanent, processed, run };
}

describe("asset pipeline queue", () => {
  it("is the policy's numbers under the queue's name", () => {
    const policy = resolveWorkflowPolicy();
    expect(assetPipelineQueue(policy)).toEqual({
      ...policy.assetPipeline,
      name: "asset-pipeline",
    });
  });

  it("sends one job per event, one at a time per asset", () => {
    expect(assetPipelineJob(event)).toEqual({
      data: event,
      id: event.eventId,
      key: assetId,
    });
  });

  it.each([
    ["another event", { name: "uploads.other.happened.v1" }],
    ["no asset", { payload: withoutAsset }],
    ["a time that is not one", { occurredAt: "invalid" }],
  ])("queues nothing for %s", (_label, change) => {
    expect(() => assetPipelineJob({ ...event, ...change })).toThrow();
  });

  it("runs the pipeline for the job's asset", async () => {
    const { permanent, processed, run } = handler();
    await run(event);
    expect(processed).toEqual([assetId]);
    expect(permanent).toEqual([]);
  });

  it.each([
    ["another event", { ...event, name: "uploads.other.happened.v1" }],
    ["a payload without an asset", { ...event, payload: withoutAsset }],
  ])("reports and completes a job that is %s", async (_label, data) => {
    const { permanent, processed, run } = handler();
    await expect(run(data)).resolves.toBeUndefined();
    expect(processed).toEqual([]);
    expect(permanent.map(({ message }) => message)).toEqual([
      "Job is not a processing request.",
    ]);
  });

  it("reports and completes a job whose asset is gone", async () => {
    const { permanent, run } = handler({
      validateAsset: async () => "unavailable",
    });
    await expect(run(event)).resolves.toBeUndefined();
    expect(permanent).toEqual([expect.any(PermanentWorkflowError)]);
  });

  it("throws a fault, so the queue retries the job", async () => {
    const { permanent, run } = handler({
      validateAsset: async () => {
        throw new Error("storage down");
      },
    });
    await expect(run(event)).rejects.toThrow("storage down");
    expect(permanent).toEqual([]);
  });
});
