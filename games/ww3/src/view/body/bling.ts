import { Mesh, Object3D, PlaneGeometry, type Bone } from "three";

import type { Look } from "../../roster/looks.ts";
import { ball, box, ring, tube } from "../shapes.ts";
import { emblemMaterial } from "./emblem.ts";
import type { Girth } from "./extras.ts";
import type { HeadPlan } from "./heads.ts";
import { at } from "./joints.ts";
import { type Kit } from "./kit.ts";
import type { Dress } from "./palette.ts";
import type { Paint } from "./parts.ts";

// Bling: everyone gets blinged out as they level up. Five steps, each adding to the last:
//   1. gold bracelets on both wrists and a ring on the right hand;
//   2. a rope chain round the neck and gold studs in the ears;
//   3. a big medallion bearing their own emblem, and a gold watch;
//   4. a heavy link chain, rings on every finger, gold-trimmed boots, and shades if nothing else is on their face;
//   5. iced out: a diamond pendant, diamond studs and, with nothing else on their head, a crown.
// A wrestler who comes with a chain (the white-gold chain of the Permafrost Syndicate) wears their medallion from the start.
const gold = "#f2c74a";
const whiteGold = "#eef2f6";
const diamond = "#dff6ff";

const isPale = (hex: string): boolean => {
  const value = Number.parseInt(hex.slice(1), 16);
  return ((value >> 16) & 255) + ((value >> 8) & 255) + (value & 255) > 600;
};

// The emblem on the medallion's face, riding the chest.
function medallionFace(
  look: Look,
  bones: readonly Bone[],
  at3: readonly [number, number, number],
  size: number,
): Object3D | null {
  const material = emblemMaterial(look);
  const chest = bones[at("chest")];
  if (material === null || chest === undefined) return null;
  const face = new Mesh(faceShape, material);
  face.position.set(...at3);
  face.scale.setScalar(size);
  chest.add(face);
  return face;
}
const faceShape = new PlaneGeometry(1, 1);

// A chain of links round the neck and down on the chest, lying on whatever is worn there: `drop` metres low, of links so large.
export function necklace(
  kit: Kit,
  girth: Girth,
  drop: number,
  size: number,
  paint: Paint,
): void {
  const { position } = kit.frame;
  const chest = position[at("chest")];
  const neck = position[at("neck")];
  if (chest === undefined || neck === undefined) return;
  const [high, behind] = [neck.y - chest.y - 0.012, neck.z - chest.z];
  const put = kit.on("chest");
  const round = 0.4 + drop * 1.4;
  const links = Math.round(round / (size * 1.75));
  for (let link = 0; link < links; link += 1) {
    const a = (link / links) * Math.PI * 2;
    const ahead = Math.cos(a);
    const y = high - drop * Math.max(0, ahead) ** 1.6;
    const z =
      ahead > 0
        ? behind +
          (girth.front(y) + size - behind) * Math.min(1, ahead * 1.6) ** 0.8
        : behind + ahead * 0.066;
    put(ring(), paint, {
      at: [Math.sin(a) * 0.074, y, z],
      size: [size * 1.25, size * 0.9, size * 2.6],
      turn: [link % 2 === 0 ? 0 : Math.PI / 2, a, 0],
    });
  }
}

export function blingOf(
  kit: Kit,
  plan: HeadPlan,
  look: Look,
  dress: Dress,
  girth: Girth,
  step: number,
  bones: readonly Bone[],
  // Puts something of the hatter's on their head.
  wear: (gear: "crown" | "shades") => void,
): Object3D[] {
  const attached: Object3D[] = [];
  const { arms, feet, hands, legs, torso, width } = kit.frame.proportions;
  const metalColour =
    isPale(dress.main) || look.extra === "chain" ? whiteGold : gold;
  const shiny = { colour: metalColour, metal: 1 };
  const chest = kit.on("chest");
  const medallion = (radius: number, colour: string): void => {
    const y = 0.015 * torso;
    const front = girth.front(y) + 0.008;
    chest(
      tube(),
      { colour, metal: 1 },
      {
        at: [0, y, front],
        size: [radius, 0.012, radius],
        turn: [Math.PI / 2, 0, 0],
      },
    );
    chest(
      ring(),
      { colour, metal: 1 },
      { at: [0, y, front + 0.004], size: [radius, radius, 0.08] },
    );
    const face = medallionFace(
      look,
      bones,
      [0, y, front + 0.008],
      radius * 1.7,
    );
    if (face !== null) attached.push(face);
  };
  if (step >= 1)
    for (const side of ["L", "R"] as const)
      kit.on(`wrist${side}`)(ring(), shiny, {
        at: [0, 0.012 * hands, 0],
        size: [0.036 * hands, 0.04 * hands, 0.12],
        turn: [Math.PI / 2, 0, 0],
      });
  if (step >= 1)
    kit.on("middle1R")(ring(), shiny, {
      at: [0, -0.012 * hands, 0],
      size: [0.0115 * hands, 0.0115 * hands, 0.045],
      turn: [Math.PI / 2, 0, 0],
    });
  if (step >= 2 && step < 4) necklace(kit, girth, 0.085, 0.0052, shiny);
  if (step >= 2 && plan.ear !== undefined)
    for (const side of [1, -1])
      kit.on("head")(
        ball(1),
        {
          colour: step >= 5 ? diamond : metalColour,
          metal: 1,
          shine: step >= 5 ? 0.6 : 0,
        },
        {
          at: [side * plan.ear[0], plan.ear[1], plan.ear[2]],
          size: [0.009, 0.009, 0.009],
        },
      );
  if (step >= 3 || look.extra === "chain") {
    necklace(kit, girth, 0.1, 0.0068, shiny);
    medallion(0.045, metalColour);
  }
  if (step >= 3) {
    kit.on("forearmL")(
      box(),
      { colour: metalColour, metal: 1 },
      { at: [0, -0.11 * arms, 0], size: [0.07 * width, 0.03, 0.07 * width] },
    );
    kit.on("forearmL")(
      tube(),
      { colour: "#18324a", shine: 0.3 },
      {
        at: [0, -0.11 * arms, 0.036 * width],
        size: [0.016, 0.004, 0.016],
        turn: [Math.PI / 2, 0, 0],
      },
    );
  }
  if (step >= 4) {
    necklace(kit, girth, 0.15, 0.0115, shiny);
    for (const side of ["L", "R"] as const)
      for (const finger of ["index1", "ring1"])
        kit.on(`${finger}${side}`)(ring(), shiny, {
          at: [0, -0.012 * hands, 0],
          size: [0.0108 * hands, 0.0108 * hands, 0.045],
          turn: [Math.PI / 2, 0, 0],
        });
    for (const side of ["L", "R"] as const)
      kit.on(`knee${side}`)(ring(), shiny, {
        at: [0, -0.2 * legs, -0.005],
        size: [0.052 * feet, 0.056 * feet, 0.18],
        turn: [Math.PI / 2, 0, 0],
      });
    if (look.gear === "none" && !plan.hard) wear("shades");
  }
  if (step >= 5) {
    chest(
      ball(1),
      { colour: diamond, metal: 1, shine: 0.7 },
      {
        at: [0, -0.035 * torso, girth.front(-0.035 * torso) + 0.012],
        size: [0.03, 0.04, 0.018],
      },
    );
    if (look.gear === "none" && look.hair !== "afro" && !plan.hard)
      wear("crown");
  }
  return attached;
}
