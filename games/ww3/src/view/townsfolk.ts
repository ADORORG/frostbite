import { Group, Matrix4, Quaternion, Vector3 } from "three";

import { createLife } from "../world/folk-life.ts";
import type { Folk, Seen } from "../world/folk-types.ts";
import { lineOf } from "../world/folk-words.ts";
import { floorAt } from "../world/land.ts";
import { regulars } from "../world/regulars.ts";
import { createBubbles } from "./bubbles.ts";
import {
  type Colours,
  createCompany,
  type Dancing,
} from "./people/crowd/company.ts";
import { coloursOf } from "./people/crowd/ensemble.ts";
import { kindsOf } from "./people/everyone.ts";
import type { Quality } from "./quality.ts";
import { bowlFree } from "./scenes/hover-park.ts";
import { createStars } from "./stars.ts";

// The townsfolk as they are seen: everybody's life goes on (`world/folk-life.ts`) and each is drawn where they are, doing what they do;
// all of them together as a crowd (`people/crowd`), and the four with a place of their own whole, face and hands and all, once the player
// is near them (`stars.ts`). Whoever is speaking close by has their words over their head.

export interface Townsfolk {
  readonly group: Group;
  readonly people: readonly Folk[];
  // Makes one more of the four drawn whole; false once they are all there.
  readonly ready: () => boolean;
  update(
    dt: number,
    time: number,
    player: Seen,
    night: number,
    eye: Vector3,
    way: Vector3,
  ): void;
}

// What the four with a place of their own have on; everybody else goes by their number.
const four: readonly Colours[] = [
  { bottom: "#2a2a3a", hair: "#2a1710", skin: "#7a4a2e", top: "#7a4ae0" },
  { bottom: "#33485c", hair: "#1c110b", skin: "#4a2c1c", top: "#2b2f38" },
  { bottom: "#5a3f5a", hair: "#a8a29c", skin: "#7a4a30", top: "#7a3f8a" },
  { bottom: "#3a4a6a", hair: "#4a2a18", skin: "#a0673f", top: "#2f8f5a" },
];

const fades = 0.32;
const far = 130;
// How far off they are drawn in full.
const closeUpFor = (amount: number): number =>
  amount >= 0.8 ? 20 : amount >= 0.5 ? 13 : 7;
const up = new Vector3(0, 1, 0);
const ahead = new Vector3(0, 0, 1);

export function createTownsfolk(quality: Quality): Townsfolk {
  const group = new Group();
  group.name = "townsfolk";
  const many = Math.round(30 + 66 * quality.amount);
  const closeUp = closeUpFor(quality.amount);
  const life = createLife(many);
  const shadows = quality.shadows > 0 && quality.amount >= 0.8;
  const near = createCompany(
    many + 12,
    kindsOf(quality.amount >= 0.8 ? 0.032 : 0.05),
    shadows,
  );
  const distant = createCompany(many + 12, kindsOf(0.1), shadows);
  const stars = createStars(quality);
  const bubbles = createBubbles(3);
  group.add(near.group, distant.group, stars.group, bubbles.group);
  const colours = life.folk.map(({ id }) => four[id] ?? coloursOf(id));
  const matrix = new Matrix4();
  const place = new Vector3();
  const turn = new Quaternion();
  const size = new Vector3();
  const toward = new Vector3();
  const leaning = new Quaternion();
  // How far into what they are doing somebody is: by how far they have walked, or by the time since they began.
  const into = (one: Folk, name: string, from: number, now: number): number => {
    const steps = near.stepsFor(one.id);
    const stride = steps.strideOf(name);
    return stride > 0
      ? (one.gone / stride) * steps.secondsOf(name)
      : now - from + one.id * 0.7;
  };
  return {
    group,
    people: life.folk,
    ready: stars.ready,
    update(dt, time, player, night, eye, way) {
      life.step(Math.min(dt, 0.1), player, night);
      const now = life.now();
      for (const one of life.folk) {
        const tall = one.id < 4 ? 1 : 0.92 + one.own(25) * 0.14;
        place.set(one.x, floorAt(one.x, one.z), one.z);
        const off = place.distanceTo(eye);
        // Nobody behind the camera is drawn, nor anybody too far to see.
        const onward = toward.subVectors(place, eye).dot(way);
        if (off > far || (onward < -1 && off > 5)) continue;
        matrix.compose(
          place,
          turn.setFromAxisAngle(up, one.yaw),
          size.setScalar(tall),
        );
        // (Too close to the camera they thin out, so nobody fills the picture.)
        const clear = Math.max(0, Math.min(1, (off - 0.9) / 0.7));
        const shown =
          Math.min(1, (far - off) / 12, (now - one.came) / 0.7) *
          clear *
          (1 - stars.shown(one.id));
        const since = now - one.changed;
        const doing: Dancing = {
          at: into(one, one.doing.name, one.doing.from, now),
          dance: one.doing.name,
        };
        (off < closeUp ? near : distant).put(
          one.id,
          colours[one.id] ?? coloursOf(one.id),
          matrix,
          shown,
          since >= fades
            ? doing
            : {
                at: into(one, one.before.name, one.before.from, now),
                dance: one.before.name,
                next: { ...doing, much: since / fades },
              },
        );
      }
      // And the ones who are always at it.
      for (const one of regulars(time, bowlFree(time))) {
        place.set(one.x, one.y, one.z);
        const off = place.distanceTo(eye);
        if (
          off > far ||
          (toward.subVectors(place, eye).dot(way) < -1 && off > 5)
        )
          continue;
        turn
          .setFromAxisAngle(up, one.yaw)
          .multiply(leaning.setFromAxisAngle(ahead, one.lean));
        matrix.compose(place, turn, size.setScalar(1));
        (off < closeUp ? near : distant).put(
          one.id,
          coloursOf(one.id),
          matrix,
          1,
          {
            at: time + one.id * 0.37,
            dance: one.dance,
          },
        );
      }
      near.settle();
      distant.settle();
      stars.update(dt, time, life.folk, player, eye);
      const speaking = life.folk
        .map((one) => ({
          far: Math.hypot(one.x - player.x, one.z - player.z),
          one,
        }))
        .filter(
          ({ far: off, one }) =>
            player.here && off < 7.5 && one.errand.kind !== "go",
        )
        .sort((a, b) => a.far - b.far)
        .flatMap(({ one }) => {
          const text = lineOf(one, now, player.fame);
          const y =
            floorAt(one.x, one.z) +
            (one.high > 0 ? 1.45 + one.high * 0.3 : 2.05);
          return text === null
            ? []
            : [{ id: one.id, text, x: one.x, y, z: one.z }];
        });
      bubbles.say(speaking, dt, eye);
    },
  };
}
