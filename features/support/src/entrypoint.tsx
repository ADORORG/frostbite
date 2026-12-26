import type { FeatureEntrypoint } from "@frostbite/plugin-kit";
import { clipDescription } from "@frostbite/plugin-kit/page-metadata";

import { supportPath, supportWords } from "./domain/copy.ts";
import { SupportPage } from "./ui/support-page.tsx";

export function createSupportEntrypoint(address: string): FeatureEntrypoint {
  return {
    capabilities: ["navigation", "public-page"],
    id: "support",
    operations: [],
    pages: [
      {
        access: { kind: "public" },
        metadata: () => ({
          description: clipDescription(supportWords.intro),
          kind: "shared",
          title: supportWords.heading,
        }),
        path: supportPath,
        render: async ({ navigation }) => (
          <SupportPage address={address} navigation={navigation} />
        ),
      },
    ],
    sitemapPaths: () => [supportPath],
    version: "1.0.0",
  };
}
