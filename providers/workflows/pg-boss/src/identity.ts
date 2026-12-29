export const pgBossProviderId = "pg-boss";
export const pgBossProviderVersion = "1.0.0";

export const pgBossCapabilities = [
  "workflow-orchestration:job-consumer",
  "workflow-orchestration:job-installer",
  "workflow-orchestration:job-producer",
] as const;
