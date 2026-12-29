import { domainEventEnvelopeSchema } from "@frostbite/events";
import type { JobConsumer, JobHandler } from "@frostbite/jobs/queue";
import { assetPipelineQueue } from "@frostbite/jobs/asset-pipeline-queue";
import { resolveWorkflowPolicy } from "@frostbite/jobs/policy";
import {
  createProviderRegistry,
  defineProvider,
} from "@frostbite/plugin-kit/providers";
import { describe, expect, it } from "vitest";

import { connectJobConsumer } from "../src/jobs.ts";

const queue = assetPipelineQueue(resolveWorkflowPolicy());

function setup(input: {
  readonly consume?: Error;
  readonly run?: unknown;
  readonly start?: Error;
  readonly stop?: Error;
}) {
  const events: string[] = [];
  let registered: JobHandler | undefined;
  const consumer: JobConsumer = {
    consume: async (_queue, handler) => {
      events.push("consume");
      if (input.consume !== undefined) throw input.consume;
      registered = handler;
    },
    start: async () => {
      events.push("start");
      if (input.start !== undefined) throw input.start;
    },
    stop: async (graceSeconds) => {
      events.push(`stop:${graceSeconds}`);
      if (input.stop !== undefined) throw input.stop;
    },
  };
  const manifest = {
    capabilities: ["workflow-orchestration:job-consumer" as const],
    id: "test-queue",
    requiredDecisionGates: [],
    version: "1.0.0",
  };
  const providers = createProviderRegistry([
    defineProvider({
      load: async () => ({
        ...manifest,
        createServices: () => ({
          "workflow-orchestration:job-consumer": {
            createConsumer: () => consumer,
          },
        }),
      }),
      manifest,
    }),
  ]);
  const errors: string[] = [];
  return {
    connect: () =>
      connectJobConsumer({
        handler: async () => {
          if (input.run !== undefined) throw input.run;
        },
        onError: (error) => errors.push(error.message),
        providers,
        queue,
      }),
    consumer,
    errors,
    events,
    handle: () =>
      registered?.(
        domainEventEnvelopeSchema.parse({
          causationId: null,
          correlationId: "01994b10-0000-7000-8000-0000000000c1",
          eventId: "01994b10-0000-7000-8000-0000000000e1",
          name: "test.job.requested.v1",
          occurredAt: "2026-01-01T00:00:00.000Z",
          payload: { assetId: "01994b10-0000-7000-8000-0000000000a1" },
          schemaVersion: 1,
        }),
      ),
  };
}

describe("connecting the job consumer", () => {
  it("answers a started consumer that is taking the queue", async () => {
    const world = setup({});
    await expect(world.connect()).resolves.toBe(world.consumer);
    expect(world.events).toEqual(["start", "consume"]);
    await world.handle();
    expect(world.errors).toEqual([]);
  });

  it.each(["start", "consume"] as const)(
    "leaves nothing running when %s fails",
    async (step) => {
      const world = setup({ [step]: new Error("queue away") });
      await expect(world.connect()).rejects.toThrow("queue away");
      expect(world.events.at(-1)).toBe("stop:0");
    },
  );

  it("throws the failure of the start, not that of the stop after it", async () => {
    const world = setup({
      start: new Error("queue away"),
      stop: new Error("pool closed"),
    });
    await expect(world.connect()).rejects.toThrow("queue away");
  });

  it.each([
    [new Error("storage down"), "storage down"],
    ["plain", "Job failed."],
  ])(
    "reports a failed run of %s and throws it on for the retry",
    async (thrown, message) => {
      const world = setup({ run: thrown });
      await world.connect();
      await expect(world.handle()).rejects.toBe(thrown);
      expect(world.errors).toEqual([message]);
    },
  );
});
