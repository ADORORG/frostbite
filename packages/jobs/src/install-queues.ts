import type { ProviderRegistry } from "@frostbite/plugin-kit/providers";

import "./provider-service.ts";
import { assetPipelineQueue } from "./asset-pipeline-queue.ts";
import {
  resolveWorkflowPolicy,
  type WorkflowPolicy,
} from "./workflow-policy.ts";

// Every queue the application sends to or takes from. A new kind of job is added here, so no deployment installs a subset.
export const applicationQueues = (policy: WorkflowPolicy) => [
  assetPipelineQueue(policy),
];

// Installs or upgrades the queue through whichever provider is registered. It belongs to the migration step.
export async function installQueues(
  providers: ProviderRegistry,
): Promise<void> {
  const installer = await providers.resolve(
    "workflow-orchestration:job-installer",
  );
  await installer.install(applicationQueues(resolveWorkflowPolicy()));
}
