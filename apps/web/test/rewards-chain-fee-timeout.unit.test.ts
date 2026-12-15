import { chainRefSchema } from "@frostbite/shared/chain";
import type { RewardsChainEnvironment } from "@repo/config/rewards-chain";
import { betaChains } from "@repo/configs/chains";
import {
  createRewardsChain,
  feeExplorerTimeoutMs,
  type RewardsPlatform,
} from "@repo/configs/rewards-chain";
import { rewardsPolicy } from "@repo/configs/rewards-policy";
import { afterEach, describe, expect, it, vi } from "vitest";

// The time a fee explorer is given decides whether the operator's fallback rate can rescue a claim: a page gives the claim a few seconds,
// so an explorer that hangs must be given up on sooner than the node's own (longer) limit, but only when a fallback is there to take over.
const nodeLimitMs = 15_000;
const beta = betaChains.signet;
const chain = chainRefSchema.parse(beta.chain.chainId);

const environment = (
  fallbackSatPerVb: number | null,
): RewardsChainEnvironment => ({
  feeSource: { adapter: "mempool", fallbackSatPerVb },
  maxFeeSats: 25_000n,
  rpcHeaders: {},
  rpcTimeoutMs: nodeLimitMs,
  rpcUrl: "https://node.example.invalid/v1/rpc",
  templatesDirectory: null,
});

afterEach(() => vi.restoreAllMocks());

describe("the time the fee explorer is given", () => {
  it("is the policy's shorter limit when a fallback rate could take over", () => {
    expect(feeExplorerTimeoutMs(nodeLimitMs, true)).toBe(
      rewardsPolicy.feeExplorerWithFallbackMs,
    );
  });

  it("is the node's limit when there is no fallback, and never longer than the node's", () => {
    expect(feeExplorerTimeoutMs(nodeLimitMs, false)).toBe(nodeLimitMs);
    expect(feeExplorerTimeoutMs(1_000, true)).toBe(1_000);
    expect(feeExplorerTimeoutMs(1_000, false)).toBe(1_000);
  });

  it("is shorter than the node's limit by default, or the setting would change nothing", () => {
    expect(rewardsPolicy.feeExplorerWithFallbackMs).toBeLessThan(nodeLimitMs);
  });

  for (const [fallback, expected] of [
    [2.5, rewardsPolicy.feeExplorerWithFallbackMs],
    [null, nodeLimitMs],
  ] as const) {
    it(`is applied to the request itself (fallback ${String(fallback)}: ${String(expected)} ms)`, async () => {
      const limits = new Map<AbortSignal, number>();
      const original = AbortSignal.timeout.bind(AbortSignal);
      vi.spyOn(AbortSignal, "timeout").mockImplementation((ms) => {
        const signal = original(ms);
        limits.set(signal, ms);
        return signal;
      });
      let explorerLimit: number | undefined;
      const platform: RewardsPlatform = {
        fetch: () => Promise.reject(new Error("the node is not asked")),
        get: async (_address, init) => {
          explorerLimit = limits.get(init.signal);
          return {
            json: () =>
              Promise.resolve({
                economyFee: 1,
                fastestFee: 3,
                halfHourFee: 2,
                hourFee: 2,
                minimumFee: 1,
              }),
            ok: true,
            status: 200,
          };
        },
        now: () => new Date("2026-01-01T00:00:00.000Z"),
        random: (length) => new Uint8Array(length),
        readFile: () => Promise.reject(new Error("no disk in this test")),
      };
      const rewards = createRewardsChain(environment(fallback), platform, beta);
      await rewards?.chain(chain)?.ports.observer.feeRates(chain, [1]);
      expect(explorerLimit).toBe(expected);
    });
  }
});
