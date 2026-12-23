import { createReadCache } from "@frostbite/cache";

import type { AlkanesNode } from "./node.ts";

// A node whose fee rate, once read, is reused for `reuseMs`, and read once for callers that arrive together. Starting a claim
// prices it twice (to simulate it, then to build it), and a public fee explorer can take seconds to answer, or to fail. A rate
// that could not be read is not kept. Only `feeRate`, what transactions are priced by: `feeRates`, what the public fee status
// shows, has a cache of its own that says when its reading was taken.
export function reuseFeeRate(
  node: AlkanesNode,
  options: { readonly now: () => Date; readonly reuseMs: number },
): AlkanesNode {
  const rates = createReadCache<number>({
    now: options.now,
    policy: { freshMs: options.reuseMs, maxStaleMs: options.reuseMs },
  });
  return {
    ...node,
    feeRate: async (target) =>
      (await rates.read(String(target), () => node.feeRate(target))).value,
  };
}
