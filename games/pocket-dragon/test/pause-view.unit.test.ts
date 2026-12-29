// @vitest-environment jsdom
import { createPause, pauseCopy } from "@frostbite/game-sdk/pause";
import { describe, expect, it } from "vitest";

import { showPause } from "../src/page/pause-view.ts";

describe("the pause on the page", () => {
  it("says what the button does next, and gives the note back when play resumes", () => {
    const pause = createPause();
    const button = document.createElement("button");
    const note = document.createElement("p");
    note.textContent = "Fly high.";
    showPause(pause, button, note);
    pause.set(true);
    expect(button.textContent).toBe(pauseCopy.resume);
    expect(button.dataset.paused).toBe("true");
    expect(note.textContent).toBe(pauseCopy.paused);
    pause.set(false);
    expect(button.textContent).toBe(pauseCopy.pause);
    expect(button.dataset.paused).toBe("false");
    expect(note.textContent).toBe("Fly high.");
  });
});
