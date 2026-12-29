import type { ProviderServices } from "@frostbite/plugin-kit/providers";

import type { JobConsumerFactory, JobInstaller, JobProducer } from "./queue.ts";

declare module "@frostbite/plugin-kit/providers" {
  interface ProviderServices {
    readonly "workflow-orchestration:job-consumer": JobConsumerFactory;
    readonly "workflow-orchestration:job-installer": JobInstaller;
    readonly "workflow-orchestration:job-producer": JobProducer;
  }
}

export type JobProviderServices = Pick<
  ProviderServices,
  | "workflow-orchestration:job-consumer"
  | "workflow-orchestration:job-installer"
  | "workflow-orchestration:job-producer"
>;
