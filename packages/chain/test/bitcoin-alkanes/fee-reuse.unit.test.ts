import { describe, expect, it } from "vitest";

import { createTransactionBuilder } from "../../src/bitcoin-alkanes/builder.ts";
import {
  nativeAsset,
  type ServedChain,
} from "../../src/bitcoin-alkanes/chains.ts";
import { createContractGateway } from "../../src/bitcoin-alkanes/contracts.ts";
import { reuseFeeRate } from "../../src/bitcoin-alkanes/node/fee-reuse.ts";
import type { AlkanesNode } from "../../src/bitcoin-alkanes/node/node.ts";
import {
  chain,
  claimIntent,
  family,
  idA,
  options,
  utxo,
} from "../support/claims.ts";
import { fakeNode } from "../support/nodes.ts";

const reuseMs = 1_000;

// A node whose fee rate is a new number each time it is really asked, so a reused one shows, on a clock the test moves.
function world(overrides: Partial<AlkanesNode> = {}, keptMs = reuseMs) {
  const asked: number[] = [];
  let at = 0;
  const node = reuseFeeRate(
    fakeNode({
      feeRate: (target) => {
        asked.push(target);
        return Promise.resolve(asked.length + 1);
      },
      ...overrides,
    }),
    { now: () => new Date(at), reuseMs: keptMs },
  );
  return {
    asked,
    node,
    pass: (ms: number) => {
      at += ms;
    },
  };
}

describe("the fee rate a transaction is priced by", () => {
  it("is asked for once when a claim is simulated and then built", async () => {
    const { asked, node } = world({
      utxos: () => Promise.resolve([utxo(idA, 0, 100_000n)]),
      view: () =>
        Promise.resolve({ data: new Uint8Array(), fuelUsed: 1n, ok: true }),
    });
    const chains = new Map<typeof chain, ServedChain>([
      [chain, { network: "mainnet", node }],
    ]);
    const simulated = await createContractGateway(chains, options).simulate(
      claimIntent,
    );
    const built = await createTransactionBuilder(chains, options, family).build(
      claimIntent,
      {
        maxFee: {
          asset: nativeAsset(chain),
          baseUnits: 10_000n,
        },
      },
    );
    expect(simulated.ok).toBe(true);
    expect(built.summary.feeDetail?.satPerVb).toBe(2);
    expect(asked).toEqual([options.feeTargetBlocks]);
  });

  it("is reused until it is as old as the limit, then asked for again", async () => {
    const { asked, node, pass } = world();
    expect(await node.feeRate(3)).toBe(2);
    pass(reuseMs - 1);
    expect(await node.feeRate(3)).toBe(2);
    pass(1);
    expect(await node.feeRate(3)).toBe(3);
    expect(asked).toEqual([3, 3]);
  });

  it("is kept apart for each confirmation target", async () => {
    const { asked, node } = world();
    expect(await node.feeRate(1)).toBe(2);
    expect(await node.feeRate(25)).toBe(3);
    expect(await node.feeRate(1)).toBe(2);
    expect(asked).toEqual([1, 25]);
  });

  it("is asked for once by claims that arrive together", async () => {
    const { asked, node } = world();
    expect(await Promise.all([node.feeRate(3), node.feeRate(3)])).toEqual([
      2, 2,
    ]);
    expect(asked).toEqual([3]);
  });

  it("is not kept when it could not be read", async () => {
    let calls = 0;
    const { node } = world({
      feeRate: () => {
        calls += 1;
        return calls === 1
          ? Promise.reject(new Error("offline"))
          : Promise.resolve(4);
      },
    });
    await expect(node.feeRate(3)).rejects.toThrow("offline");
    expect(await node.feeRate(3)).toBe(4);
  });

  it("is asked for every time where the limit is nothing", async () => {
    const { asked, node } = world({}, 0);
    await node.feeRate(3);
    await node.feeRate(3);
    expect(asked).toEqual([3, 3]);
  });

  it("leaves the rates the fee status shows to their own cache", async () => {
    let calls = 0;
    const { node } = world({
      feeRates: () => {
        calls += 1;
        return Promise.resolve([]);
      },
    });
    await node.feeRates([3]);
    await node.feeRates([3]);
    expect(calls).toBe(2);
  });
});
