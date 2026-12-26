import {
  BufferAttribute,
  type BufferGeometry,
  CatmullRomCurve3,
  Group,
  Mesh,
  MeshStandardMaterial,
  SphereGeometry,
  Vector3,
} from "three";

import { greyAt, greyHomes } from "../../rules/greys.ts";
import type { PlayState } from "../../rules/types.ts";
import { taperedTube } from "../body/tube.ts";
import { painted } from "../palette.ts";
import { groundAt } from "./ground.ts";
import { metres } from "./rooms.ts";

// The grey ones: small sly snakes, each a coil of smoke with heavy, sorrowful eyes (never fangs, never red eyes: they are grief, not
// monsters). They are only seen in Savage Vision, or once seen; a healed one turns gold and rises toward the tree as a little light.
const segments = 40;

interface Snake {
  readonly body: Mesh<BufferGeometry, MeshStandardMaterial>;
  readonly group: Group;
  readonly head: Group;
  lift: number;
  shown: number;
}

function coil(time: number, phase: number): Vector3[] {
  const points: Vector3[] = [];
  for (let at = 0; at <= 10; at += 1) {
    const t = at / 10;
    const angle = t * Math.PI * 1.6 + phase;
    const wave = Math.sin(time * 2 + t * 6 + phase) * 0.06;
    points.push(
      new Vector3(
        Math.cos(angle) * (0.42 - t * 0.2) + wave,
        0.06 + t * 0.32 + Math.sin(t * Math.PI) * 0.05,
        Math.sin(angle) * (0.42 - t * 0.2),
      ),
    );
  }
  return points;
}

// Its body along that curve: fine at the tail, full in the middle, narrow again at the neck.
const formed = (time: number, phase: number): BufferGeometry =>
  taperedTube(new CatmullRomCurve3(coil(time, phase)).getPoints(segments), {
    radius: (t) =>
      0.012 + 0.07 * Math.sin(Math.min(1, t * 1.12 + 0.05) * Math.PI) ** 0.55,
    sides: 12,
  });

function snake(phase: number): Snake {
  const group = new Group();
  const material = painted(
    { value: 1 },
    {
      clear: 0.35,
      color: "#a7a9b2",
      emissive: "#ffc04a",
      emissiveIntensity: 0,
      opacity: 0.88,
      stuff: "snake",
      transparent: true,
    },
  );
  const shape = formed(0, phase);
  const uv = shape.getAttribute("uv");
  for (let k = 0; k < uv.count; k += 1)
    uv.setXY(k, uv.getX(k) * 0.7, uv.getY(k) * 5);
  const body = new Mesh(shape, material);
  body.castShadow = true;
  group.add(body);
  // A soft flat head, broad at the cheeks and drawn in to the snout.
  const head = new Group();
  const skull = new SphereGeometry(0.1, 28, 20);
  const at = skull.getAttribute("position");
  for (let k = 0; k < at.count; k += 1) {
    const z = at.getZ(k) / 0.1;
    const wide =
      1.12 - 0.42 * Math.max(0, z) ** 1.4 - 0.25 * Math.max(0, -z) ** 2;
    at.setXYZ(k, at.getX(k) * wide, at.getY(k) * (0.66 - 0.16 * z), z * 0.15);
  }
  skull.computeVertexNormals();
  head.add(new Mesh(skull, material));
  // Sorrowful eyes: large, dark and wet, with heavy lids half down.
  const eyeball = new MeshStandardMaterial({
    color: "#241c3a",
    roughness: 0.08,
  });
  const spark = new MeshStandardMaterial({
    color: "#ffffff",
    emissive: "#dfe6ff",
    emissiveIntensity: 1.4,
  });
  for (const s of [1, -1]) {
    const eye = new Mesh(new SphereGeometry(0.03, 16, 12), eyeball);
    eye.position.set(s * 0.066, 0.034, 0.05);
    const glint = new Mesh(new SphereGeometry(0.006, 8, 6), spark);
    glint.position.set(s * 0.082, 0.05, 0.07);
    const lid = new Mesh(
      new SphereGeometry(0.034, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2),
      material,
    );
    lid.position.copy(eye.position);
    lid.rotation.set(0.25, 0, -s * 0.5);
    head.add(eye, glint, lid);
  }
  group.add(head);
  return { body, group, head, lift: 0, shown: 0 };
}

export interface Greys {
  readonly group: Group;
  update(state: PlayState, vision: boolean, time: number, dt: number): void;
}

export function buildGreys(): Greys {
  const group = new Group();
  const snakes = greyHomes.map((_, index) => {
    const made = snake(index);
    group.add(made.group);
    return made;
  });
  const scratch = new Vector3();
  return {
    group,
    update(state, vision, time, dt) {
      snakes.forEach((each, index) => {
        const grey = state.greys[index];
        const home = greyHomes[index];
        if (grey === undefined || home === undefined) return;
        const at = greyAt(home, grey.spot, grey.phase, state.tick);
        const target = new Vector3(metres(at.x), 0, metres(at.z));
        if (each.shown === 0) each.group.position.copy(target);
        each.group.position.lerp(target, 1 - Math.exp(-3 * dt));
        const visible = grey.seen || vision;
        each.shown +=
          ((visible ? 1 : 0) - each.shown) * (1 - Math.exp(-4 * dt));
        each.lift = grey.healed ? Math.min(6, each.lift + dt * 0.8) : 0;
        each.group.position.y =
          each.lift + (target.z < 0 ? groundAt(target.x, target.z) : 0);
        each.group.visible = each.shown > 0.02 && each.lift < 5.8;
        const material = each.body.material;
        material.opacity =
          each.shown * (grey.healed ? 1 - each.lift / 6 : 0.82);
        material.color.set(grey.healed ? "#ffd27a" : "#a7a9b2");
        material.emissiveIntensity = grey.healed ? 1.6 : vision ? 0.15 : 0;
        // The coil moves like smoke: its curve is drawn again each frame.
        const curve = new CatmullRomCurve3(coil(time, index));
        if (!each.group.visible) return;
        const fresh = formed(time, index);
        for (const name of ["position", "normal"]) {
          const now = fresh.getAttribute(name);
          const own = each.body.geometry.getAttribute(name);
          if (
            own instanceof BufferAttribute &&
            now instanceof BufferAttribute
          ) {
            own.copy(now);
            own.needsUpdate = true;
          }
        }
        fresh.dispose();
        curve.getPoint(1, scratch);
        each.head.position.copy(scratch);
        const facing = curve.getTangent(1);
        each.head.rotation.set(0, Math.atan2(facing.x, facing.z), 0);
      });
    },
  };
}
