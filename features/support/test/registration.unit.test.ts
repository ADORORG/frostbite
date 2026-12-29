import { createFeatureRegistry } from "@frostbite/plugin-kit";
import { describe, expect, it } from "vitest";

import { createSupportFeature } from "../src/registration.ts";
import { createSupportEntrypoint } from "../src/entrypoint.tsx";
import config from "../vitest.config.ts";

// A published BIP-173 / BIP-350 style test address of each kind the platform accepts; none is anybody's to be paid at.
const mainnet = "bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t4";
const testnet = "tb1qw508d6qejxtdg4y5r3zarvary0c5xw7kxpjzsx";

describe("the support feature", () => {
  it("adds one public page and one footer link to it", async () => {
    const registry = createFeatureRegistry([createSupportFeature(mainnet)]);
    expect(registry.listNavigation()).toEqual([
      {
        access: { kind: "public" },
        area: "credit",
        href: "/support",
        label: "Insert coin, keep it free",
      },
    ]);
    const match = await registry.resolvePage("/support");
    expect(match?.page.access).toEqual({ kind: "public" });
    expect(match?.page.metadata?.({ params: {} })).toMatchObject({
      kind: "shared",
      title: "Keep the games free",
    });
  });

  it("hands the page its configured address and lists it in the sitemap", async () => {
    const entrypoint = createSupportEntrypoint(mainnet);
    expect(await entrypoint.sitemapPaths?.()).toEqual(["/support"]);
    const element = await entrypoint.pages?.[0]?.render({
      actorUserId: null,
      navigation: [],
      params: {},
      searchParams: {},
    });
    expect(element).toMatchObject({
      props: { address: mainnet, navigation: [] },
    });
  });

  it.each([
    ["a mistyped address", `${mainnet.slice(0, -1)}5`],
    ["a test network address", testnet],
    ["something else", "donate here"],
  ])("refuses %s at start", (_name, address) => {
    expect(() => createSupportFeature(address)).toThrow(
      /SUPPORT_BITCOIN_ADDRESS/u,
    );
  });

  it("instruments TypeScript and TSX feature sources", () => {
    expect(config).toMatchObject({
      test: { coverage: { include: ["src/**/*.{ts,tsx}"] } },
    });
  });
});
