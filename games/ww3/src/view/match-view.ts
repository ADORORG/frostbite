import {
  Group,
  Mesh,
  MeshBasicMaterial,
  RingGeometry,
  SphereGeometry,
  Vector3,
} from "three";

import { roster, type Wrestler } from "../roster/index.ts";
import { parseLook } from "../roster/looks.ts";
import {
  event,
  item,
  itemCount,
  mode,
  type MatchState,
} from "../rules/match/types.ts";
import { announcers, seats } from "./arena/pit.ts";
import { shownOf } from "./acts.ts";
import { at } from "./body/joints.ts";
import type { Shot } from "./camera.ts";
import type { Cast } from "./cast.ts";
import { glow } from "./clay.ts";
import { refereeName } from "./body/styles.ts";
import { itemModel } from "./items.ts";
import { createTakedown } from "./takedown.ts";

// A match as it is shown: every wrestler posed from the rules each frame, with what they hold in their hand, a glow of Diamond Hands
// round their feet, a coffin over anyone laid to rest and a sky-high arc for anyone hit with the Moon Shot; the referee keeping to the
// action's near side and getting down to count; the announcers in the pit, on their feet for the big moments; and, while anyone is
// counted down in a pin, the take-down view in close on their faces (`takedown.ts`).

export const referee: Wrestler = (() => {
  const base = roster[0];
  if (base === undefined) throw new RangeError("The roster is empty.");
  const { look, theme } = parseLook(
    "referee human m #e0b590 short #2a1a14 none tee pants none clean #f4f4f4 #18181c #18181c R march 120 40",
  );
  return { ...base, look, name: refereeName, nick: "", theme };
})();

export interface Posed {
  // Where the action is (for the camera) and the keys of every actor shown.
  readonly around: readonly Vector3[];
  readonly keys: readonly string[];
  // The take-down view's shot while a pin is on (and a moment after), or none.
  readonly takedown: Shot | null;
}

export interface MatchView {
  frame(
    match: MatchState,
    blings: readonly number[],
    dances: readonly number[],
    frac: number,
    dt: number,
    time: number,
    hype: number,
  ): Posed;
  // An event the rules coded: the view's own part in it (who was launched, who is resting).
  land(code: number, match: MatchState, time: number): void;
}

interface Extras {
  readonly hands: Group;
  readonly halo: Mesh;
  readonly coffin: Group;
  // Flow State's shield of calm: a glowing sphere round the body.
  readonly shield: Mesh;
}

export function createMatchView(world: Group, cast: Cast): MatchView {
  const extras: Extras[] = [];
  const launched = new Map<number, number>();
  const resting = new Map<number, number>();
  const extrasFor = (index: number): Extras => {
    const known = extras[index];
    if (known !== undefined) return known;
    const hands = new Group();
    for (let kind = 0; kind < itemCount; kind += 1) hands.add(itemModel(kind));
    const halo = new Mesh(new RingGeometry(0.45, 0.62, 28), glow("#bfefff", 2));
    halo.rotation.x = -Math.PI / 2;
    const coffin = itemModel(item.coffin);
    coffin.scale.setScalar(3);
    const shield = new Mesh(
      new SphereGeometry(1.1, 24, 16),
      new MeshBasicMaterial({
        color: "#7ff0e0",
        depthWrite: false,
        opacity: 0.26,
        transparent: true,
      }),
    );
    world.add(hands, halo, coffin, shield);
    const made = { coffin, halo, hands, shield };
    extras[index] = made;
    return made;
  };
  const wrist = new Vector3();
  const takedown = createTakedown();
  const heads: Vector3[] = [];
  const faces: Vector3[] = [];
  return {
    frame(match, blings, dances, frac, dt, time, hype) {
      const around: Vector3[] = [];
      const keys: string[] = [];
      match.wrestlers.forEach((w, index) => {
        const wrestler = roster[w.fighter];
        if (wrestler === undefined) return;
        const key = `match:${String(index)}:${String(w.fighter)}`;
        keys.push(key);
        const actor = cast.actor(key, wrestler, blings[index] ?? 0);
        const shown = shownOf(
          match,
          index,
          frac,
          w.fighter,
          dances[index] ?? w.fighter,
        );
        const flying = time - (launched.get(index) ?? -9);
        const moon = flying < 1.3 ? Math.sin((Math.PI * flying) / 1.3) * 5 : 0;
        const act = {
          ...shown.act,
          lift: shown.lift + (shown.act.lift ?? 0) + moon,
          spin: moon > 0 ? flying * 9 : shown.act.spin,
        };
        cast.move(
          actor,
          act,
          shown.x,
          shown.z,
          shown.face,
          dt,
          time,
          shown.turn,
        );
        const extra = extrasFor(index);
        extra.hands.visible = w.item >= 0;
        extra.hands.children.forEach((model, kind) => {
          model.visible = kind === w.item;
        });
        if (w.item >= 0) {
          actor.body.bones[at("wristR")]?.getWorldPosition(wrist);
          extra.hands.position.copy(wrist).add(new Vector3(0, -0.12, 0));
        }
        extra.halo.visible = w.armour > 0;
        extra.halo.position.set(shown.x, 0.03, shown.z);
        extra.halo.rotation.z = time * 2;
        extra.shield.visible = w.flowing > 0;
        extra.shield.position.set(shown.x, 1 + shown.lift, shown.z);
        extra.shield.scale.setScalar(1 + Math.sin(time * 6) * 0.06);
        const rest = (resting.get(index) ?? -9) > time && w.mode === mode.down;
        extra.coffin.visible = rest;
        if (rest) extra.coffin.position.set(shown.x, 0.02, shown.z);
        if (w.mode !== mode.out) around.push(new Vector3(shown.x, 0, shown.z));
        const head = actor.body.bones[at("head")];
        head?.getWorldPosition((heads[index] ??= new Vector3()));
        head?.getWorldDirection((faces[index] ??= new Vector3()));
      });
      // The referee keeps to the action's near side, out of the way, and goes down to count a pin.
      const ref = cast.actor("referee", referee, 0);
      keys.push("referee");
      const pinned = match.wrestlers.find((w) => w.mode === mode.pinned);
      const centre = around
        .reduce((sum, point) => sum.clone().add(point), new Vector3())
        .divideScalar(Math.max(1, around.length));
      const want =
        pinned === undefined
          ? new Vector3(centre.x + 1.4, 0, centre.z + 1.6)
          : new Vector3(pinned.x / 1_000 + 0.9, 0, pinned.z / 1_000 + 0.5);
      const refX = ref.x + (want.x - ref.x) * (1 - Math.exp(-dt * 3));
      const refZ = ref.z + (want.z - ref.z) * (1 - Math.exp(-dt * 3));
      cast.move(
        ref,
        pinned === undefined
          ? { pose: "stand" }
          : {
              mix: Math.max(0, Math.sin(time * 6)),
              next: "cover",
              pose: "kneel",
            },
        refX,
        refZ,
        null,
        dt,
        time,
      );
      ref.yaw = Math.atan2(centre.x - refX, centre.z - refZ);
      // The announcers: talking with their hands, up on their feet when it gets loud.
      // (None in a brawl: no desk on the platform or in the arcade.)
      (match.venue === 0 ? announcers : []).forEach((voice, index) => {
        const key = `announcer:${String(index)}`;
        keys.push(key);
        const actor = cast.actor(key, voice, 0);
        const [x, z] = seats[index] ?? [0, 0];
        actor.yaw = 0;
        const loud = hype > 0.75;
        cast.move(
          actor,
          loud
            ? { pose: "cheer", lift: -1 }
            : {
                lift: -1,
                mix: (Math.sin(time * 2.2 + index * 2) + 1) / 2,
                next: "point",
                pose: "stand",
              },
          x,
          z,
          null,
          dt,
          time,
        );
      });
      return {
        around,
        keys,
        takedown: takedown.frame(match, heads, faces, time),
      };
    },
    land(code, match, time) {
      takedown.land(code, time);
      const kind = Math.floor(code / 16);
      const who = code % 16;
      const self = match.wrestlers[who];
      if (self === undefined) return;
      const victim = match.wrestlers.findIndex(
        (other) => other.team !== self.team && other.mode === mode.down,
      );
      if (kind === event.used + item.green && victim >= 0)
        launched.set(victim, time);
      if (kind === event.used + item.coffin && victim >= 0)
        resting.set(victim, time + 5);
    },
  };
}
