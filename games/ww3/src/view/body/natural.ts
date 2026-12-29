import { Quaternion, Vector3 } from "three";

import {
  carryBack,
  carryHead,
  carryNeck,
  inAll,
  recorded,
  straightens,
} from "../people/carriage.ts";
import { createMover, type Moving } from "../people/mover.ts";
import {
  balls,
  bendsAt,
  type Gait,
  gaits,
  hinges,
  liftAt,
  type Posture,
} from "../people/moves.ts";
import type { Frame } from "./frame.ts";
import { at } from "./joints.ts";

// How real people move, put on a wrestler's own skeleton: they stand, walk and run from recordings (the townsfolk's: `people/moves.ts`),
// stepping exactly as far as they are carried so no foot slides, backs and heads held up as `people/carriage.ts` holds them, and the hips
// set so the lower foot touches the ground. Each frame it gives a turn for every joint a recording has; the animator lays its poses over
// that, or takes only the legs (a wrestler in a fight keeps their fists up as they run).

export interface Natural {
  // The turn of each joint, by its number (none for a joint no recording has).
  readonly turns: readonly (Quaternion | null)[];
  // Which joints are hips and legs.
  readonly legs: ReadonlySet<number>;
  // Moves on by `dt` at `speed` (metres a second), doing `moving` over it if anything.
  update(dt: number, speed: number, moving: Moving | null): void;
  // How far the hips sink (metres) for the lower foot to stand on the ground, with the legs turned as they are now.
  sink(): number;
}

const bodyJoint: Readonly<Record<string, string>> = {
  spine: "spine1",
  foreL: "forearmL",
  foreR: "forearmR",
};
const named = (name: string): number => at(bodyJoint[name] ?? name);
const backs = ["pelvis", "spine", "spine2", "chest"] as const;
const xAxis = new Vector3(1, 0, 0);
const yAxis = new Vector3(0, 1, 0);
const zAxis = new Vector3(0, 0, 1);
const names = Object.values(gaits) as readonly Gait[];

export function createNatural(
  frame: Frame,
  tall: number,
  seed: number,
): Natural {
  const gait = names[seed % names.length] ?? gaits.steady;
  const shin = (joint: string): Vector3 =>
    frame.local[at(joint)] ?? new Vector3();
  const legLength = (shin("kneeL").length() + shin("ankleL").length()) * tall;
  const mover = createMover(gait, legLength, seed);
  const turns: (Quaternion | null)[] = frame.local.map(() => null);
  for (const name of [...balls, ...hinges])
    turns[named(name)] = new Quaternion();
  const legs = new Set(
    ["hip", "knee", "ankle", "toes"].flatMap((name) => [
      at(`${name}L`),
      at(`${name}R`),
    ]),
  );
  const turnOf = (name: string): Quaternion =>
    turns[named(name)] ?? new Quaternion();
  const under = new Quaternion();
  const whole = new Quaternion();
  const part = new Quaternion();
  const quarter = { L: new Quaternion(), R: new Quaternion() };
  quarter.L.setFromAxisAngle(yAxis, -Math.PI / 2);
  quarter.R.setFromAxisAngle(yAxis, Math.PI / 2);
  const hang = new Vector3();
  const place = new Vector3();
  let lifted = 0;

  const lay = (posture: Posture): void => {
    balls.forEach((name, ball) => {
      turnOf(name).fromArray(posture, ball * 4);
    });
    // The back only so far, the neck on it, and the head level (see people/carriage.ts).
    under.identity();
    for (const name of backs) under.multiply(turnOf(name));
    const upright = straightens(under);
    for (const name of backs) carryBack(turnOf(name), upright);
    whole.identity();
    for (const name of backs) whole.multiply(turnOf(name));
    carryNeck(turnOf("neck"), whole);
    under.copy(whole).multiply(turnOf("neck"));
    const head = turnOf("head");
    head.premultiply(under);
    carryHead(head, under, recorded);
    head.premultiply(under);
    carryHead(head, under, inAll);
    hinges.forEach((name, hinge) => {
      const bent = posture[bendsAt + hinge] ?? 0;
      const turn = turnOf(name);
      if (name === "foreL" || name === "foreR")
        turn.setFromAxisAngle(
          yAxis,
          bent + (name === "foreL" ? Math.PI / 2 : -Math.PI / 2),
        );
      else
        turn.setFromAxisAngle(xAxis, name.startsWith("elbow") ? -bent : bent);
    });
    for (const side of ["L", "R"] as const) {
      // The recordings' hand lies a quarter turn round from a wrestler's.
      const wrist = turnOf(`wrist${side}`);
      wrist
        .premultiply(quarter[side])
        .multiply(part.copy(quarter[side]).invert());
      // A hanging arm is held clear of a broad body.
      const shoulder = turnOf(`shoulder${side}`);
      const hangs = Math.max(
        0,
        -hang.set(0, -1, 0).applyQuaternion(shoulder).y,
      );
      const wide = (gait.wide + 0.2) * hangs * hangs;
      shoulder.premultiply(
        part.setFromAxisAngle(zAxis, side === "L" ? wide : -wide),
      );
    }
    lifted = posture[liftAt] ?? 0;
  };
  // How low a foot is under the hips' own height, its legs turned as they are.
  const reachOf = (side: "L" | "R", straight: boolean): number => {
    under.identity();
    place.set(0, 0, 0);
    let lowest = 0;
    const down = (joint: string): void => {
      place.add(
        hang
          .copy(shin(`${joint}${side}`))
          .multiplyScalar(tall)
          .applyQuaternion(under),
      );
      if (!straight) under.multiply(turnOf(`${joint}${side}`));
      else if (joint === "hip")
        under.multiply(frame.rest[at(`hip${side}`)] ?? part.identity());
    };
    under.copy(straight ? part.identity() : turnOf("pelvis"));
    for (const joint of ["hip", "knee", "ankle"]) down(joint);
    // The heel, a little behind and under the ankle; and the ball of the foot.
    lowest = Math.min(
      lowest,
      place.y +
        hang.set(0, -0.06 * tall, -0.05 * tall).applyQuaternion(under).y,
    );
    down("toes");
    return Math.min(lowest, place.y);
  };
  const standing = Math.min(reachOf("L", true), reachOf("R", true));
  return {
    legs,
    sink: () =>
      Math.min(reachOf("L", false), reachOf("R", false)) -
      standing -
      lifted * legLength,
    turns,
    update(dt, speed, moving) {
      lay(mover.update(dt, speed, moving));
    },
  };
}
