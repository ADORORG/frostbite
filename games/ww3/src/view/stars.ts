import { Group, Vector3 } from "three";

import type { Folk, Seen } from "../world/folk-types.ts";
import { floorAt } from "../world/land.ts";
import { clock } from "./people/matter.ts";
import {
  being,
  clapping,
  type Doing,
  moving,
  seated,
  speaking,
} from "./people/doing.ts";
import { bodies, bodyNames, looks } from "./people/everyone.ts";
import { eating, type Meal, mealLasts } from "./people/eating.ts";
import { isMove } from "./people/moves.ts";
import { createPerson, type Person } from "./people/person.ts";
import type { Quality } from "./quality.ts";

// Nova, Cedric, Augusta and Dex, whole: when the player comes near one, the figure in the crowd gives way to somebody with a face that
// feels, eyes that look, hands that talk and hold a cup. They are made one at a time and early, as the opening comes up, so nobody waits.

export interface Stars {
  readonly group: Group;
  // Makes the next of them; false once they are all there.
  ready(): boolean;
  // How much of one is drawn whole (0 to 1): the crowd draws the rest.
  shown(id: number): number;
  update(
    dt: number,
    time: number,
    folk: readonly Folk[],
    player: Seen,
    eye: Vector3,
  ): void;
}

interface Star {
  readonly fade: { value: number };
  readonly person: Person;
  yaw: number;
}

const comes = 13;

// What each has now and then at the place that is theirs, and how long they leave between (seconds): Nova an apple at her stand, Cedric a
// sugared ring outside the arcade, Augusta one coffee after another.
const snacks: readonly (readonly [Omit<Meal, "from">, number])[] = [
  [{ drink: null, what: "apple" }, 34],
  [{ drink: null, what: "toast" }, 27],
  [{ drink: "coffee", what: "drink" }, 7],
];

// What the body in the crowd is doing, done by somebody whole.
function doingOf(one: Folk, person: Person, time: number, player: Seen): Doing {
  const near =
    player.here && Math.hypot(player.x - one.x, player.z - one.z) < 4.5;
  if (one.high > 0.2) return seated(person, one.high);
  if (one.speaking || (near && one.eyes === -2 && one.speed < 0.2))
    return speaking(time);
  const { name } = one.doing;
  const snack = snacks[one.id];
  if (snack !== undefined && one.errand.kind === "stay" && one.speed < 0.2) {
    const [meal, rests] = snack;
    const having = eating(
      { ...meal, from: person.hand("R") },
      (time % (mealLasts(meal.what) + rests)) - 0.01,
    );
    if (having !== null) return having;
  }
  if (name === "talkA" || name === "talkB") return speaking(time);
  if (name === "cheer" && near) return clapping(time);
  if (/^(walk|run|stand)/.test(name) || !isMove(name))
    return being(near ? "smile" : "calm");
  return moving(name);
}

export function createStars(quality: Quality): Stars {
  const group = new Group();
  group.name = "stars";
  const most = quality.amount >= 0.8 ? 4 : quality.amount >= 0.5 ? 2 : 0;
  const stars: (Star | null)[] = bodyNames.map(() => null);
  const looksAt = new Vector3();
  let made = 0;
  let waited = 0;
  const ready = (): boolean => {
    if (most === 0 || made >= bodyNames.length) return false;
    make(made);
    made += 1;
    return true;
  };
  const make = (id: number): void => {
    const name = bodyNames[id];
    if (name === undefined) return;
    const fade = { value: 0 };
    const person = createPerson(bodies[name], looks[name], {
      detail: quality.amount >= 0.8 ? 1 : 0,
      hairAmount: quality.amount * 0.45,
      tone: { fade },
    });
    person.root.visible = false;
    group.add(person.root);
    stars[id] = { fade, person, yaw: 0 };
  };
  return {
    group,
    ready,
    shown: (id) => stars[id]?.fade.value ?? 0,
    update(dt, time, folk, player, eye) {
      clock.value = time;
      // (Whoever skipped the opening finds them turning up one at a time.)
      waited += dt;
      if (waited > 0.8 && ready()) waited = 0;
      const order = stars
        .map((_, id) => {
          const one = folk[id];
          return {
            far:
              one === undefined
                ? Infinity
                : Math.hypot(one.x - eye.x, one.z - eye.z),
            id,
          };
        })
        .sort((a, b) => a.far - b.far)
        .slice(0, most)
        .filter(({ far }) => far < comes)
        .map(({ id }) => id);
      stars.forEach((star, id) => {
        const one = folk[id];
        if (star === null || one === undefined) return;
        const wanted = order.includes(id) ? 1 : 0;
        star.fade.value = Math.max(
          0,
          Math.min(1, star.fade.value + (wanted > 0 ? dt : -dt) * 2.6),
        );
        const { person } = star;
        person.root.visible = star.fade.value > 0.01;
        if (!person.root.visible) {
          star.yaw = one.yaw;
          return;
        }
        const turned = dt > 0 ? (one.yaw - star.yaw) / dt : 0;
        star.yaw = one.yaw;
        const floor = floorAt(one.x, one.z);
        const other = one.eyes >= 0 ? folk[one.eyes] : undefined;
        const nearPlayer =
          player.here && Math.hypot(player.x - one.x, player.z - one.z) < 7;
        const lookAt =
          other !== undefined
            ? looksAt.set(other.x, floorAt(other.x, other.z) + 1.6, other.z)
            : nearPlayer
              ? looksAt.set(player.x, floor + player.tall * 0.9, player.z)
              : null;
        person.root.position.y = 0;
        person.place(one.x, one.z, one.yaw);
        const doing = doingOf(one, person, time, player);
        person.talk(one.speaking || (nearPlayer && one.eyes === -2) ? 0.8 : 0);
        person.act(doing, {
          dt,
          ground: floorAt,
          lookAt,
          speed: one.speed,
          time,
          turn: Math.max(-4, Math.min(4, turned)),
        });
      });
    },
  };
}
