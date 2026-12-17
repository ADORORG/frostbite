// @vitest-environment jsdom
import { createPause, pauseCopy } from "@frostbite/game-sdk/pause";
import { describe, expect, it } from "vitest";

import { followPause } from "../src/page/pause-note.ts";

describe("the pause button and the note", () => {
  const setup = () => {
    const pause = createPause();
    const button = document.createElement("button");
    const note = document.createElement("p");
    let resting = "Pick who leads.";
    followPause(pause, button, note, () => resting);
    return {
      button,
      note,
      pause,
      rest: (next: string) => void (resting = next),
    };
  };

  it("say 'Resume' and the pause note while paused", () => {
    const { button, note, pause } = setup();
    pause.set(true);
    expect(button.textContent).toBe(pauseCopy.resume);
    expect(note.textContent).toBe(pauseCopy.paused);
  });

  it("go back to 'Pause' and to whatever the page says by then, not to what it said before the pause", () => {
    const { button, note, pause, rest } = setup();
    pause.set(true);
    rest("Mind the lawn.");
    pause.set(false);
    expect(button.textContent).toBe(pauseCopy.pause);
    expect(note.textContent).toBe("Mind the lawn.");
  });
});
