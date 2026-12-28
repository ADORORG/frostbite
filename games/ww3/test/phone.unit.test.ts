// @vitest-environment jsdom
import { describe, expect, it } from "vitest";

import { el } from "../src/ui/dom.ts";
import { gateWords } from "../src/ui/feed-words.ts";
import { driveApp } from "./support/app-driver.ts";
import { hiddenOnPhones, phoneNames } from "./support/phone-names.ts";

// A phone's page is laid out by the SDK, which hides or moves some things by their class. Nothing the game puts on its cards may share one
// of those names, or a player with a touch screen has a choice they cannot see. (It happened: every card's buttons were gone.) The app's
// driver looks for one after every step, so every screen any test plays through is looked at; this shows that it would find one.

describe("a phone's page", () => {
  it("hides none of the game's own choices", () => {
    expect(phoneNames).toContain(".actions");
    const driven = driveApp(null);
    driven.run(1);
    driven.app.key("enter");
    driven.run(1);
    const names = driven.buttons().map((one) => one.textContent);
    expect(names).toContain(gateWords.open);
    expect(hiddenOnPhones(driven.ui)).toBeNull();
    const row = el("div", "actions");
    driven.ui.append(row);
    expect(hiddenOnPhones(driven.ui)).toContain("actions");
    expect(() => driven.run(1)).toThrow(/phone/);
  });
});
