import {
  BoxGeometry,
  BufferGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  MeshToonMaterial,
  TorusGeometry,
  type Material,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

import { posts } from "../../rules/arena.ts";
import { daubs, lettering, paintedTexture } from "../canvas.ts";
import { clay, metal } from "../clay.ts";
import {
  deck,
  mm,
  mouthHalf,
  openings,
  ringCentres,
  ringLooks,
  ropeHeights,
  ropeRadius,
  walkWidth,
  walkways,
} from "./layout.ts";

// The three rings: round canvas mats with each ring's name painted round the crest, skirted aprons down to the floor, three ropes a
// side broken only where the walkways join, three steel posts each, and the walkways between them: raised bridges with a rope along each
// side. Pieces that share a paint are merged, so all three rings are a handful of draws.

export function merged(
  parts: readonly BufferGeometry[],
  material: Material,
): Mesh {
  const mesh = new Mesh(
    mergeGeometries([...parts]) ?? new BufferGeometry(),
    material,
  );
  for (const part of parts) part.dispose();
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function matPaint(ring: number): MeshToonMaterial {
  const [name, deep, bright] = ringLooks[ring] ?? ["", "#3a1f5a", "#f2c74a"];
  const texture = paintedTexture(512, 512, (ink, width, height) => {
    ink.fillStyle = "#ddd0b2";
    ink.fillRect(0, 0, width, height);
    daubs(
      ink,
      width,
      height,
      ["#cbbb98", "#e6dbc0", "#bba57e"],
      140,
      11 + ring,
    );
    ink.lineWidth = 16;
    ink.strokeStyle = deep;
    ink.beginPath();
    ink.arc(width / 2, height / 2, width / 2 - 14, 0, Math.PI * 2);
    ink.stroke();
    ink.fillStyle = deep;
    ink.beginPath();
    ink.arc(width / 2, height / 2, 128, 0, Math.PI * 2);
    ink.fill();
    ink.lineWidth = 9;
    ink.strokeStyle = bright;
    ink.stroke();
    lettering(ink, "WW3", width / 2, height / 2 - 14, 96, bright);
    lettering(ink, name, width / 2, height / 2 + 58, 26, "#efe3c8");
  });
  return new MeshToonMaterial({ color: "#ffffff", map: texture });
}

// A rope's arc round a ring, from one angle to another (radians, in the floor plane).
function arc(
  from: number,
  to: number,
  y: number,
  x: number,
  z: number,
): TorusGeometry {
  const span = to - from;
  const rope = new TorusGeometry(
    ropeRadius,
    0.032,
    6,
    Math.max(6, Math.round(span * 14)),
    span,
  );
  rope.rotateX(-Math.PI / 2);
  rope.rotateY(-to);
  rope.translate(x, y, z);
  return rope;
}

// The stretches of rope round a ring between its walkway mouths.
export function ropeSpans(ring: number): (readonly [number, number])[] {
  const gaps = openings(ring)
    .map((angle) => ((angle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2))
    .sort((a, b) => a - b);
  return gaps.map((angle, at) => {
    const after = gaps[(at + 1) % gaps.length] ?? angle;
    const end = after <= angle ? after + Math.PI * 2 : after;
    return [angle + mouthHalf, end - mouthHalf] as const;
  });
}

export function createRings(): Group {
  const group = new Group();
  const ropes: [BufferGeometry[], BufferGeometry[], BufferGeometry[]] = [
    [],
    [],
    [],
  ];
  const steel: BufferGeometry[] = [];
  const pads: BufferGeometry[] = [];
  const skirts: BufferGeometry[] = [];
  ringCentres.forEach(([x, z], ring) => {
    const mat = new Mesh(
      new CylinderGeometry(ropeRadius + 0.35, ropeRadius + 0.35, 0.12, 48),
      [clay("#efe3c8"), matPaint(ring), clay("#efe3c8")],
    );
    mat.position.set(x, -0.06, z);
    // Turned so the crest reads from the hard camera.
    mat.rotation.y = Math.PI / 2;
    mat.receiveShadow = true;
    group.add(mat);
    const skirt = new CylinderGeometry(
      ropeRadius + 0.3,
      ropeRadius + 0.3,
      deck,
      40,
      1,
      true,
    );
    skirt.translate(x, -deck / 2 - 0.06, z);
    skirts.push(skirt);
    for (const [from, to] of ropeSpans(ring))
      ropeHeights.forEach((y, level) =>
        ropes[level]?.push(arc(from, to, y, x, z)),
      );
  });
  for (const [px, pz] of posts) {
    const [cx, cz] = ringCentres.reduce((best, centre) =>
      Math.hypot(centre[0] - px * mm, centre[1] - pz * mm) <
      Math.hypot(best[0] - px * mm, best[1] - pz * mm)
        ? centre
        : best,
    );
    const angle = Math.atan2(pz * mm - cz, px * mm - cx);
    const [x, z] = [
      cx + Math.cos(angle) * (ropeRadius + 0.06),
      cz + Math.sin(angle) * (ropeRadius + 0.06),
    ];
    const post = new CylinderGeometry(0.075, 0.085, deck + 1.5, 12);
    post.translate(x, (1.5 - deck) / 2, z);
    steel.push(post);
    for (const y of ropeHeights) {
      const pad = new CylinderGeometry(0.12, 0.12, 0.22, 10);
      pad.translate(x, y, z);
      pads.push(pad);
    }
  }
  // The walkways: a bridge from rope to rope, a rope along each side.
  for (const { from, mx, mz, ux, uz } of walkways) {
    const [ax, az] = ringCentres[from] ?? [0, 0];
    const length = Math.hypot(mx - ax, mz - az) * 2 - ropeRadius * 2 + 0.4;
    const bridge = new BoxGeometry(walkWidth, deck + 0.12, length);
    bridge.rotateY(Math.atan2(ux, uz));
    // A hair under the mats it runs in over, so the two never flicker through each other.
    bridge.translate(mx, -(deck + 0.12) / 2 - 0.02, mz);
    skirts.push(bridge);
    for (const side of [-1, 1])
      ropeHeights.forEach((y, level) => {
        const rope = new CylinderGeometry(0.03, 0.03, length, 8);
        rope.rotateX(Math.PI / 2);
        rope.rotateY(Math.atan2(ux, uz));
        rope.translate(
          mx + uz * side * (walkWidth / 2),
          y,
          mz - ux * side * (walkWidth / 2),
        );
        ropes[level]?.push(rope);
      });
  }
  group.add(merged(skirts, clay("#2a1640", { prints: 0.04 })));
  group.add(merged(steel, metal("#c8ccd4")));
  group.add(merged(pads, clay("#3a1f5a", { prints: 0.06 })));
  const colours = ["#e0464a", "#efe3c8", "#f2c74a"] as const;
  ropes.forEach((parts, level) =>
    group.add(
      merged(parts, clay(colours[level] ?? "#efe3c8", { prints: 0.02 })),
    ),
  );
  return group;
}
