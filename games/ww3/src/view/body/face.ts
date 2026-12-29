import {
  CapsuleGeometry,
  Matrix4,
  Quaternion,
  SphereGeometry,
  Vector3,
} from "three";

import type { Look, Species } from "../../roster/looks.ts";
import { box } from "../shapes.ts";
import type { HeadPlan } from "./heads.ts";
import { at } from "./joints.ts";
import { skullSpace, type Kit } from "./kit.ts";
import type { Dress } from "./palette.ts";
import { rigid, type Paint } from "./parts.ts";
import { shade } from "./palette.ts";

// The face of whoever is not a person: eyes (whites, irises and pupils on the eye joints, so they turn), upper lids on the lid joints that
// blink, lower lids, and brows on the brow joints. Blocks and pixel heads have hard heads of their own.

const irises: Readonly<Partial<Record<Species, string>>> = {
  bird: "#f2a33a",
  cat: "#d9b84a",
  dragon: "#e6c15a",
  fox: "#d98a2a",
  frog: "#c8a040",
};
const slits = new Set<Species>(["cat", "dragon", "fox"]);

function eyesOn(kit: Kit, plan: HeadPlan, look: Look, dress: Dress): void {
  const h = kit.frame.proportions.head;
  const { brows, dark, shift, size } = plan.eyes;
  const r = 0.0118 * h * size;
  const white: Paint = { colour: dark ? "#15111c" : "#f4efe6" };
  for (const s of ["L", "R"] as const) {
    const side = s === "L" ? 1 : -1;
    const offset = new Vector3(
      shift[0] * side,
      shift[1],
      shift[2],
    ).multiplyScalar(h);
    const m = (
      z: number,
      scale: readonly [number, number, number],
      turn = new Quaternion(),
    ): Matrix4 =>
      new Matrix4().compose(
        offset.clone().add(new Vector3(0, 0, z)),
        turn,
        new Vector3(...scale),
      );
    const world = (name: string): Matrix4 =>
      kit.frame.world[at(name)] ?? new Matrix4();
    const eye = at(`eye${s}`);
    kit.pieces.push(
      rigid(
        new SphereGeometry(r, 16, 12),
        m(0, [1, 1, 1]),
        world(`eye${s}`),
        eye,
        white,
      ),
    );
    if (!dark) {
      const iris = irises[look.species] ?? "#3b2416";
      kit.pieces.push(
        rigid(
          new SphereGeometry(r * 0.62, 14, 10),
          m(r * 0.88, [1, 1, 0.38]),
          world(`eye${s}`),
          eye,
          { colour: iris },
        ),
        rigid(
          new SphereGeometry(r * 0.3, 10, 8),
          m(r * 0.96, slits.has(look.species) ? [0.45, 1.6, 0.3] : [1, 1, 0.3]),
          world(`eye${s}`),
          eye,
          { colour: "#070405" },
        ),
        rigid(
          new SphereGeometry(r * 0.12, 8, 6),
          m(r * 0.99, [1, 1, 0.4]),
          world(`eye${s}`),
          eye,
          { colour: "#ffffff", shine: 0.6 },
        ),
      );
    }
    const lid: Paint = { colour: shade(look.skin, 0.84) };
    const tilt = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -0.6);
    kit.pieces.push(
      rigid(
        new SphereGeometry(r * 1.12, 16, 6, 0, Math.PI * 2, 0, Math.PI / 2),
        m(0, [1, 1, 1], tilt),
        world(`lid${s}`),
        at(`lid${s}`),
        lid,
      ),
      rigid(
        new SphereGeometry(
          r * 1.09,
          16,
          4,
          0,
          Math.PI * 2,
          Math.PI * 0.6,
          Math.PI * 0.28,
        ),
        m(0, [1, 1, 1]),
        world(`lid${s}`),
        at("head"),
        lid,
      ),
    );
    if (brows) {
      const brow = new Quaternion()
        .setFromAxisAngle(new Vector3(1, 0, 0), 0.15)
        .multiply(
          new Quaternion().setFromAxisAngle(
            new Vector3(0, 0, 1),
            Math.PI / 2 - 0.12 * side,
          ),
        );
      const colour = look.hair === "none" ? shade(look.skin, 0.55) : dress.hair;
      kit.pieces.push(
        rigid(
          new CapsuleGeometry(0.0046 * h, 0.026 * h, 2, 6),
          new Matrix4().compose(
            new Vector3(0.002 * side, 0, 0.004).multiplyScalar(h).add(offset),
            brow,
            new Vector3(1, 1, 1),
          ),
          world(`brow${s}`),
          at(`brow${s}`),
          { colour },
        ),
      );
    }
  }
}

// A hard head: a block's cube, or a pixel head's steps.
function hardHead(kit: Kit, plan: HeadPlan, look: Look): void {
  const put = kit.on(
    "head",
    skullSpace(kit.frame, plan.crown.centre, plan.crown.radii),
  );
  const skin: Paint = { colour: look.skin };
  if (look.species === "pixel") {
    put(box(), skin, { size: [1.9, 1.5, 1.8] });
    put(box(), skin, { at: [0, 0.75, -0.1], size: [1.6, 0.6, 1.5] });
    put(
      box(),
      { colour: shade(look.skin, 0.75) },
      { at: [0, -0.62, 0.5], size: [1.1, 0.5, 0.9] },
    );
    return;
  }
  put(box(), skin, { size: [2, 2, 2] });
}

export function faceOf(
  kit: Kit,
  plan: HeadPlan,
  look: Look,
  dress: Dress,
): void {
  if (plan.hard) hardHead(kit, plan, look);
  eyesOn(kit, plan, look, dress);
}
