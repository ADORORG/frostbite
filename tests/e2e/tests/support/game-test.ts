import { test as base } from "@playwright/test";

import { asCiMachine } from "../../src/ci-machine.ts";

// The `test` of the specs that play a game: every page of it sees the machine the game is tested on (`src/ci-machine.ts`).
export const test = base.extend({
  context: async ({ context }, use) => {
    await asCiMachine(context);
    await use(context);
  },
});
export { expect } from "@playwright/test";
