import {
  QuadraticBezierCurve3,
  TubeGeometry,
  Vector3,
  type Group,
  type Mesh,
  type MeshStandardMaterial,
} from "three";

import type { Base, WoodsState } from "../rules/woods/types.ts";
import { colour } from "../screen/palette.ts";
import {
  launchShare,
  loading,
  packedShare,
  rocketFill,
} from "../screen/rocket.ts";
import { middleOf } from "../screen/woods-base-tiles.ts";
import { makeEggs, placeEgg, showEggs, type Eggs } from "./eggs.ts";
import { flightOf, rocketFoot } from "./launch.ts";
import { group, ownPaint, paint, part, shapes } from "./parts.ts";

// DeFu's egg rocket in three dimensions: a white hull with a glass belly that fills with eggs from the bottom as her countdown runs
// (they roll in down a glass tube from the egg factory's dome while it loads), a red nose, bands and fins, an engine with its flame, and
// the shield that covers it while the factory runs. Nearly full it shudders and its glass bulges; leaving, it flies the way `launch.ts`
// says.
export interface Rocket {
  readonly body: Group;
  readonly cargo: Eggs;
  readonly chute: Group;
  readonly chuteEggs: Eggs;
  readonly flame: Group;
  readonly glass: Mesh;
  readonly root: Group;
  readonly shield: Mesh;
  readonly shieldPaint: MeshStandardMaterial;
}

// Six eggs round each of five layers, bottom first, each tipped a little its own way.
export const cargoCount = 30;
const layer = 6;
const place = new Vector3();

// The tube from the top of the factory's dome, up over the hall and down into the rocket's side at the top of its glass.
const factory = middleOf("F");
export const chuteCurve = new QuadraticBezierCurve3(
  new Vector3(factory.x + 0.45, 1.62, factory.y),
  new Vector3(
    (factory.x + rocketFoot[0]) / 2,
    4.4,
    (factory.y + rocketFoot[2]) / 2,
  ),
  new Vector3(rocketFoot[0] - 0.46, 1.9, rocketFoot[2]),
);
export const chuteCount = 5;

function makeChute(): Group {
  const tube = part(
    new TubeGeometry(chuteCurve, 40, 0.1, 10, false),
    paint(colour.ice, {
      glow: colour.cyan,
      glowing: 0.3,
      opacity: 0.35,
      smooth: true,
    }),
  );
  tube.castShadow = false;
  const joint = paint(colour.gold, { metal: 0.7 });
  return group([
    tube,
    ...[0, 1].map((end) =>
      part(shapes.ball, joint, {
        at: chuteCurve.getPoint(end).toArray(),
        size: 0.15,
      }),
    ),
  ]);
}

export function makeRocket(): Rocket {
  const hull = paint(colour.white, { metal: 0.2, rough: 0.35 });
  const red = paint("#c83a5a", { rough: 0.4 });
  const fins = [0, 1, 2, 3].map((at) => {
    const angle = (at / 4) * Math.PI * 2 + Math.PI / 4;
    return part(shapes.block, red, {
      at: [Math.cos(angle) * 0.45, 0.42, Math.sin(angle) * 0.45],
      size: [0.06, 0.6, 0.38],
      turn: [0, -angle, 0],
    });
  });
  const glass = part(
    shapes.cylinder,
    paint("#e4f8ff", {
      glow: colour.ice,
      glowing: 0.08,
      opacity: 0.16,
      smooth: true,
    }),
    { at: [0, 1.4, 0], size: [0.43, 1.2, 0.43] },
  );
  glass.castShadow = false;
  const ribs = [0, 1, 2, 3].map((at) => {
    const angle = (at / 4) * Math.PI * 2 + Math.PI / 4;
    return part(shapes.block, hull, {
      at: [Math.cos(angle) * 0.43, 1.4, Math.sin(angle) * 0.43],
      size: [0.05, 1.2, 0.05],
      turn: [0, -angle, 0],
    });
  });
  const cargo = makeEggs(cargoCount);
  for (let at = 0; at < cargoCount; at += 1) {
    const angle =
      (at % layer) * ((Math.PI * 2) / layer) + Math.floor(at / layer) * 0.5;
    placeEgg(
      cargo,
      at,
      place.set(
        Math.cos(angle) * 0.27,
        0.95 + Math.floor(at / layer) * 0.24,
        Math.sin(angle) * 0.27,
      ),
      [(((at * 37) % 7) - 3) * 0.12, at * 1.1, (((at * 53) % 5) - 2) * 0.15],
      0.95,
    );
  }
  const flame = group(
    [
      part(shapes.cone, paint(colour.fire, { glow: colour.fire, glowing: 2 }), {
        at: [0, -0.35, 0],
        size: [0.28, 0.7, 0.28],
        turn: [Math.PI, 0, 0],
      }),
      part(
        shapes.cone,
        paint(colour.fireHot, { glow: colour.fireHot, glowing: 2.5 }),
        { at: [0, -0.2, 0], size: [0.16, 0.4, 0.16], turn: [Math.PI, 0, 0] },
      ),
    ],
    [0, 0.1, 0],
  );
  flame.visible = false;
  const shieldPaint = ownPaint(colour.cyan, {
    glow: colour.pink,
    glowing: 0.8,
    opacity: 0.22,
    smooth: true,
  });
  const shield = part(shapes.smoothBall, shieldPaint, {
    at: [0, 1.15, 0],
    size: [1.25, 1.75, 1.25],
  });
  shield.castShadow = false;
  const body = group([
    part(shapes.cylinder, hull, { at: [0, 0.55, 0], size: [0.42, 0.55, 0.42] }),
    part(shapes.cylinder, hull, { at: [0, 2.1, 0], size: [0.42, 0.24, 0.42] }),
    part(shapes.cone, red, { at: [0, 2.55, 0], size: [0.42, 0.7, 0.42] }),
    part(shapes.cylinder, paint(colour.stoneDark, { metal: 0.6 }), {
      at: [0, 0.2, 0],
      size: [0.3, 0.3, 0.3],
    }),
    ...[0.82, 2.0].map((y) =>
      part(shapes.cylinder, red, { at: [0, y, 0], size: [0.44, 0.08, 0.44] }),
    ),
    ...fins,
    ...ribs,
    glass,
    cargo.bodies,
    cargo.spots,
    flame,
  ]);
  const chuteEggs = makeEggs(chuteCount);
  const chute = group([makeChute(), chuteEggs.bodies, chuteEggs.spots]);
  return {
    body,
    cargo,
    chute,
    chuteEggs,
    flame,
    glass,
    root: group([body, shield], rocketFoot),
    shield,
    shieldPaint,
  };
}

const up = new Vector3(0, 1, 0);
const heading = new Vector3();

// The rocket as a state says: its eggs, its shudder, its shield, the eggs rolling down the tube while it loads, and its flight.
export function setRocket(
  rocket: Rocket,
  state: WoodsState,
  base: Base,
  working: boolean,
  time: number,
): void {
  const fill = rocketFill(state, base);
  showEggs(rocket.cargo, Math.round(fill * cargoCount));
  const share = launchShare(state);
  const bursting = Math.min(1, Math.max(0, (fill - 0.85) / 0.15));
  const shaking = share !== null && share < packedShare ? 1 : bursting;
  rocket.body.rotation.set(
    Math.cos(time * 19) * 0.035 * shaking,
    0,
    Math.sin(time * 23) * 0.045 * shaking,
  );
  const bulge = 0.43 * (1 + 0.1 * bursting * (0.6 + 0.4 * Math.sin(time * 9)));
  rocket.glass.scale.set(bulge, 1.2, bulge);
  rocket.shield.visible = working && base.lairStart >= 0 && share === null;
  rocket.shieldPaint.opacity = 0.16 + Math.abs(Math.sin(time * 3)) * 0.12;
  const flight = share === null ? null : flightOf(share);
  rocket.root.visible = flight === null || flight.way < 1;
  rocket.root.position.set(...(flight?.at ?? rocketFoot));
  if (flight === null) rocket.root.quaternion.identity();
  else
    rocket.root.quaternion.setFromUnitVectors(
      up,
      heading.set(...flight.heading).normalize(),
    );
  rocket.flame.visible = share !== null && share > packedShare * 0.6;
  rocket.flame.scale.set(
    1,
    (flight !== null && flight.way > 0 ? 1.8 : 0.6) *
      (1 + Math.sin(time * 30) * 0.15),
    1,
  );
  const rolling = loading(state, base);
  rocket.chuteEggs.bodies.visible = rolling;
  rocket.chuteEggs.spots.visible = rolling;
  if (!rolling) return;
  for (let at = 0; at < chuteCount; at += 1) {
    chuteCurve.getPoint((time * 0.4 + at / chuteCount) % 1, place);
    placeEgg(rocket.chuteEggs, at, place, [time * 6 + at, at, 0], 0.9);
  }
}
