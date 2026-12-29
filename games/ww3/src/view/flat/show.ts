import { wrestlerOf } from "../../roster/index.ts";
import type { Picture, Scene3, Stroll } from "../scene3.ts";
import { drawFace, drawFigure, type Pose } from "./figure.ts";
import { cave, glow, hall, hill, island, room, type Frame } from "./places.ts";
import { drawMatch } from "./ring.ts";

// The whole game drawn flat, on the screen's own canvas: for a browser that has no WebGL, or that draws it without a graphics card (a
// frame or two a second, and no key answered meanwhile). Same rules, same places, same people; only the picture is simpler.

export interface FlatShow extends Picture {
  face(fighter: number, into: HTMLCanvasElement): void;
}

// The picture is made this often at most (seconds): with no graphics card the processor makes it, and has the game to run as well.
export const every = 1 / 32;

const walking = (walker: Stroll | undefined): Pose =>
  walker?.sitting === true
    ? "sit"
    : walker?.dance !== undefined
      ? "dance"
      : walker?.moving === true
        ? "walk"
        : "stand";

// Null where not even a flat picture can be drawn.
export function createFlatShow(canvas: HTMLCanvasElement): FlatShow | null {
  const ink = canvas.getContext("2d");
  if (ink === null) return null;
  let scene: Scene3 = { kind: "empty" };
  let drawn = -1;
  let hit = -9;
  const stand = (
    frame: Frame,
    fighter: number,
    pose: Pose,
    at: readonly [number, number],
    tall: number,
    way = 1,
  ): void =>
    drawFigure(ink, ...at, {
      pose,
      tall,
      time: frame.time,
      way,
      wrestler: wrestlerOf(fighter),
    });
  const paint = (frame: Frame): void => {
    const { high, time, wide } = frame;
    const middle = [wide / 2, high * 0.86] as const;
    const now = scene;
    if (now.kind === "empty" || now.kind === "opening") return cave(frame, 0);
    if (now.kind === "match") {
      drawMatch(frame, now.match);
      if (time - hit < 0.12)
        glow(ink, wide / 2, high / 2, wide * 0.5, "#fff0c8", 0.35);
      return;
    }
    const { colours } = wrestlerOf(now.fighter).look;
    if (now.kind === "gate") {
      const open =
        now.opened < 0 ? 0 : Math.min(1, Math.max(0, time - now.opened) / 1.6);
      cave(frame, open);
      if (open > 0.4) stand(frame, now.fighter, "up", middle, high * 0.5);
    } else if (now.kind === "town") {
      const walker = now.walker ?? { look: -Math.PI / 2, x: 0, z: 26 };
      const scale = island(frame, walker, now.lit ?? []);
      stand(
        frame,
        now.fighter,
        walking(now.walker),
        [wide / 2, high * 0.6 + scale * 0.6],
        Math.max(54, scale * 3.4),
      );
    } else if (
      now.kind === "store" ||
      now.kind === "home" ||
      now.kind === "under"
    ) {
      const which =
        now.kind === "store" ? now.store : now.kind === "home" ? now.tier : 0;
      const { at, scale } = room(frame, now.kind, which);
      const { walker } = now;
      const [x, z] = [walker?.x ?? 0, walker?.z ?? 1.6];
      const tall = scale * 1.8;
      const way = Math.sin(walker?.yaw ?? 1) < 0 ? -1 : 1;
      stand(frame, now.fighter, walking(walker), at(x, z), tall, way);
    } else if (now.kind === "climb") {
      const at = hill(frame, now.at);
      const pose = now.failing === true ? "sit" : "walk";
      stand(frame, now.fighter, pose, at, high * 0.22);
    } else {
      hall(frame, colours);
      const partner =
        now.kind === "studio"
          ? now.rival
          : now.kind === "bowl"
            ? now.rider
            : undefined;
      const lively =
        now.kind === "studio" ||
        now.kind === "bowl" ||
        (now.kind === "walkout" && now.dancing);
      const training = now.kind === "gym" && now.drilling;
      const pose: Pose = lively
        ? "dance"
        : training
          ? time - now.hit < 0.25
            ? "strike"
            : "stand"
          : now.kind === "walkout" && now.walking
            ? "walk"
            : now.kind === "entrance"
              ? "up"
              : "stand";
      const aside = partner === undefined ? 0 : wide * 0.14;
      stand(
        frame,
        now.fighter,
        pose,
        [wide / 2 - aside, middle[1]],
        high * 0.62,
      );
      if (partner !== undefined)
        stand(
          frame,
          partner,
          "dance",
          [wide / 2 + aside, middle[1]],
          high * 0.62,
          -1,
        );
    }
  };
  return {
    face: (fighter, into) => drawFace(into, wrestlerOf(fighter)),
    frame(_dt, time) {
      if (time - drawn < every && time >= drawn) return;
      drawn = time;
      paint({ high: canvas.height, ink, time, wide: canvas.width });
    },
    land(events) {
      if (events.length > 0) hit = drawn;
    },
    set(next) {
      scene = next;
    },
  };
}
