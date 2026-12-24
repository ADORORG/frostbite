import { type PerspectiveCamera, Vector3 } from "three";

import type { Box } from "../rules/geometry.ts";
import type { Framed } from "./book/held.ts";
import type { Placed } from "./family.ts";
import type { Framing } from "./farewell.ts";
import { handsShot } from "./hands-shot.ts";
import type { Seat } from "./seats.ts";
import { intoGlass, pairOf, twoShot } from "./two-shot.ts";
import type { Peering } from "./world/swinging.ts";

// The shots the camera knows: how far off it stands, how high, where round the lead, what it looks at and through how wide a lens.
export type Intent =
  | "breath"
  | "dance"
  | "farewell"
  | "finale"
  | "follow"
  | "group"
  | "hands"
  | "lean"
  | "making"
  | "peer"
  | "read"
  | "seat"
  | "select"
  | "swing"
  | "talk"
  | "vision";

// The camera in the player's own hand: how far round the lead it has been swung and how far up (radians), how near it has been brought (1 is
// the shot's own distance), and whether it is being held now.
export interface Turned {
  readonly held: boolean;
  readonly near: number;
  readonly over: number;
  readonly round: number;
}

export interface CameraFrame {
  readonly camera: PerspectiveCamera;
  readonly dt: number;
  // Who or what else is in the shot (the one talked to, the snake), if anyone.
  readonly focus: Vector3 | null;
  // Where the lead's eyes are and what they look at, while something is held up to them (see book/held.ts).
  readonly framed?: Framed | null;
  // The head of the one of the family the lead is with, if it is one of them.
  readonly other?: Vector3 | null;
  // Whether the lead is looking into a looking glass (at the focus).
  readonly glass?: boolean;
  // The way the thing being made, or the glass, faces, if it has a front.
  readonly faces?: Vector3 | null;
  // The farewell's shot, while it plays.
  readonly framing: Framing | null;
  readonly group: readonly Placed[];
  // Between the lead's hands.
  readonly hands: Vector3 | null;
  // The height of the ground at a point (it rises on the hill), so the camera never goes under it.
  readonly ground?: (x: number, z: number) => number;
  readonly intent: Intent;
  // The seat the lead sits on, if any, and from where it is best seen.
  readonly seat?: Pick<Seat, "seen"> | null;
  // What has just been opened, for a look at what is in it.
  readonly peering?: Peering | null;
  readonly lead: Placed;
  // How far the player has turned the camera themselves; and whether the lead is walking (the camera comes round behind them only then).
  readonly turned?: Turned | null;
  readonly walking?: boolean;
  readonly walls: readonly Box[];
}

export interface Shot {
  readonly distance: number;
  // A close shot may look round the lead for an angle with no wall in the way.
  readonly flex?: true;
  readonly fov: number;
  readonly height: number;
  readonly look: Vector3;
  // The boom's angle, behind the lead (0) or in front (pi).
  readonly swing: number;
  // Where the camera stands, if that is not at the end of the boom.
  readonly stand?: Vector3;
}

export const forward = (yaw: number): Vector3 =>
  new Vector3(Math.sin(yaw), 0, Math.cos(yaw));

// The shots of a moment that are one shot before a looking glass, over the shoulder into it.
const shared: ReadonlySet<Intent> = new Set(["breath", "lean", "talk"]);

export function shotFor(frame: CameraFrame): Shot {
  const { lead } = frame;
  const h = lead.height;
  const head = lead.at.clone().add(new Vector3(0, h * 0.88, 0));
  if (frame.glass === true && frame.focus !== null && shared.has(frame.intent))
    return {
      distance: 2,
      fov: 46,
      height: h,
      swing: 0,
      ...intoGlass(
        head,
        frame.focus,
        frame.faces ?? forward(lead.yaw + Math.PI),
        frame.walls,
      ),
    };
  switch (frame.intent) {
    case "lean":
      return {
        distance: h * 2.1,
        fov: 44,
        height: h * 0.62,
        look: lead.at.clone().add(new Vector3(0, h * 0.5, 0)),
        swing: Math.PI,
      };
    // Sat down: from the front and a little to one side, far enough back to see whoever sits beside them.
    case "seat": {
      const spread = frame.group.reduce(
        (far, one) => Math.max(far, one.at.distanceTo(lead.at)),
        0,
      );
      return {
        distance:
          frame.seat?.seen?.far ?? h * 1.5 + 1.1 + Math.min(1.6, spread) * 0.9,
        flex: true,
        fov: 46,
        height: h * 0.72,
        look: lead.at.clone().add(new Vector3(0, h * 0.45, 0)),
        swing: frame.seat?.seen?.round ?? Math.PI - 0.5,
      };
    }
    // On the swing: off to the side, still, to see the whole of its arc under the tree.
    case "swing":
      return {
        distance: 6.4,
        fov: 50,
        height: 1.35,
        look: lead.at.clone().add(new Vector3(0, 1.45, 0)),
        swing: -Math.PI / 2,
      };
    case "group": {
      const middle = frame.group
        .reduce((sum, one) => sum.add(one.at), lead.at.clone())
        .divideScalar(frame.group.length + 1);
      const spread = frame.group.reduce(
        (far, one) => Math.max(far, one.at.distanceTo(middle)),
        0,
      );
      return {
        distance: h * 2.2 + spread * 1.6,
        fov: 52,
        height: h * 1.45,
        look: middle.add(new Vector3(0, h * 0.62, 0)),
        swing: 0.35,
      };
    }
    case "talk": {
      if (frame.other != null) return pairOf(frame, frame.other, 2.5);
      const other =
        frame.focus ?? head.clone().add(forward(lead.yaw).multiplyScalar(2));
      // A two-shot: from beside the line between them, far enough back to hold both, so neither stands in front of the other.
      return {
        distance: h * 1.25 + 1.35,
        flex: true,
        fov: 44,
        height: h * 0.98,
        look: head.clone().lerp(other, 0.5),
        swing: 1.12,
      };
    }
    // The lead's own eyes.
    case "read": {
      const { framed } = frame;
      return {
        distance: 1,
        fov: framed?.fov ?? 44,
        height: h * 0.9,
        look: framed?.look ?? head,
        swing: 0,
        ...(framed == null ? {} : { stand: framed.eye }),
      };
    }
    // A look at what is in something just opened, past whoever opened it.
    case "peer":
      return {
        distance: 2.4,
        fov: 46,
        height: h,
        look: frame.peering?.look ?? head,
        swing: 0,
        ...(frame.peering == null
          ? {}
          : { stand: frame.peering.stand.clone() }),
      };
    // While something is being made: beside its maker, where it is seen best, wide enough for the whole of it.
    case "making": {
      const made = frame.focus ?? head;
      return {
        distance: 3,
        fov: 50,
        height: h,
        look: head.clone().lerp(made, 0.6),
        stand: twoShot({
          distance: 3,
          faces: frame.faces ?? null,
          facing: lead.yaw,
          from: head,
          lift: 0.25,
          to: made,
          walls: frame.walls,
        }),
        swing: 0,
      };
    }
    case "vision":
      return {
        distance: h * 2.5,
        fov: 54,
        height: h * 1.7,
        look: head.clone().add(forward(lead.yaw).multiplyScalar(3.2)),
        swing: 0,
      };
    case "hands":
      return handsShot(frame);
    case "breath":
      if (frame.other != null) return pairOf(frame, frame.other, 1.9);
      return {
        distance: h * 1.25,
        flex: true,
        fov: 42,
        height: h * 0.8,
        look: lead.at.clone().add(new Vector3(0, h * 0.74, 0)),
        swing: frame.focus === null ? 2.6 : 1.75,
      };
    case "dance":
      return {
        distance: h * 2.4,
        fov: 46,
        height: h * 0.75,
        look: lead.at.clone().add(new Vector3(0, h * 0.5, 0)),
        swing: 0.75,
      };
    // The farewell (see farewell.ts): the camera stands before its anchor, looking where the farewell says.
    case "farewell": {
      const framing = frame.framing;
      return {
        distance: framing?.distance ?? 5.5,
        fov: framing?.fov ?? 52,
        height: framing?.height ?? 1.5,
        look: framing?.look ?? lead.at.clone().add(new Vector3(0, h, 0)),
        swing: 0,
      };
    }
    case "finale": {
      const snake = frame.focus ?? lead.at.clone().add(new Vector3(0, 4, -4));
      return {
        distance: 8.5,
        fov: 58,
        height: 1.1,
        look: lead.at.clone().lerp(snake, 0.55),
        swing: 0.9,
      };
    }
    case "select":
      return {
        distance: h * 2.4 + 2.2,
        fov: 44,
        height: h * 0.8,
        look: lead.at
          .clone()
          .lerp(frame.focus ?? lead.at, 0.35)
          .add(new Vector3(0, h * 0.82, 0)),
        swing: Math.PI,
      };
    case "follow": {
      // Back and up a little more for each of the family walking with the lead, so none of them stands between the camera and the lead.
      const near = frame.group.filter(
        (one) => one.at.distanceTo(lead.at) < 4,
      ).length;
      return {
        distance: Math.max(2.4, h * 1.85) + near * 0.55,
        flex: true,
        fov: 50 + near * 1.5,
        height: h * 1.1 + 0.18 + near * 0.35,
        look: head.add(forward(lead.yaw).multiplyScalar(1.6 + near * 0.35)),
        swing: 0,
      };
    }
  }
}
