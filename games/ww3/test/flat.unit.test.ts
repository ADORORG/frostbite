// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";

import { createPicture } from "../src/picture.ts";
import { roster, wrestlerOf } from "../src/roster/index.ts";
import { createExhibitionMatch } from "./support/flat-match.ts";
import { mode } from "../src/rules/match/types.ts";
import { drawFigure, limbsOf } from "../src/view/flat/figure.ts";
import { poseOf } from "../src/view/flat/ring.ts";
import { createFlatShow, every } from "../src/view/flat/show.ts";
import { drawnInSoftware } from "../src/view/quality.ts";
import type { Scene3, Stroll } from "../src/view/scene3.ts";
import { inkOf, watchInk, type Ink } from "./support/watched-canvas.ts";

// The flat picture, for a machine with no graphics card: that it is the one chosen there, and that everything the app can ask to be shown is
// drawn, each in its own way and nothing off the numbers.

let remove = (): void => undefined;
afterEach(() => {
  remove();
  remove = () => undefined;
  vi.restoreAllMocks();
});

const screen = (): HTMLCanvasElement => {
  const canvas = document.createElement("canvas");
  canvas.width = 1_000;
  canvas.height = 600;
  return canvas;
};
const walker: Stroll = { look: 0.4, moving: true, x: 6, yaw: 2, z: 30 };
const who = { bling: 1, fighter: 7 } as const;
const scenes: readonly Scene3[] = [
  { kind: "empty" },
  { kind: "opening", started: 1 },
  { ...who, kind: "select" },
  { ...who, hover: 2, kind: "gate", opened: -1, started: 0 },
  { ...who, hover: 2, kind: "gate", opened: 0, started: 0 },
  { ...who, home: 2, kind: "town" },
  {
    ...who,
    home: 2,
    kind: "town",
    lit: [3],
    walker: { ...walker, guide: { much: 0.8, yaw: 1 } },
  },
  {
    ...who,
    home: 2,
    kind: "town",
    walker: { ...walker, dance: { id: 4, started: 0 }, moving: false },
  },
  { ...who, kind: "store", store: 1, walker },
  { ...who, kind: "store", store: 0 },
  { ...who, kind: "home", tier: 4, walker: { ...walker, yaw: -1 } },
  { ...who, kind: "under", walker: { ...walker, sitting: true } },
  { ...who, at: 400, kind: "climb", made: 0, stage: 0, started: 0 },
  {
    ...who,
    at: 1_700,
    failing: true,
    kind: "climb",
    made: 0,
    stage: 0,
    started: 0,
  },
  { ...who, dance: 3, kind: "studio", rival: 9, started: 0 },
  { ...who, kind: "lift", rise: 0.5 },
  { ...who, kind: "bowl", lip: 0, log: -1, rider: 11, tick: 3 },
  { ...who, drilling: true, hit: 2, kind: "gym", reps: 2, which: 0 },
  { ...who, drilling: true, hit: -5, kind: "gym", reps: 2, which: 1 },
  {
    ...who,
    at: 200,
    dancing: false,
    kind: "walkout",
    move: 0,
    moved: 0,
    outdoors: true,
    walking: true,
  },
  { ...who, belts: 0, kind: "entrance", started: 0 },
  createExhibitionMatch(),
  createExhibitionMatch(1),
];

describe("the flat picture", () => {
  it("draws everything the app can ask for, differently for each, and never off the numbers", () => {
    remove = watchInk(window);
    const canvas = screen();
    const show = createFlatShow(canvas);
    const ink = inkOf(canvas);
    const pictures = new Set<string>();
    scenes.forEach((scene, at) => {
      ink.calls.length = 0;
      show?.set(scene);
      show?.frame(0.1, 2 + at, 0);
      expect(ink.calls.length, scene.kind).toBeGreaterThan(5);
      expect(
        ink.calls.filter(({ args }) =>
          args.some((one) => typeof one === "number" && !Number.isFinite(one)),
        ),
        scene.kind,
      ).toEqual([]);
      pictures.add(JSON.stringify(ink.calls));
    });
    expect(pictures.size).toBe(scenes.length);
  });

  it("is drawn no more often than it can be seen to change, and flashes as a blow lands", () => {
    remove = watchInk(window);
    const canvas = screen();
    const show = createFlatShow(canvas);
    const ink = inkOf(canvas);
    const match = createExhibitionMatch();
    show?.set(match);
    show?.frame(0.01, 5, 0);
    const plain = ink.calls.length;
    show?.frame(0.01, 5 + every / 2, 0);
    expect(ink.calls.length).toBe(plain);
    show?.land([], match.match);
    show?.land([16], match.match);
    ink.calls.length = 0;
    show?.frame(0.01, 5 + every * 1.5, 0);
    expect(ink.calls.length).toBeGreaterThan(plain);
  });

  it("poses everybody by what they are doing", () => {
    expect(poseOf({ mode: mode.pinned, stick: -1 })).toBe("down");
    expect(poseOf({ mode: mode.idle, stick: 3 })).toBe("walk");
    expect(poseOf({ mode: mode.idle, stick: -1 })).toBe("stand");
    const poses = (
      ["dance", "held", "sit", "stand", "strike", "up", "walk"] as const
    ).map((pose) => JSON.stringify(limbsOf(pose, 1, 0.3)));
    // (Held and up are the same arms in the air.)
    expect(new Set(poses).size).toBe(poses.length - 1);
    expect(limbsOf("strike", -1, 0)).not.toEqual(limbsOf("strike", 1, 0));
  });

  it("draws each wrestler in their own colours, hair and all", () => {
    remove = watchInk(window);
    const canvas = screen();
    const context = canvas.getContext("2d");
    if (context === null) throw new Error("no canvas");
    const ink: Ink = inkOf(canvas);
    const bald = roster.find(({ look }) => look.hair === "none");
    const coloursOf = (wrestler: (typeof roster)[number]): string[] => {
      ink.styles.length = 0;
      drawFigure(context, 10, 10, {
        pose: "down",
        tall: 100,
        time: 0,
        way: -1,
        wrestler,
      });
      return [...ink.styles];
    };
    const haired = wrestlerOf(0);
    const used = coloursOf(haired);
    for (const colour of [...haired.look.colours, haired.look.skin])
      expect(used).toContain(colour);
    if (bald !== undefined) expect(coloursOf(bald)).toContain(bald.look.skin);
  });
});

describe("which picture a machine gets", () => {
  const webgl = (name: string | null) => {
    const lost = vi.fn();
    const context = {
      getExtension: (wanted: string) =>
        wanted === "WEBGL_lose_context"
          ? { loseContext: lost }
          : { UNMASKED_RENDERER_WEBGL: 7 },
      getParameter: () => name,
    };
    const page = {
      createElement: () => ({
        getContext: () => (name === null ? null : context),
      }),
    };
    return { lost, page: page as unknown as Document };
  };

  it("asks on a canvas of its own what draws here, and lets that go", () => {
    const software = webgl("ANGLE (Google, Vulkan 1.3 (SwiftShader Device))");
    expect(drawnInSoftware(software.page)).toBe(true);
    expect(software.lost).toHaveBeenCalledOnce();
    expect(drawnInSoftware(webgl("llvmpipe (LLVM 15.0.7)").page)).toBe(true);
    expect(drawnInSoftware(webgl("ANGLE (Apple M2)").page)).toBe(false);
    expect(drawnInSoftware(webgl(null).page)).toBe(false);
  });

  it("is the flat one with no WebGL, sharp up to a screenful, with faces for the speaking box", () => {
    remove = watchInk(window);
    const canvas = screen();
    const picture = createPicture(canvas, document.createElement("div"), true);
    expect(picture.flat).toBe(true);
    expect(picture.show).not.toBeNull();
    picture.resize(400, 300);
    expect([canvas.width, canvas.height]).toEqual([400, 300]);
    picture.resize(3_000, 1_500);
    expect(canvas.width).toBeLessThanOrEqual(1_100);
    expect(canvas.width / canvas.height).toBeCloseTo(2);
    const face = screen();
    picture.face(3, face);
    expect(inkOf(face).styles).toContain(wrestlerOf(3).look.skin);
    expect(() => picture.finish(0.1, 1)).not.toThrow();
  });

  it("is none at all where nothing can be drawn, and the page carries on", () => {
    const picture = createPicture(
      screen(),
      document.createElement("div"),
      false,
    );
    expect(picture.flat).toBe(true);
    expect(picture.show).toBeNull();
    expect(() => {
      picture.resize(400, 300);
      picture.face(3, screen());
      picture.finish(0.1, 1);
    }).not.toThrow();
  });
});
