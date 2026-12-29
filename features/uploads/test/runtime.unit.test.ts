import type { DatabaseClient } from "@frostbite/database/connection";
import type {
  ReserveUploadIntentResult,
  UploadIntentRepository,
  createUploadIntentService as CreateUploadIntentService,
} from "@frostbite/uploads";
import { describe, expect, it, vi } from "vitest";

type ServiceDependencies = Parameters<typeof CreateUploadIntentService>[0];

const mockedRepository: UploadIntentRepository = {
  complete: vi.fn(),
  findForCompletion: vi.fn(),
  markSigningFailed: vi.fn(async () => undefined),
  reserve: vi.fn(async (): Promise<ReserveUploadIntentResult> => ({
    kind: "conflict",
  })),
};

const runtimeMocks = vi.hoisted(() => ({
  createRepository: vi.fn(
    (database: DatabaseClient, jobs: object): UploadIntentRepository => {
      void database;
      void jobs;
      return mockedRepository;
    },
  ),
  createService: vi.fn((dependencies: ServiceDependencies) => {
    dependencies.clock();
    dependencies.createDraftKey();
    dependencies.createId();
    return { complete: vi.fn(), create: vi.fn() };
  }),
}));

vi.mock("@frostbite/uploads", () => ({
  createDrizzleUploadIntentRepository: runtimeMocks.createRepository,
  createUploadIntentService: runtimeMocks.createService,
}));

import {
  createProviderRegistry,
  defineProvider,
} from "@frostbite/plugin-kit/providers";

import { createUploadsContextResolver } from "../src/context.ts";
import {
  storageRegistry,
  unusedStorage,
} from "@frostbite/test-kit/storage-registry";
import { createUploadServiceResolver } from "../src/runtime.ts";

const jobs = { send: vi.fn(async () => undefined) };
const manifest = {
  capabilities: ["workflow-orchestration:job-producer" as const],
  id: "test-queue",
  requiredDecisionGates: [],
  version: "1.0.0",
};
const queueProviders = createProviderRegistry([
  defineProvider({
    load: async () => ({
      ...manifest,
      createServices: () => ({ "workflow-orchestration:job-producer": jobs }),
    }),
    manifest,
  }),
]);

describe("upload runtime", () => {
  it("constructs and caches one provider-neutral service", async () => {
    process.env.DATABASE_URL = "postgresql://test:test@localhost:5432/test";
    process.env.DATABASE_SSL_MODE = "disable";
    process.env.DATABASE_POOL_MAX = "2";
    process.env.DATABASE_ACQUIRE_TIMEOUT_MS = "1000";
    process.env.DATABASE_IDLE_TIMEOUT_MS = "1000";
    process.env.DATABASE_STATEMENT_TIMEOUT_MS = "1000";
    const resolve = createUploadServiceResolver(
      createUploadsContextResolver(storageRegistry()),
      queueProviders,
    );
    const first = resolve();
    expect(resolve()).toBe(first);
    await expect(first).resolves.toBeDefined();
    expect(runtimeMocks.createRepository).toHaveBeenCalledExactlyOnceWith(
      expect.anything(),
      jobs,
    );
    expect(runtimeMocks.createService).toHaveBeenCalledWith(
      expect.objectContaining({ storage: unusedStorage }),
    );
  });

  it("fails, and tries again next time, when no queue is registered", async () => {
    const resolveContext = vi
      .fn()
      .mockResolvedValue({ database: {}, storage: unusedStorage });
    const resolve = createUploadServiceResolver(
      resolveContext,
      createProviderRegistry([]),
    );
    await expect(resolve()).rejects.toThrow(
      "workflow-orchestration:job-producer",
    );
    await expect(resolve()).rejects.toThrow();
    expect(resolveContext).toHaveBeenCalledTimes(2);
  });

  it("does not cache a failed context resolution", async () => {
    const resolveContext = vi
      .fn()
      .mockRejectedValueOnce(new Error("storage configuration is missing"))
      .mockResolvedValue({ database: {}, storage: unusedStorage });
    const resolve = createUploadServiceResolver(resolveContext, queueProviders);
    await expect(resolve()).rejects.toThrow("storage configuration");
    await expect(resolve()).resolves.toBeDefined();
  });
});
