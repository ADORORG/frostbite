import { Group, Mesh, type Object3D, Vector3 } from "three";

import { createBolts } from "../fx/bolts.ts";
import { createDial } from "../fx/dial.ts";
import { energy, type EnergyMaterial, ray, together } from "../fx/energy.ts";
import { createMotes } from "../fx/motes.ts";
import { type Sigil, strokesOf } from "./sigils.ts";

export type { Sigil } from "./sigils.ts";

// Thin shapes of light, drawn in the air as the family moves, the way the cover draws gold rings round Daddy's palm. Each hand-key draws
// its own shape at the hands, in its own two colours: the Cup a bowl of light, the Comb its teeth, the Knot a loop that never ends, the
// Knock rings spreading from the palm, the Split two circles parting, the Let-Go a spiral unwinding; behind it a dial of signs opens, and
// lightning goes from palm to palm. A breath held draws a shield of light round the body, and the breath let go a field of loops through
// it; centring draws a flower of circles on the ground; a dance spins a star of two pyramids round the dancer, stardust going up through
// it. They are drawn line by line, hot where they are being drawn, and fade when the move is done.

export interface Drawing {
  readonly sigil: Sigil;
  // How much of it is drawn (0 to 1).
  readonly drawn: number;
}

export interface Bearer {
  readonly at: Vector3;
  readonly hands: readonly Vector3[];
  readonly height: number;
  readonly yaw: number;
}

export interface Holograms {
  readonly group: Group;
  update(
    drawing: Drawing | null,
    bearer: Bearer | null,
    time: number,
    dt: number,
  ): void;
}

// How big each shape is drawn (metres to a unit of it), and its two colours.
const looks: Readonly<
  Record<
    Sigil,
    { readonly edge: string; readonly far: string; readonly size: number }
  >
> = {
  comb: { edge: "#ffbf4a", far: "#4fe0b0", size: 0.22 },
  cup: { edge: "#2fd3c4", far: "#ffd25a", size: 0.22 },
  field: { edge: "#ffbf4a", far: "#8d6bff", size: 1.7 },
  flower: { edge: "#ffd25a", far: "#38cfff", size: 0.32 },
  knock: { edge: "#ff8a3d", far: "#ffd25a", size: 0.2 },
  knot: { edge: "#a07bff", far: "#ff7fc0", size: 0.22 },
  letgo: { edge: "#7fd8ff", far: "#ffffff", size: 0.22 },
  shield: { edge: "#38cfff", far: "#ffbf4a", size: 1.7 },
  split: { edge: "#ff6fb0", far: "#38cfff", size: 0.22 },
  star: { edge: "#ffbf4a", far: "#ff6fb0", size: 1.7 },
};

// The shapes drawn round the whole body are big, so their lines are the finer.
const bodyShapes: readonly Sigil[] = ["field", "flower", "shield", "star"];

const handKeys: readonly Sigil[] = [
  "comb",
  "cup",
  "knock",
  "knot",
  "letgo",
  "split",
];

// A shape as fine lines of light in the order they are drawn, each knowing how far through the whole of it it lies.
function shapeOf(sigil: Sigil): { light: EnergyMaterial; line: Mesh } {
  const { edge, far, size } = looks[sigil];
  const strokes = strokesOf(sigil);
  const total = strokes.reduce((sum, stroke) => sum + stroke.length, 0);
  const thin = (bodyShapes.includes(sigil) ? 0.0032 : 0.0036) / size;
  let done = 0;
  const pieces = strokes.map((stroke) => {
    const from = done / total;
    done += stroke.length;
    return ray(stroke, thin, 5, from, done / total);
  });
  const light = energy({
    edge,
    far,
    pulses: bodyShapes.includes(sigil) ? 9 : 4,
    speed: 0.8,
  });
  const line = new Mesh(together(pieces), light);
  line.frustumCulled = false;
  line.name = sigil;
  line.visible = false;
  return { light, line };
}

const origin = new Vector3();

// Where a shape is drawn and how big: the hand-keys at the hands (the Knock at the right palm, the Cup under the hands, the Comb and the
// Let-Go rising from them), the body's shapes round the body, the flower on the ground under the feet.
function pose(
  line: Object3D,
  sigil: Sigil,
  bearer: Bearer,
  time: number,
): void {
  const [left, right] = bearer.hands;
  const between =
    left !== undefined && right !== undefined
      ? left.clone().lerp(right, 0.5)
      : bearer.at.clone().setY(bearer.at.y + bearer.height * 0.7);
  line.rotation.set(0, bearer.yaw, 0);
  if (handKeys.includes(sigil)) {
    const forward = new Vector3(Math.sin(bearer.yaw), 0, Math.cos(bearer.yaw));
    const at = sigil === "knock" && right !== undefined ? right : between;
    // Drawn a little above the hands, where they are seen over the moment's panel.
    line.position.copy(at).addScaledVector(forward, 0.1);
    line.position.y += sigil === "cup" ? 0.12 : sigil === "knock" ? 0.02 : 0.06;
    line.scale.setScalar(looks[sigil].size);
    if (sigil === "letgo") line.rotation.y += time * 1.5;
    return;
  }
  line.position.copy(bearer.at);
  const tall = bearer.height * 1.12;
  if (sigil === "flower") {
    line.position.y += 0.03;
    line.scale.setScalar(looks.flower.size * bearer.height * 0.7);
    line.rotation.y = time * 0.25;
  } else {
    line.scale.set(
      tall * (sigil === "shield" ? 1.25 : 1),
      tall,
      tall * (sigil === "shield" ? 1.25 : 1),
    );
    line.position.y -= bearer.height * 0.04;
    line.rotation.y = bearer.yaw + time * (sigil === "star" ? 1.2 : 0.35);
  }
}

export function buildHolograms(): Holograms {
  const group = new Group();
  const shapes = new Map<
    Sigil,
    { drawn: number; fade: number; light: EnergyMaterial; line: Mesh }
  >();
  // What goes with a hand-key: the dial behind it, the lightning from palm to palm; and with a shape round the body, the stardust.
  const dial = createDial(0.34, 12.9, ["#ffbf4a", "#7fd8ff"]);
  const bolts = createBolts(3, { edge: "#8fd4ff", wide: 0.014 });
  const dust = createMotes({
    colours: ["#ffe2a0", "#a8ecff", "#ffb8dc"],
    count: 170,
    flow: "rise",
    high: 1.25,
    seed: 233,
    size: 0.045,
    wide: 0.5,
  });
  const round = new Group();
  round.add(dial.mesh);
  group.add(round, bolts.mesh, dust.points);
  let atHands = 0;
  let atBody = 0;
  return {
    group,
    update(drawing, bearer, time, dt) {
      if (drawing !== null && !shapes.has(drawing.sigil)) {
        const { light, line } = shapeOf(drawing.sigil);
        group.add(line);
        shapes.set(drawing.sigil, { drawn: 0, fade: 0, light, line });
      }
      const ease = 1 - Math.exp(-10 * dt);
      const sigil = bearer === null ? undefined : drawing?.sigil;
      const keyed = sigil !== undefined && handKeys.includes(sigil);
      atHands += ((keyed ? 1 : 0) - atHands) * ease;
      atBody += ((sigil !== undefined && !keyed ? 1 : 0) - atBody) * ease;
      for (const [name, shape] of shapes) {
        const { light, line } = shape;
        if (name === sigil && drawing !== null) {
          shape.drawn +=
            (Math.min(1, Math.max(0, drawing.drawn)) - shape.drawn) * ease;
          shape.fade += (1 - shape.fade) * ease;
        } else shape.fade *= Math.exp(-2.5 * dt);
        if (name !== sigil && shape.fade < 0.02) shape.drawn = 0;
        line.visible = shape.fade > 0.01 && shape.drawn > 0.002;
        if (!line.visible) continue;
        if (bearer !== null) pose(line, name, bearer, time);
        light.uniforms.drawn.value = shape.drawn > 0.985 ? 1 : shape.drawn;
        light.uniforms.strength.value =
          shape.fade * (bodyShapes.includes(name) ? 0.75 : 1.15);
      }
      const [left, right] = bearer?.hands ?? [];
      dial.show(atHands * 1.1, atHands * 0.55);
      if (bearer !== null) {
        dust.points.position.copy(bearer.at);
        dust.points.scale.setScalar(bearer.height);
        if (left !== undefined && right !== undefined) {
          const ahead = new Vector3(
            Math.sin(bearer.yaw),
            0,
            Math.cos(bearer.yaw),
          );
          round.position
            .copy(left)
            .lerp(right, 0.5)
            .addScaledVector(ahead, 0.05);
          round.position.y += 0.08;
          round.rotation.y = bearer.yaw;
          dial.mesh.rotation.set(0, 0, time * 0.25);
          for (let k = 0; k < 3; k += 1)
            bolts.set(
              k,
              left,
              right,
              atHands * Math.max(0, Math.sin(time * 4.3 + k * 2.1)) ** 2,
            );
        }
      }
      if (atHands < 0.01)
        for (let k = 0; k < 3; k += 1) bolts.set(k, origin, origin, 0);
      dust.show(atBody);
    },
  };
}
