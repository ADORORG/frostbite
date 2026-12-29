import { CylinderGeometry, Group, Mesh, Vector3 } from "three";

import type { Wrestler } from "../roster/index.ts";
import type { Shot } from "./camera.ts";
import type { Cast } from "./cast.ts";
import { glow, metal } from "./clay.ts";
import { momentOf, type Plan, type Style } from "./entrance.ts";
import type { Effects } from "./fx.ts";
import { rideModel } from "./vehicles.ts";

// An entrance as it plays: the wrestler and whatever brings them (the sky lift's platform, the hatch in the mat, the jet, the rocket,
// the saucer) moved along the plan, flames and sparks on cue, and the camera following, or grabbed.

export interface EntranceView {
  // Plays `t` seconds of an entrance; says where to point the camera, how loud the crowd is, and whether the lens is in their hands.
  frame(
    wrestler: Wrestler,
    bling: number,
    plan: Plan,
    t: number,
    dt: number,
    time: number,
  ): { readonly shot: Shot; readonly heat: number; readonly grab: boolean };
  hide(): void;
}

function lift(): Group {
  const group = new Group();
  const deckPlate = new Mesh(
    new CylinderGeometry(0.9, 0.9, 0.12, 24),
    metal("#c8ccd4"),
  );
  group.add(deckPlate);
  for (let cable = 0; cable < 4; cable += 1) {
    const line = new Mesh(
      new CylinderGeometry(0.015, 0.015, 14, 4),
      metal("#3a3f4a"),
    );
    line.position.set(
      Math.sin((cable * Math.PI) / 2) * 0.8,
      7,
      Math.cos((cable * Math.PI) / 2) * 0.8,
    );
    group.add(line);
  }
  return group;
}

function hatch(): Mesh {
  return new Mesh(
    new CylinderGeometry(0.95, 0.95, 0.06, 28),
    glow("#ffe2a8", 2.6),
  );
}

export function createEntranceView(
  world: Group,
  cast: Cast,
  effects: Effects,
): EntranceView {
  const holders = new Map<Style, Group | Mesh>();
  const rideOf = (style: Style): Group | Mesh | null => {
    if (style === "crowd") return null;
    const known = holders.get(style);
    if (known !== undefined) return known;
    const made =
      style === "sky" ? lift() : style === "floor" ? hatch() : rideModel(style);
    world.add(made);
    holders.set(style, made);
    return made;
  };
  let last = -1;
  const hideAll = (): void => {
    for (const held of holders.values()) held.visible = false;
  };
  return {
    frame(wrestler, bling, plan, t, dt, time) {
      const moment = momentOf(plan, t);
      const actor = cast.actor(
        `entrance:${String(wrestler.fighter.index)}`,
        wrestler,
        bling,
      );
      actor.yaw = moment.yaw;
      cast.move(
        actor,
        { ...moment.act, carry: true, lift: moment.lift },
        moment.x,
        moment.z,
        null,
        dt,
        time,
      );
      hideAll();
      const ride = rideOf(plan.style);
      if (ride !== null && moment.ride !== null) {
        ride.visible = true;
        ride.position.set(...moment.ride);
        if (plan.style === "jet") ride.rotation.y = 0;
      }
      // Cues: sparks at the start, flames down the aisle for the cinematic, a landing that shakes the building.
      if (last > t || last < 0) {
        effects.pyro(new Vector3(-3, 0.5, -13));
        effects.pyro(new Vector3(3, 0.5, -13));
      }
      if (
        plan.cinematic &&
        Math.floor(t * 2.5) !== Math.floor(Math.max(0, last) * 2.5)
      ) {
        effects.flames(new Vector3(-2.4, -1, moment.z - 2));
        effects.flames(new Vector3(2.4, -1, moment.z - 2));
      }
      if (plan.style === "jet" && last < 2.8 && t >= 2.8)
        effects.slam(new Vector3(moment.x, 0, moment.z));
      last = t;
      const head = new Vector3(
        moment.x,
        moment.lift + actor.body.stature.scale * 1.62,
        moment.z,
      );
      const shot: Shot = moment.grab
        ? { at: head, kind: "grab" }
        : {
            at: new Vector3(moment.x, moment.lift, moment.z),
            kind: "entrance",
          };
      return { grab: moment.grab, heat: moment.heat, shot };
    },
    hide() {
      hideAll();
      last = -1;
    },
  };
}
