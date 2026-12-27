import { describe, expect, it } from "vitest";

import { parseSupportEnvironment } from "../src/env/support.ts";

describe("support environment", () => {
  it("has no address when the setting is missing or blank", () => {
    expect(parseSupportEnvironment({})).toBeNull();
    expect(
      parseSupportEnvironment({ SUPPORT_BITCOIN_ADDRESS: "  " }),
    ).toBeNull();
  });

  it("gives the address without the spaces around it", () => {
    expect(
      parseSupportEnvironment({ SUPPORT_BITCOIN_ADDRESS: " bc1qexample " }),
    ).toBe("bc1qexample");
  });
});
