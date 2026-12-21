import { createProviderRegistry } from "@frostbite/plugin-kit/providers";
import "@frostbite/jobs/provider-service";
import { describe, expect, it } from "vitest";

import { pgBossWorkflowProvider } from "../src/registration.ts";

describe("pg-boss registration", () => {
  it("serves the three queue services without connecting to anything", async () => {
    const registry = createProviderRegistry([pgBossWorkflowProvider]);
    await expect(
      registry.resolve("workflow-orchestration:job-producer"),
    ).resolves.toHaveProperty("send");
    await expect(
      registry.resolve("workflow-orchestration:job-consumer"),
    ).resolves.toHaveProperty("createConsumer");
    await expect(
      registry.resolve("workflow-orchestration:job-installer"),
    ).resolves.toHaveProperty("install");
  });
});
