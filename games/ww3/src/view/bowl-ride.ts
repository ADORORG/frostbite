import { Vector3 } from "three";

import { lipEvery, lipTick, playersLip } from "../rules/road/bowl.ts";
import { noDirection } from "../rules/road/dance.ts";
import { aroundCourt, court, frontAngle, frontOf } from "../world/town-map.ts";
import type { Act } from "./body/animate.ts";
import type { Shot } from "./camera.ts";
import type { Local, Solo } from "./locals.ts";
import { bowlSession } from "./scenes/hover-park.ts";
import type { Place } from "./solos.ts";

// A game of H.O.V.E.R. on screen, in the Hover Park's bowl. The two riders take turns: the one whose lip is coming carves down across
// the bowl from the far wall and up to the lip, pops into the air over it and does the trick (a flip tumbles them over, a grab tucks
// them up, a spin turns them round, held one way it leans that way), and drops back in clean, or bails and tumbles if they missed it;
// the other waits on the rim, board under their feet. The camera stands on the rim side-on to the bowl, follows whoever rides, and
// comes in low and close as they hang over the lip.

type BowlNow = Extract<Solo, { kind: "bowl" }>;

const [centreX, centreZ] = aroundCourt(
  2,
  frontAngle(frontOf("park", 2)),
  court.face + 11,
);
const reach = 5.6;
const air = 18;
// The bowl's floor rising to its lip, by how far out (metres).
const heightAt = (out: number): number =>
  0.05 + (Math.min(6, Math.abs(out)) / 6) ** 2 * 1.9;

// Which way along the bowl a lip is: one side for even lips, the other for odd.
const sideOf = (lip: number): number => (lip % 2 === 0 ? 1 : -1);

// What a rider of lip `lip` is doing at `tick`: carving to the lip, in the air over it, or nothing (waiting).
function ride(
  lip: number,
  tick: number,
  trick: number,
  landed: boolean,
): { readonly x: number; readonly y: number; readonly act: Act } | null {
  const at = lipTick(lip);
  const side = sideOf(lip);
  if (tick < at - lipEvery || tick > at + air) return null;
  if (tick <= at) {
    const u = (tick - (at - lipEvery)) / lipEvery;
    const x = -Math.cos(Math.PI * u) * reach * side;
    return {
      act: { gait: -1, lift: 0.24, pose: "ride", snap: 1.4 },
      x,
      y: heightAt(x),
    };
  }
  const k = (tick - at) / air;
  const up = Math.sin(Math.PI * k) * 1.6;
  const button = trick & 3;
  const leaning = trick >> 2 !== noDirection ? 0.4 : 0;
  const act: Act = landed
    ? {
        gait: -1,
        lift: up + 0.24,
        pose: button === 1 ? "tuck" : "ride",
        snap: 3,
        spin: button === 0 ? k * Math.PI * 2 : leaning * Math.sin(Math.PI * k),
      }
    : { lie: k > 0.6 ? 1 : 0, lift: up, pose: "lying", snap: 2, spin: k * 3 };
  return {
    act,
    x: side * (reach + 0.3 * Math.sin(Math.PI * k)),
    y: heightAt(reach),
  };
}

export function ridingTheBowl(
  now: BowlNow,
  place: Place,
  local: Local,
  riderKey: string,
  time: number,
): Shot {
  bowlSession.at = time;
  const trick = now.log < 0 ? 2 : now.log % 36;
  const landed = now.log < 0 || now.log % 72 >= 36;
  // The lip being ridden now, and the one just ridden (still in the air over it).
  const lips = [now.lip - 1, now.lip].filter((lip) => lip >= 0);
  let watched = new Vector3(centreX, 1, centreZ);
  let close = 0;
  for (const player of [true, false]) {
    let shown: ReturnType<typeof ride> = null;
    let lipShown = -1;
    for (const lip of lips) {
      if (playersLip(lip) !== player) continue;
      const done = lip < now.lip;
      const going = ride(lip, now.tick, done ? trick : 2, done ? landed : true);
      if (going !== null) {
        shown = going;
        lipShown = lip;
      }
    }
    const side = player ? 1 : -1;
    const x = centreX + (shown?.x ?? side * 7.2);
    const z = centreZ + (player ? 0.6 : -0.6);
    const y = shown?.y ?? 2;
    const act: Act = shown?.act ?? {
      lift: 0.24,
      mix: (Math.sin(time * 2 + (player ? 0 : 1)) + 1) / 2,
      next: "flex",
      pose: "stand",
    };
    const yaw =
      shown === null
        ? player
          ? -Math.PI / 2
          : Math.PI / 2
        : sideOf(lipShown) * (Math.PI / 2);
    const lifted = { ...act, lift: (act.lift ?? 0) + y };
    if (player) place(lifted, x, z, 0, yaw);
    else local(riderKey, now.rider, lifted, x, z, yaw);
    if (shown !== null) {
      watched = new Vector3(x, y + 1, z);
      close = Math.max(
        close,
        Math.min(
          1,
          Math.max(0, 1 - Math.abs(now.tick - lipTick(lipShown)) / 20),
        ),
      );
    }
  }
  return {
    fov: 46 - close * 8,
    from: new Vector3(
      centreX + (watched.x - centreX) * 0.5,
      6.8 - close * 2,
      centreZ + 13 - close * 3,
    ),
    kind: "fly",
    look: watched,
    rate: 3,
  };
}
