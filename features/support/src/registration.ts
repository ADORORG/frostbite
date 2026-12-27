import { parseDonationAddress } from "@frostbite/chain/donation-address";
import { defineFeature } from "@frostbite/plugin-kit";

import { supportPath, supportWords } from "./domain/copy.ts";

// The donation page and the footer link to it. A deployment with no address does not register the feature at all. The address is
// checked here, at start: money sent to a mistyped one is gone.
export function createSupportFeature(address: string) {
  const checked = parseDonationAddress(address);
  if (checked === null)
    throw new Error(
      "SUPPORT_BITCOIN_ADDRESS is not a Bitcoin mainnet address (bc1...).",
    );
  return defineFeature({
    manifest: {
      capabilities: ["navigation", "public-page"],
      dependencies: [],
      id: "support",
      navigation: [
        {
          access: { kind: "public" },
          area: "credit",
          href: supportPath,
          label: supportWords.navigationLabel,
        },
      ],
      pages: [{ access: { kind: "public" }, path: supportPath }],
      requiredDecisionGates: [],
      requiredProviderCapabilities: [],
      routes: [],
      version: "1.0.0",
    },
    load: async () =>
      import("@frostbite/feature-support/entrypoint").then(
        ({ createSupportEntrypoint }) => createSupportEntrypoint(checked),
      ),
  });
}
