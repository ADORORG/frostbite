import {
  BufferGeometry,
  Float32BufferAttribute,
  Group,
  Matrix4,
  QuadraticBezierCurve3,
  Quaternion,
  Vector3,
} from "three";

import type { DragonLook } from "./look.ts";
import type { Materials } from "./materials.ts";
import { linear, mix, type Rgb } from "./paint.ts";
import { joint, meshOf, pointOn } from "./parts.ts";
import { clump, type Surface, taper, tint } from "./shapes.ts";

// The fur, ears and horns on a dragon's head: the horns curving up and back from the crown, ears flat out to the sides, a spiky tuft on
// the crown and pale tufts flaring from the jowls (the tiger's sideburns), a frowning brow of pale fur over each eye and a tuft on the
// chin; a hatchling has a little crest and a soft ruff instead.
const along = (around: number, up: number, side: number): Vector3 =>
  new Vector3(
    side * Math.sin(around) * Math.cos(up),
    Math.sin(up),
    Math.cos(around) * Math.cos(up),
  );

// An ear: a cupped leaf along +x, its width across y and its hollow facing +z; `length`, `width` (half) and `cup` in metres.
function leaf(
  length: number,
  width: number,
  cup: number,
  colour: Rgb,
): BufferGeometry {
  const rows = 10;
  const columns = 8;
  const positions: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i <= rows; i += 1) {
    const v = i / rows;
    const half =
      width *
      Math.pow(1 - v, 0.7) *
      (0.72 + 0.5 * Math.sin(Math.PI * v * 0.85));
    for (let j = 0; j <= columns; j += 1) {
      const u = (j / columns) * 2 - 1;
      positions.push(
        length * v,
        u * half - length * 0.22 * v * v,
        -cup * (1 - u * u) * Math.sin(Math.PI * Math.min(1, v * 1.1)),
      );
    }
  }
  for (let i = 0; i < rows; i += 1)
    for (let j = 0; j < columns; j += 1) {
      const a = i * (columns + 1) + j;
      const b = a + columns + 1;
      indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setAttribute(
    "uv",
    new Float32BufferAttribute(
      new Array((positions.length / 3) * 2).fill(0),
      2,
    ),
  );
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return tint(geometry, linear(colour));
}

function addEar(
  look: DragonLook,
  kit: Materials,
  surface: Surface,
  root: Group,
  side: number,
): Group {
  const tiger = look.kind === "tiger";
  const base = pointOn(surface, side * 0.86, tiger ? 0.42 : 0.3, -0.3, -0.01);
  const ear = joint(`ear-${side}`, base.x, base.y, base.z, root);
  const out = new Vector3(side, tiger ? -0.05 : -0.35, -0.55).normalize();
  const face = new Vector3(side * 0.3, 0.15, 1);
  face.addScaledVector(out, -face.dot(out)).normalize();
  const up = new Vector3().crossVectors(face, out);
  ear.quaternion.copy(
    new Quaternion().setFromRotationMatrix(
      new Matrix4().makeBasis(out, up, face),
    ),
  );
  const length = tiger ? 0.15 : 0.1;
  const width = tiger ? 0.07 : 0.06;
  const inner = leaf(
    length * 0.78,
    width * 0.6,
    0.016,
    mix(look.earInner, look.ear, 0.2),
  );
  inner.translate(length * 0.06, 0, 0.004);
  ear.add(meshOf([leaf(length, width, 0.02, look.ear), inner], kit.membrane));
  return ear;
}

export function addHeadFur(
  look: DragonLook,
  kit: Materials,
  surface: Surface,
  root: Group,
  jaw: Group,
  chinAt: Vector3,
  detail: number,
): readonly [Group, Group] {
  const tiger = look.kind === "tiger";
  const pale = linear(look.pale);
  const paleShade = linear(look.paleShade);
  const fur = linear(look.fur);
  const furDark = linear(look.furDark);
  const paleTufts: BufferGeometry[] = [];
  const furTufts: BufferGeometry[] = [];
  const horns: BufferGeometry[] = [];
  const segments = detail >= 1 ? 6 : 4;
  for (const side of [1, -1]) {
    const length = look.hornLength;
    const base = pointOn(surface, side * 0.44, 0.86, 0.12, -0.016);
    const tip = base
      .clone()
      .add(new Vector3(side * 0.46 * length, 0.8 * length, -0.36 * length));
    const bend = base
      .clone()
      .add(new Vector3(side * 0.08 * length, 0.7 * length, 0.1 * length));
    const horn = taper(
      new QuadraticBezierCurve3(base, bend, tip),
      (t) => look.hornRoot * (1 - t * 0.92) * (1 + 0.05 * Math.sin(t * 30)),
      16,
      detail >= 1 ? 14 : 8,
    );
    const uv = horn.getAttribute("uv");
    const colours = horn.getAttribute("color");
    const [root0, tip0] = [linear(look.horn), linear(look.hornTip)];
    for (let i = 0; i < uv.count; i += 1) {
      const c = mix(root0, tip0, uv.getY(i));
      colours.setXYZ(i, c[0], c[1], c[2]);
    }
    horns.push(horn);
    if (tiger) {
      // The sideburns: two rows of full, soft locks flaring out and down from the jowls.
      for (let k = 0; k < 7; k += 1) {
        const row = k % 2;
        const around = 0.98 + 0.1 * k;
        const up = -0.1 - 0.06 * k + row * 0.06;
        const at = pointOn(
          surface,
          ...along(around, up, side).toArray(),
          -0.014,
        );
        const reach = 0.06 + 0.012 * Math.sin(k * 1.7) - row * 0.008;
        const out = new Vector3(
          side * 0.92,
          -0.42 - 0.04 * k,
          -0.2 - 0.03 * k,
        ).normalize();
        paleTufts.push(
          clump(
            at,
            at.clone().addScaledVector(out, reach),
            new Vector3(0, -0.01, 0.006),
            0.054 - row * 0.008,
            paleShade,
            pale,
            segments,
          ),
        );
      }
      // The brows: a ridge of pale fur over each eye, low by the nose and rising outward (a frown), with locks off its outer end.
      const brow = [
        pointOn(surface, ...along(0.16, 0.3, side).toArray(), 0.006),
        pointOn(surface, ...along(0.4, 0.4, side).toArray(), 0.012),
        pointOn(surface, ...along(0.66, 0.48, side).toArray(), 0.006),
      ] as const;
      paleTufts.push(
        tint(
          taper(
            new QuadraticBezierCurve3(brow[0], brow[1], brow[2]),
            (t) => 0.024 * (0.7 + 0.5 * Math.sin(t * Math.PI)) * (1 - 0.45 * t),
            10,
            8,
          ),
          paleShade,
        ),
      );
      for (let k = 0; k < 3; k += 1) {
        const at = brow[1].clone().lerp(brow[2], 0.3 + 0.32 * k);
        const out = new Vector3(side * 0.7, 0.55, 0.45).normalize();
        paleTufts.push(
          clump(
            at,
            at.clone().addScaledVector(out, 0.03 + 0.008 * k),
            new Vector3(0, 0.006, 0),
            0.016,
            pale,
            pale,
            segments,
          ),
        );
      }
    } else {
      for (let k = 0; k < 5; k += 1) {
        const at = pointOn(
          surface,
          ...along(0.85 + 0.16 * k, -0.38 - 0.07 * k, side).toArray(),
          -0.012,
        );
        const out = new Vector3(side * 0.8, -0.55, 0.05 - 0.08 * k).normalize();
        paleTufts.push(
          clump(
            at,
            at.clone().addScaledVector(out, 0.045),
            new Vector3(0, -0.01, 0),
            0.034,
            paleShade,
            pale,
            segments,
          ),
        );
      }
    }
  }
  const spikes = tiger ? 5 : 3;
  for (let k = 0; k < spikes; k += 1) {
    const x = (k - (spikes - 1) / 2) * (tiger ? 0.13 : 0.09);
    const at = pointOn(surface, x, 0.97, -0.12 - Math.abs(x) * 0.6, -0.012);
    const reach = tiger ? 0.13 - Math.abs(x) * 0.18 : 0.04;
    const out = new Vector3(x * 1.6, 1, -0.45).normalize();
    furTufts.push(
      clump(
        at,
        at.clone().addScaledVector(out, reach),
        new Vector3(0, 0.016, -0.012),
        tiger ? 0.046 : 0.022,
        fur,
        furDark,
        segments,
      ),
    );
  }
  root.add(
    meshOf(horns, kit.tinted),
    meshOf(paleTufts, kit.tinted),
    meshOf(furTufts, kit.tinted),
  );
  if (tiger) {
    const chin: BufferGeometry[] = [];
    for (let k = 0; k < 3; k += 1) {
      const at = chinAt.clone().add(new Vector3((k - 1) * 0.014, 0, 0));
      const tip = at.clone().add(new Vector3((k - 1) * 0.01, -0.045, 0.016));
      chin.push(
        clump(
          at,
          tip,
          new Vector3(0, 0, 0.008),
          0.016,
          paleShade,
          pale,
          segments,
        ),
      );
    }
    jaw.add(meshOf(chin, kit.tinted));
  }
  return [
    addEar(look, kit, surface, root, 1),
    addEar(look, kit, surface, root, -1),
  ];
}
