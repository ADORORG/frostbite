import { describe, expect, it } from "vitest";

import { parseDonationAddress } from "../src/donation-address.ts";

// The published BIP-173 example addresses.
const mainnet = "bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t4";

describe("a donation address", () => {
  it("is accepted as it is when it is a main network address", () => {
    expect(parseDonationAddress(mainnet)).toBe(mainnet);
  });

  it.each([
    ["mistyped", `${mainnet.slice(0, -1)}5`],
    ["for a test network", "tb1qw508d6qejxtdg4y5r3zarvary0c5xw7kxpjzsx"],
    ["padded", ` ${mainnet}`],
    ["not an address", "donate here"],
  ])("is refused when %s", (_name, candidate) => {
    expect(parseDonationAddress(candidate)).toBeNull();
  });
});
