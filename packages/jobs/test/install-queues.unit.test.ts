import {
  createProviderRegistry,
  defineProvider,
} from "@frostbite/plugin-kit/providers";
import { describe, expect, it } from "vitest";

import { assetPipelineQueue } from "../src/asset-pipeline-queue.ts";
import { installQueues } from "../src/install-queues.ts";
import type { QueueDefinition } from "../src/queue.ts";
import { resolveWorkflowPolicy } from "../src/workflow-policy.ts";

describe("installing the application's queues", () => {
  it("hands every queue to the registered installer", async () => {
    const installed: (readonly QueueDefinition[])[] = [];
    const manifest = {
      capabilities: ["workflow-orchestration:job-installer" as const],
      id: "test-queue",
      requiredDecisionGates: [],
      version: "1.0.0",
    };
    await installQueues(
      createProviderRegistry([
        defineProvider({
          load: async () => ({
            ...manifest,
            createServices: () => ({
              "workflow-orchestration:job-installer": {
                install: async (queues: readonly QueueDefinition[]) =>
                  void installed.push(queues),
              },
            }),
          }),
          manifest,
        }),
      ]),
    );
    expect(installed).toEqual([[assetPipelineQueue(resolveWorkflowPolicy())]]);
  });

  it("fails when no provider can install a queue", async () => {
    await expect(installQueues(createProviderRegistry([]))).rejects.toThrow();
  });
});
