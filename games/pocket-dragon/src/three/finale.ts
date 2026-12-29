import {
  AdditiveBlending,
  Color,
  InstancedMesh,
  Matrix4,
  MeshBasicMaterial,
  Quaternion,
  Vector3,
  type BufferGeometry,
  type Group,
  type Mesh,
  type MeshStandardMaterial,
} from "three";

import { defu } from "../rules/woods/base-map.ts";
import type { WoodsState } from "../rules/woods/types.ts";
import {
  eggAt,
  finaleShare,
  giantSpot,
  hatchlingAt,
  hatchlingCount,
  mergeGlow,
  shellAt,
} from "../screen/finale.ts";
import { colour } from "../screen/palette.ts";
import { makeDragon, type Dragon, type DragonLook } from "./dragon.ts";
import type { Party } from "./effects.ts";
import { makeEggs, placeEgg, type Eggs } from "./eggs.ts";
import {
  makeHatchlings,
  placeHatchlings,
  type Hatchlings,
} from "./hatchlings.ts";
import { ownPaint, part, shapes } from "./parts.ts";
import type { Defu } from "./people.ts";
import type { Rocket } from "./rocket.ts";
import {
  fireCount,
  flameCount,
  platformTop,
  showBurning,
  showGetaway,
  showGiantAndFire,
  tigerSize,
} from "./finale-end.ts";

// The finale in three dimensions (`screen/finale.ts` says where everything is): the eggs tumbling out of the rocket and their shells
// popping open, the hatchlings, the glow they merge into, the giant dragon and its fire, the rocket charred, aflame and toppling, and
// DeFu's tiger dragon carrying her off. Once the finale has played it stays as it ended.
export const giantLook: DragonLook = {
  belly: colour.cream,
  body: "#7a5cff",
  eyes: colour.eye,
  horns: colour.gold,
  pixels: [
    colour.mint,
    colour.pink,
    colour.cyan,
    colour.gold,
    "#ff9f43",
    "#48b8fb",
  ],
  shade: "#4b34b8",
  spikes: colour.gold,
  wings: colour.pink,
};
export const tigerLook: DragonLook = {
  belly: "#fff3e0",
  body: "#ff8c1a",
  eyes: "#3a2205",
  horns: colour.cream,
  pixels: ["#ff8c1a", "#2a160a"],
  shade: "#c45c00",
  spikes: "#2a160a",
  wings: "#ffb347",
};

export interface Finale {
  readonly eggs: Eggs;
  readonly fire: InstancedMesh;
  readonly flames: InstancedMesh;
  readonly giant: Dragon;
  readonly glow: Mesh;
  readonly glowPaint: MeshBasicMaterial;
  readonly hatchlings: Hatchlings;
  readonly roots: readonly (Group | InstancedMesh | Mesh)[];
  readonly shells: InstancedMesh;
  readonly soot: MeshStandardMaterial;
  readonly tiger: Dragon;
}

const shining = (fill: string): MeshBasicMaterial =>
  new MeshBasicMaterial({ color: new Color(fill), toneMapped: false });

function blobs(shape: BufferGeometry, count: number): InstancedMesh {
  const made = new InstancedMesh(shape, shining(colour.white), count);
  const fills = [colour.fire, colour.fireHot, colour.berry];
  for (let at = 0; at < count; at += 1)
    made.setColorAt(at, new Color(fills[at % fills.length] ?? colour.fire));
  made.frustumCulled = false;
  made.count = 0;
  return made;
}

// The tiger dragon is the woods' dragon in orange, with dark stripes round its body and on its brow.
function striped(): Dragon {
  const tiger = makeDragon(tigerLook);
  const stripe = ownPaint("#2a160a");
  for (const z of [-0.18, -0.06, 0.06]) {
    const round = Math.sqrt(1 - (z / 0.32) ** 2);
    tiger.body.add(
      part(shapes.ring, stripe, {
        at: [0, 0.33, z],
        size: [0.27 * round, 0.25 * round, 0.12],
      }),
    );
  }
  for (const side of [-1, 1])
    tiger.head.add(
      part(shapes.block, stripe, {
        at: [side * 0.06, 0.16, 0.08],
        size: [0.03, 0.012, 0.09],
        turn: [0, 0, side * 0.5],
      }),
    );
  return tiger;
}

export function makeFinale(rocket: Rocket): Finale {
  const eggs = makeEggs(hatchlingCount);
  const shells = new InstancedMesh(
    shapes.smoothBall,
    ownPaint(colour.belly),
    hatchlingCount * 2,
  );
  shells.frustumCulled = false;
  const hatchlings = makeHatchlings(hatchlingCount);
  const glowPaint = new MeshBasicMaterial({
    blending: AdditiveBlending,
    color: new Color("#ffb0e8"),
    depthWrite: false,
    toneMapped: false,
    transparent: true,
  });
  const glow = part(shapes.smoothBall, glowPaint, {
    at: [giantSpot.x, 1.1, giantSpot.y],
    size: 1,
  });
  glow.castShadow = false;
  const giant = makeDragon(giantLook);
  giant.root.position.set(giantSpot.x, 0, giantSpot.y);
  const tiger = striped();
  tiger.root.scale.setScalar(tigerSize);
  const soot = ownPaint("#1a1414", { opacity: 0 });
  const char = part(shapes.cylinder, soot, {
    at: [0, 1.3, 0],
    size: [0.47, 2.6, 0.47],
  });
  // Clear until the fire, and a clear mesh would still cast a solid shadow, filling in what shows through the rocket's glass.
  char.castShadow = false;
  rocket.body.add(char);
  const fire = blobs(shapes.rock, fireCount);
  const flames = blobs(shapes.cone, flameCount);
  return {
    eggs,
    fire,
    flames,
    giant,
    glow,
    glowPaint,
    hatchlings,
    roots: [
      eggs.bodies,
      eggs.spots,
      shells,
      ...hatchlings.parts,
      glow,
      giant.root,
      tiger.root,
      fire,
      flames,
    ],
    shells,
    soot,
    tiger,
  };
}

const place = new Vector3();
const matrix = new Matrix4();
const turning = new Quaternion();
const sized = new Vector3();
const none = new Matrix4().makeScale(0, 0, 0);

function showEggsAndShells(finale: Finale, share: number): void {
  for (let at = 0; at < hatchlingCount; at += 1) {
    const egg = eggAt(at, share);
    placeEgg(
      finale.eggs,
      at,
      place.set(egg?.x ?? 0, (egg?.lift ?? 0) + 0.15, egg?.y ?? 0),
      [egg?.tilt ?? 0, at, (egg?.crack ?? 0) * 0.2],
      egg === null ? 0 : 1.1,
    );
    const shell = shellAt(at, share);
    for (const side of [0, 1]) {
      if (shell === null) {
        finale.shells.setMatrixAt(at * 2 + side, none);
        continue;
      }
      const way = side === 0 ? 1 : -1;
      turning.setFromAxisAngle(place.set(0, 0, 1), way * shell.open * 1.4);
      matrix.compose(
        place.set(
          shell.x + way * shell.open * 0.35,
          shell.lift + 0.12 + Math.sin(shell.open * Math.PI) * 0.3,
          shell.y,
        ),
        turning,
        sized.set(0.12, 0.08, 0.12).multiplyScalar(1 - shell.open * 0.5),
      );
      finale.shells.setMatrixAt(at * 2 + side, matrix);
    }
  }
  finale.shells.instanceMatrix.needsUpdate = true;
}

// Shows the finale as the state says: while it plays, and as it ended once it has; otherwise none of it, and the rocket and DeFu as
// they were.
export function showFinale(
  finale: Finale,
  state: WoodsState,
  things: {
    readonly defu: Defu;
    readonly party: Party;
    readonly rocket: Rocket;
  },
  time: number,
): void {
  const share = finaleShare(state);
  for (const root of finale.roots) root.visible = share !== null;
  if (share === null) {
    things.rocket.glass.visible = true;
    finale.soot.opacity = 0;
    things.defu.root.visible = true;
    things.defu.root.position.set(defu.x + 0.5, platformTop, defu.y + 0.5);
    return;
  }
  showEggsAndShells(finale, share);
  placeHatchlings(
    finale.hatchlings,
    Array.from({ length: hatchlingCount }, (_, at) => hatchlingAt(at, share)),
  );
  const glowing = mergeGlow(share);
  finale.glow.visible = glowing > 0;
  finale.glow.scale.setScalar(0.3 + glowing * 1.1);
  finale.glowPaint.opacity = 0.55 * glowing;
  showGiantAndFire(finale, share, time);
  showBurning(finale, things.rocket, things.party, share, time);
  showGetaway(finale, things.defu, share, time);
}
