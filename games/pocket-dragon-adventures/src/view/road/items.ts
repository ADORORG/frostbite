import { Color, type Group, Matrix4, Quaternion, Vector3 } from "three";

import { hailWarning } from "../../rules/on-road.ts";
import { acrossAt, type Item } from "../../rules/road.ts";
import type { PlayState } from "../../rules/types.ts";
import type { Glows } from "../fx/glow.ts";
import { type Particles, type Spray, sprays } from "../fx/particles.ts";
import { hill, middleAt, slopeAt, worldZ } from "./pose.ts";
import { buildThings, many } from "./things.ts";

// Everything lying on the road, near enough to matter, where it is just now: what is worth having hangs turning in the air, peelers hop from
// side to side with their arms up, snares gnash as the kart comes, and what Defu's ship drops falls out of it as it passes over. And the
// hailstones, each with its shadow closing in on where it will land.
export interface Items {
  readonly group: Group;
  update(
    state: PlayState,
    alpha: number,
    s: number,
    ship: number,
    time: number,
    glows: Glows,
    from: number,
    fire: Particles,
  ): number;
}

const back = 14;
const ahead = 170;
const matrix = new Matrix4();
const turn = new Quaternion();
const lie = new Quaternion();
const up = new Vector3(0, 1, 0);
const flatWay = new Vector3(1, 0, 0);
const spot = new Vector3();
const size = new Vector3();
const push = new Vector3();
const colours: Readonly<Partial<Record<Item, Color>>> = {
  acid: new Color("#8dff3a"),
  boost: new Color("#3affd0"),
  box: new Color("#ff6ad8"),
  coin: new Color("#ffcf4a"),
  diesel: new Color("#ff8a2a"),
  heart: new Color("#ff4a7a"),
  shield: new Color("#5ad8ff"),
  snare: new Color("#ff2a80"),
};
const dropped: readonly Item[] = [
  "banana",
  "peeler",
  "snare",
  "acid",
  "rock",
  "box",
];
const bursts: Readonly<Partial<Record<Item, Spray>>> = {
  banana: sprays.spark,
  peeler: sprays.spark,
  rock: sprays.dust,
  snare: sprays.cinder,
};

export function createItems(): Items {
  const { copies, group, meshes, stones } = buildThings();
  let seen: readonly number[] = [];
  const burst = (spray: Spray): Vector3[] =>
    Array.from({ length: 16 }, (_, j) =>
      push
        .set(
          Math.cos(j * 2.4) * 2.6,
          2 + (j % 4) * 0.7,
          Math.sin(j * 2.4) * 2.6,
        )
        .clone()
        .multiplyScalar(spray === sprays.dust ? 0.6 : 1),
    );
  // Sets \`spot\`, \`turn\` and \`size\` for one of them; \`fall\` is how much of its drop is left.
  const pose = (
    kind: Item,
    k: number,
    at: number,
    fall: number,
    time: number,
    tick: number,
  ): void => {
    const high = 7.5 * fall * fall;
    turn.setFromAxisAngle(up, Math.atan(-slopeAt(at)));
    size.setScalar(1);
    switch (kind) {
      case "coin":
        spot.y += 0.62 + 0.07 * Math.sin(time * 3 + k);
        turn.setFromAxisAngle(up, time * 3.2 + k);
        break;
      case "shield":
        spot.y += 0.75;
        turn.setFromAxisAngle(up, time * 1.8);
        break;
      case "box":
        spot.y += 0.72 + high + 0.1 * Math.sin(time * 2.6 + k);
        turn.setFromAxisAngle(up, time * 1.4 + k);
        break;
      case "banana":
        spot.y += 0.45 + high + 0.12 * Math.abs(Math.sin(time * 5 + k));
        turn.multiply(
          lie.setFromAxisAngle(
            flatWay,
            0.2 * Math.sin(time * 5 + k) + fall * 9,
          ),
        );
        break;
      case "peeler":
        spot.y +=
          0.86 + high + 0.42 * Math.abs(Math.sin((tick / 34) * Math.PI * 3));
        break;
      case "snare":
        spot.y += 0.06 + high;
        break;
      case "rock":
        spot.y += 0.32 + high;
        turn.setFromAxisAngle(up, k + fall * 5);
        break;
      case "acid":
        spot.y += 0.02 + high;
        size.setScalar(1 - 0.75 * fall);
        break;
      case "diesel":
      case "heart":
        spot.y +=
          (kind === "diesel" ? 0.35 : 0.7) + 0.1 * Math.sin(time * 2.4 + k);
        turn.setFromAxisAngle(up, time * 1.5);
        break;
      default:
        spot.y += 0.015;
    }
  };
  return {
    group,
    update(state, alpha, s, ship, time, glows, from, fire) {
      const { chase } = state;
      let glow = from;
      if (chase === null) return glow;
      const counts = new Map<Item, number>();
      const tick = state.tick + alpha;
      chase.course.items.forEach((item, k) => {
        const at = item.s / 1000;
        if (at < s - back || at > s + ahead) return;
        const gone = chase.gone[k] ?? 0;
        spot.set(
          middleAt(at) + acrossAt(item, tick) / 1000,
          hill(at) + 0.03,
          worldZ(at),
        );
        if (gone !== 0) {
          // It has just gone: burnt away, or picked up, or run into.
          if (seen[k] !== 0) return;
          const spray =
            gone < 0 ? sprays.breath : (bursts[item.kind] ?? sprays.pixel);
          for (const way of burst(spray)) fire.emit(spot, way, spray, 0.25);
          return;
        }
        // What the ship drops comes down out of it.
        const drops = dropped.includes(item.kind);
        if (drops && at > ship) return;
        const fall = drops ? Math.max(0, Math.min(1, (at - ship + 9) / 9)) : 0;
        pose(item.kind, k, at, fall, time, tick);
        const n = counts.get(item.kind) ?? 0;
        counts.set(item.kind, n + 1);
        const mesh = meshes[item.kind];
        const copy = copies[item.kind]?.[n];
        if (mesh !== undefined && n < many)
          mesh.setMatrixAt(n, matrix.compose(spot, turn, size));
        if (copy !== undefined) {
          copy.one.visible = true;
          copy.one.position.copy(spot);
          copy.one.quaternion.copy(turn);
          copy.stir?.(time + k, Math.max(0, Math.min(1, 1.4 - (at - s) / 24)));
        }
        const colour = colours[item.kind];
        if (colour === undefined || at > s + 95) return;
        const lies = item.kind === "boost" || item.kind === "acid";
        glows.set(
          glow,
          spot.setY(spot.y + (lies ? 0.1 : 0.2)),
          item.kind === "boost" ? 2.8 : item.kind === "snare" ? 1.5 : 1.9,
          colour,
          0.26 + 0.07 * Math.sin(time * 4 + k),
          0,
        );
        glow += 1;
      });
      for (const kind of kinds) {
        const count = counts.get(kind) ?? 0;
        const mesh = meshes[kind];
        if (mesh !== undefined) {
          mesh.count = Math.min(many, count);
          mesh.instanceMatrix.needsUpdate = true;
        }
        copies[kind]?.forEach((copy, k) => {
          copy.one.visible = k < count;
        });
      }
      seen = chase.gone;
      stones.forEach(({ mark, one }, k) => {
        const stone = chase.hail[k];
        one.visible = stone !== undefined;
        mark.visible = one.visible;
        if (stone === undefined) return;
        const left = Math.max(0, stone.lands - tick) / hailWarning;
        const at = stone.z / 1000;
        spot.set(middleAt(at) + stone.x / 1000, hill(at), worldZ(at));
        mark.position.copy(spot).setY(spot.y + 0.05);
        mark.scale.setScalar(1.15 - 0.75 * left);
        one.position.copy(spot).setY(spot.y + 0.3 + 15 * left);
      });
      return glow;
    },
  };
}
const kinds: readonly Item[] = [
  "diesel",
  "boost",
  "coin",
  "heart",
  "shield",
  "box",
  "banana",
  "peeler",
  "snare",
  "acid",
  "rock",
  "puddle",
  "ice",
];
