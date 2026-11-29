import { block, sprite } from "@frostbite/game-sdk/pixels";

import type { Spot } from "../rules/grid.ts";
import { defu } from "../rules/woods/base-map.ts";
import { sceneTicks } from "../rules/woods/scenes.ts";
import type { Base, SceneId, WoodsState } from "../rules/woods/types.ts";
import { defuKey, defuRows } from "./defu.ts";
import { colour } from "./palette.ts";
import { sparkyKey, sparkyRows } from "./sparky-look.ts";
import { glitchyColours, glitchyFront } from "./sprites.ts";
import { lines, write } from "./text.ts";
import { liftOff } from "./woods-launch.ts";
import { cameraOn, drawBase, glitchyOnBase } from "./woods-base.ts";
import { middleOf, tileSize } from "./woods-base-tiles.ts";

// The scenes of the woods (`rules/woods/scenes.ts` says when they play): black bars close in from the top and bottom, and who speaks
// says their lines one after another in the lower bar. Drawn flat, each has its own picture: the woods seen from above as the camera
// rises out of the maze, the camera moving up to DeFu at her lair, fireworks over the defused rocket, and the rocket flying into the sun.
// In three dimensions the picture is the three-dimensional view's, and only the bars and words are drawn here.
type Speaker = "defu" | "glitchy" | "sparky" | null;
interface Line {
  readonly who: Speaker;
  readonly words: string;
}

const scripts: Readonly<Record<SceneId, readonly Line[]>> = {
  lair: [
    { who: "defu", words: "SO, THE LITTLE DRAGON FOUND MY KEYS." },
    {
      who: "defu",
      words:
        "MY FACTORY HATCHES SHADOW DRAGONS, AND IN THREE MINUTES MY EGG ROCKET FLIES TO THE SUN!",
    },
    {
      who: "glitchy",
      words: "NOT IF WE CAN HELP IT! TO THE ROCKET, EVERYONE!",
    },
  ],
  launch: [
    {
      who: null,
      words:
        "TIME'S UP! THE ROCKET IS BURSTING WITH EGGS, AND ITS ENGINES ROAR.",
    },
    {
      who: "defu",
      words: "HA! MY ROCKET IS OFF TO THE SUN, AND THE WOODS ARE MINE!",
    },
    {
      who: null,
      words: "WHOOSH... STRAIGHT INTO THE SUN, AND IT BURNS UP IN A FLASH!",
    },
    {
      who: null,
      words: "DEFU WINS THIS TIME. THE DRAGONS NEED YOU TO TRY AGAIN!",
    },
  ],
  peace: [
    { who: null, words: "THE THIRD KEY TURNS, AND THE ROCKET GOES QUIET." },
    {
      who: "defu",
      words: "NO! MY BEAUTIFUL ROCKET! THIS ISN'T OVER, LITTLE DRAGON!",
    },
    {
      who: "glitchy",
      words: "THE EGGS ARE SAFE, AND PEACE COMES BACK TO THE WOODS!",
    },
  ],
  rise: [
    { who: null, words: "OUT OF THE MAZE, THE TREES OPEN UP..." },
    {
      who: "sparky",
      words:
        "BZZT! HI, GLITCHY, I'M SPARKY! I CAN ZIP INTO NOOKS TOO SMALL FOR A DRAGON. PRESS H, OR TAP SPARKY!",
    },
    { who: "glitchy", words: "LOOK! DEFU'S OUTPOST, AND DRAGONS IN CAGES!" },
    {
      who: null,
      words: "FREE THE CAGED DRAGONS AND FIND THE THREE ROCKET KEYS.",
    },
  ],
};

// The rocket leaves when DeFu's countdown runs out, or early when Glitchy's hearts do: its first line says which.
const heartsOut: Line = {
  who: null,
  words: "OUT OF HEARTS! DEFU PACKS IN THE LAST EGGS, AND THE ENGINES ROAR.",
};
const scriptOf = (id: SceneId, state: WoodsState): readonly Line[] =>
  id === "launch" && state.hearts <= 0
    ? [heartsOut, ...scripts.launch.slice(1)]
    : scripts[id];

const bar = 22;
const names: Readonly<Record<"defu" | "glitchy" | "sparky", string>> = {
  defu: "DEFU",
  glitchy: "GLITCHY",
  sparky: "SPARKY",
};
const nameColours: Readonly<Record<"defu" | "glitchy" | "sparky", string>> = {
  defu: colour.pink,
  glitchy: colour.mint,
  sparky: colour.cyan,
};

// How far into its scene the state is, from 0 to 1.
const into = (state: WoodsState, start: number, id: SceneId): number =>
  Math.min(1, (state.tick - start) / sceneTicks[id]);

function bars(
  context: CanvasRenderingContext2D,
  script: readonly Line[],
  share: number,
): void {
  const closed = Math.min(1, share * 12);
  const tall = Math.round(bar * closed);
  block(context, "#000000", 0, 0, 256, tall);
  block(context, "#000000", 0, 144 - tall, 256, tall);
  if (closed < 1) return;
  write(context, "SPACE OR USE: SKIP", 252, 4, 7, colour.lavender, "right");
  const line =
    script[Math.min(script.length - 1, Math.floor(share * script.length))];
  if (line === undefined) return;
  if (line.who === null) {
    lines(line.words, 58).forEach((text, row) =>
      write(context, text, 8, 126 + row * 7, 7, colour.white, "left"),
    );
    return;
  }
  if (line.who === "defu")
    sprite(context, defuRows.slice(0, 16), defuKey(false), 6, 125);
  else if (line.who === "sparky")
    sprite(context, sparkyRows, sparkyKey, 6, 124);
  else sprite(context, glitchyFront, glitchyColours, 6, 125);
  write(context, names[line.who], 26, 123, 6, nameColours[line.who], "left");
  lines(line.words, 54).forEach((text, row) =>
    write(context, text, 26, 130 + row * 7, 7, colour.white, "left"),
  );
}

const lerp = (from: Spot, to: Spot, share: number): Spot => ({
  x: Math.round(from.x + (to.x - from.x) * share),
  y: Math.round(from.y + (to.y - from.y) * share),
});
const rocket = middleOf("R");
const rocketPoint: Spot = {
  x: (rocket.x - 0.5) * tileSize,
  y: (rocket.y - 0.5) * tileSize,
};

function confetti(context: CanvasRenderingContext2D, tick: number): void {
  const fills = [
    colour.gold,
    colour.mint,
    colour.pink,
    colour.cyan,
    colour.lavender,
  ];
  for (let bit = 0; bit < 40; bit += 1) {
    const x = (bit * 67 + tick * ((bit % 3) + 1)) % 256;
    const y = (bit * 23 + tick * ((bit % 4) + 1)) % 144;
    block(context, fills[bit % fills.length] ?? colour.gold, x, y, 2, 2);
  }
}

export function drawScene(
  context: CanvasRenderingContext2D,
  state: WoodsState,
  base: Base,
  layered: boolean,
): void {
  const { scene } = state;
  if (scene === null) return;
  const share = into(state, scene.start, scene.id);
  if (!layered) {
    if (scene.id === "launch") liftOff(context, state, base, share);
    else if (scene.id === "lair") {
      const from = glitchyOnBase(base, state.tick);
      const to = { x: defu.x * tileSize, y: defu.y * tileSize };
      drawBase(
        context,
        state,
        base,
        cameraOn(lerp(from, to, Math.min(1, share * 1.5))),
      );
    } else if (scene.id === "peace") {
      drawBase(context, state, base, cameraOn(rocketPoint));
      confetti(context, state.tick);
    } else {
      drawBase(context, state, base);
      context.globalAlpha = Math.max(0, 1 - share * 3);
      block(context, "#140a33", 0, 0, 256, 144);
      context.globalAlpha = 1;
    }
  }
  bars(context, scriptOf(scene.id, state), share);
}
