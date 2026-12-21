import { describe, expect, it } from "vitest";

import { queueDefinitionSchema } from "../src/queue.ts";
import {
  defaultWorkflowPolicy,
  resolveWorkflowPolicy,
} from "../src/workflow-policy.ts";

const { assetPipeline } = defaultWorkflowPolicy;
const withQueue = (change: object) =>
  resolveWorkflowPolicy({ assetPipeline: { ...assetPipeline, ...change } });

describe("workflow policy", () => {
  it("owns frozen typed defaults", () => {
    expect(defaultWorkflowPolicy).toMatchObject({
      assetPipeline: { concurrency: 2, retries: 4 },
      shutdownGraceSeconds: 30,
    });
    for (const value of [
      defaultWorkflowPolicy,
      assetPipeline,
      resolveWorkflowPolicy(),
    ])
      expect(Object.isFrozen(value)).toBe(true);
  });

  it("outlasts a worker outage longer than it keeps finished jobs", () => {
    expect(assetPipeline.unclaimedRetentionSeconds).toBeGreaterThan(
      assetPipeline.finishedRetentionSeconds,
    );
  });

  it.each([
    { concurrency: 1 },
    { concurrency: 64 },
    { heartbeatSeconds: 10 },
    { pollingIntervalSeconds: 0.5 },
    { retries: 0 },
    { retries: 20 },
    { retryDelayMaxSeconds: assetPipeline.retryDelaySeconds },
  ])("accepts the bound %j", (change) => {
    expect(withQueue(change).assetPipeline).toMatchObject(change);
  });

  it.each([
    { concurrency: 0 },
    { concurrency: 65 },
    { finishedRetentionSeconds: 0 },
    { heartbeatSeconds: 9 },
    { pollingIntervalSeconds: 0.4 },
    { retries: -1 },
    { retries: 21 },
    { retries: 1.5 },
    { retryDelayMaxSeconds: assetPipeline.retryDelaySeconds - 1 },
    { retryDelaySeconds: 0 },
    { runTimeoutSeconds: 0 },
    { unclaimedRetentionSeconds: 0 },
    { surprise: true },
  ])("rejects %j", (change) => {
    expect(() => withQueue(change)).toThrow();
  });

  it("rejects a grace period that is not a positive whole number", () => {
    for (const shutdownGraceSeconds of [0, -1, 1.5])
      expect(() => resolveWorkflowPolicy({ shutdownGraceSeconds })).toThrow();
  });

  it("names a queue only in lowercase words joined by hyphens", () => {
    const parse = (name: string) =>
      queueDefinitionSchema.safeParse({ ...assetPipeline, name }).success;
    expect(parse("asset-pipeline")).toBe(true);
    for (const name of ["", "Asset", "1queue", "a queue", "a_queue"])
      expect([name, parse(name)]).toEqual([name, false]);
  });
});
