import {
  CapsuleGeometry,
  ConeGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  OctahedronGeometry,
  RingGeometry,
  SphereGeometry,
  BoxGeometry,
  type Material,
  type Object3D,
} from "three";

import { item, itemCount, type MatchState } from "../rules/match/types.ts";
import { clay, glow, metal } from "./clay.ts";

// The power-ups as things: a green candle and a red one (wick and all), a puddle of blue FUD tears, a gold-trimmed coffin, a cut
// diamond and a rolled rug. On the floor each floats, turns and glows over a ring of light, fading as it runs out; in a hand it rides
// with the wrestler.

const colours = [
  "#39e07a",
  "#ff4b5c",
  "#5ab4ff",
  "#6a3a1a",
  "#bfefff",
  "#c0392b",
] as const;

export function itemModel(kind: number): Group {
  const group = new Group();
  const add = (mesh: Mesh): void => {
    mesh.castShadow = true;
    group.add(mesh);
  };
  const paint: Material =
    kind === item.diamond
      ? glow("#bfefff", 1.4)
      : clay(colours[kind] ?? "#ffffff", { prints: 0.04 });
  if (kind === item.green || kind === item.red) {
    const body = new Mesh(new BoxGeometry(0.16, 0.42, 0.16), paint);
    body.position.y = 0.21;
    add(body);
    const wick = new Mesh(
      new CylinderGeometry(0.012, 0.012, 0.6, 6),
      clay("#1a1a1a"),
    );
    wick.position.y = 0.3;
    add(wick);
  } else if (kind === item.tears) {
    for (let drop = 0; drop < 3; drop += 1) {
      const tear = new Mesh(new SphereGeometry(0.08, 10, 8), paint);
      tear.scale.y = 1.4;
      tear.position.set((drop - 1) * 0.14, 0.1 + (drop % 2) * 0.08, 0);
      add(tear);
      const tip = new Mesh(new ConeGeometry(0.06, 0.1, 10), paint);
      tip.position.set((drop - 1) * 0.14, 0.24 + (drop % 2) * 0.08, 0);
      add(tip);
    }
  } else if (kind === item.coffin) {
    const box = new Mesh(new BoxGeometry(0.28, 0.14, 0.72), paint);
    box.position.y = 0.07;
    add(box);
    const trim = new Mesh(new BoxGeometry(0.3, 0.02, 0.74), metal("#f2c74a"));
    trim.position.y = 0.15;
    add(trim);
  } else if (kind === item.diamond) {
    const gem = new Mesh(new OctahedronGeometry(0.18, 0), paint);
    gem.scale.y = 1.3;
    gem.position.y = 0.22;
    add(gem);
  } else {
    const roll = new Mesh(new CapsuleGeometry(0.08, 0.5, 4, 10), paint);
    roll.rotation.z = Math.PI / 2;
    roll.position.y = 0.08;
    add(roll);
  }
  return group;
}

export interface Pickups {
  readonly group: Group;
  update(match: MatchState | null, time: number): void;
  // A model of a power-up to put in a hand.
  held(kind: number): Object3D;
}

export function createPickups(): Pickups {
  const group = new Group();
  const pool: Group[][] = Array.from({ length: itemCount }, () => []);
  const halo = new RingGeometry(0.22, 0.34, 24);
  halo.rotateX(-Math.PI / 2);
  const take = (kind: number, at: number): Group => {
    const list = pool[kind] ?? [];
    const found = list[at];
    if (found !== undefined) return found;
    const made = itemModel(kind);
    const ring = new Mesh(halo, glow(colours[kind] ?? "#ffffff", 1.6));
    ring.position.y = -0.3;
    made.add(ring);
    group.add(made);
    list.push(made);
    return made;
  };
  return {
    group,
    held: (kind) => itemModel(kind),
    update(match, time) {
      const used = new Array<number>(itemCount).fill(0);
      for (const each of match?.items ?? []) {
        const at = used[each.kind] ?? 0;
        used[each.kind] = at + 1;
        const model = take(each.kind, at);
        const left = (each.until - (match?.tick ?? 0)) / 30;
        model.visible = left > 3 || Math.floor(time * 8) % 2 === 0;
        model.position.set(
          each.x / 1_000,
          0.35 + Math.sin(time * 2.4 + at) * 0.08,
          each.z / 1_000,
        );
        model.rotation.y = time * 1.6 + at;
      }
      pool.forEach((list, kind) =>
        list.forEach((model, at) => {
          if (at >= (used[kind] ?? 0)) model.visible = false;
        }),
      );
    },
  };
}
