// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";

import { createPicture } from "../src/picture.ts";
import { qualityAt } from "../src/view/quality.ts";

// The picture in three dimensions as the page has it, with a stand-in for the stage and the show (they have tests of their own): what is
// asked of them each frame, and that a machine that cannot keep up is given less to do.

const stage = vi.hoisted(() => ({
  apply: vi.fn(),
  render: vi.fn(),
  renderer: {},
  resize: vi.fn(),
}));
const show = vi.hoisted(() => ({
  crack: vi.fn(() => 0),
  face: vi.fn(),
  flash: vi.fn(() => [0.5, [1, 0, 0]]),
  prerender: vi.fn(),
  warm: vi.fn(),
}));
vi.mock("../src/view/stage.ts", () => ({ createStage: () => stage }));
vi.mock("../src/view/show.ts", () => ({ createShow: () => show }));

describe("the picture with a graphics card", () => {
  it("draws each frame with its flash, makes a little more ready, and shows the glass cracked while it is", () => {
    const crack = document.createElement("div");
    crack.hidden = true;
    const picture = createPicture(
      document.createElement("canvas"),
      crack,
      false,
    );
    expect(picture.flat).toBe(false);
    expect(picture.show).toBe(show);
    picture.finish(1 / 60, 3);
    expect(stage.render).toHaveBeenLastCalledWith(3, 0.5, [1, 0, 0]);
    expect(show.warm).toHaveBeenCalledWith(stage.renderer);
    expect(show.prerender).toHaveBeenCalledWith(stage.renderer);
    expect(crack.hidden).toBe(true);
    show.crack.mockReturnValueOnce(0.4);
    picture.finish(1 / 60, 3.1);
    expect(crack.hidden).toBe(false);
    expect(crack.style.opacity).toBe("0.4");
    picture.resize(800, 450);
    expect(stage.resize).toHaveBeenCalledWith(800, 450);
    const face = document.createElement("canvas");
    picture.face(4, face);
    expect(show.face).toHaveBeenCalledWith(stage.renderer, 4, face);
  });

  it("steps down once frames have been slow for a while, and not before", () => {
    const picture = createPicture(
      document.createElement("canvas"),
      document.createElement("div"),
      true,
    );
    stage.apply.mockClear();
    for (let frame = 0; frame < 30; frame += 1) picture.finish(0.05, frame);
    expect(stage.apply).not.toHaveBeenCalled();
    for (let frame = 0; frame < 20; frame += 1) picture.finish(0.05, frame);
    expect(stage.apply).toHaveBeenCalledExactlyOnceWith(qualityAt(0));
  });
});
