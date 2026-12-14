import { Group, Mesh, Quaternion, SphereGeometry, Vector3 } from "three";

import { addHeadFur } from "./head-fur.ts";
import type { DragonLook } from "./look.ts";
import type { Materials } from "./materials.ts";
import { linear, mix, paintByDirection, smooth } from "./paint.ts";
import { joint, meshOf, pointOn } from "./parts.ts";
import { ellipsoid, sculpted, tint } from "./shapes.ts";
import { eyeColour, eyeDirection, headColour, headSurface } from "./skin.ts";

// A dragon's head, built round its centre (+z the face): the sculpted skull with its painted markings, a jaw that opens for fire, two
// wet eyes that turn to look, lids that blink and set the mood, and the fur, ears and horns (`head-fur.ts`).
export interface Eye {
  // Turns to look (its +z is where the pupil points).
  readonly ball: Group;
  // The upper lid: its rotation.x is `lidAngle` of how closed it is.
  readonly lid: Group;
}

export interface Head {
  readonly root: Group;
  readonly jaw: Group;
  readonly eyes: readonly [Eye, Eye];
  readonly ears: readonly [Group, Group];
  // The dark of the open mouth between snout and jaw: its scale.y goes from nearly nothing (shut) to 1 (wide for fire).
  readonly mouth: Mesh;
}

// How far the upper lid's pivot turns for a closure from 0 (wide open) to 1 (shut).
export const lidAngle = (closure: number): number => -0.85 + 2.4 * closure;

const forwardZ = new Vector3(0, 0, 1);

// How finely the head is made at each level of detail: columns and rows of the skull, and the width of its picture.
const fineness = (detail: number): readonly [number, number, number] =>
  detail >= 2 ? [76, 58, 1024] : detail === 1 ? [56, 42, 512] : [34, 24, 256];

function lidShape(
  look: DragonLook,
  radius: number,
  upper: boolean,
  material: Materials["tinted"],
): Mesh {
  const geometry = tint(
    new SphereGeometry(
      radius,
      28,
      10,
      0,
      Math.PI * 2,
      upper ? 0 : Math.PI / 2,
      Math.PI / 2,
    ),
  );
  const position = geometry.getAttribute("position");
  const colours = geometry.getAttribute("color");
  const fur = linear(mix(look.fur, look.furDark, 0.45));
  const lash = linear(look.stripe);
  for (let i = 0; i < position.count; i += 1) {
    const rim = 1 - Math.abs(position.getY(i)) / radius;
    const c = mix(
      fur,
      lash,
      smooth(upper ? 0.62 : 0.8, 0.92, rim) * (upper ? 1 : 0.7),
    );
    colours.setXYZ(i, c[0], c[1], c[2]);
  }
  return meshOf([geometry], material);
}

function buildEye(
  look: DragonLook,
  kit: Materials,
  side: number,
  detail: number,
  root: Group,
): Eye {
  const surface = headSurface(look);
  const direction = eyeDirection(look, side);
  const centre = pointOn(
    surface,
    direction.x,
    direction.y,
    direction.z,
  ).addScaledVector(direction, -look.eye * 0.32);
  const holder = joint(`eye-${side}`, centre.x, centre.y, centre.z, root);
  const facing = new Vector3(
    direction.x * 0.55,
    direction.y * 0.4,
    direction.z,
  ).normalize();
  holder.quaternion.copy(new Quaternion().setFromUnitVectors(forwardZ, facing));
  const ball = joint("ball", 0, 0, 0, holder);
  const size = detail >= 1 ? 256 : 128;
  const eyeball = meshOf(
    [sculpted(ellipsoid(look.eye, look.eye, look.eye), 32, 24)],
    kit.eye(paintByDirection(size, size / 2, eyeColour(look))),
  );
  ball.add(eyeball);
  const tilt = joint("lid-tilt", 0, 0, 0, holder);
  tilt.rotation.z = side * look.frown;
  const lid = joint("lid", 0, 0, 0, tilt);
  lid.rotation.x = lidAngle(look.lid);
  lid.add(lidShape(look, look.eye * 1.03, true, kit.tinted));
  const lowTilt = joint("low-tilt", 0, 0, 0, holder);
  lowTilt.rotation.z = -side * look.frown * 0.4;
  const low = joint("low", 0, 0, 0, lowTilt);
  low.rotation.x = look.kind === "tiger" ? 0.4 : 0.85;
  low.add(lidShape(look, look.eye * 1.035, false, kit.tinted));
  return { ball, lid };
}

// Where the jaw hangs from and how big it is, beside the head's half-width `r`.
function jawOf(
  look: DragonLook,
  r: number,
): {
  readonly hinge: Vector3;
  readonly centre: Vector3;
  readonly size: Vector3;
} {
  return look.kind === "tiger"
    ? {
        centre: new Vector3(0, -0.64 * r, 0.55 * r),
        hinge: new Vector3(0, -0.45 * r, 0.3 * r),
        size: new Vector3(0.27 * r, 0.14 * r, 0.25 * r),
      }
    : {
        centre: new Vector3(0, -0.6 * r, 0.6 * r),
        hinge: new Vector3(0, -0.45 * r, 0.3 * r),
        size: new Vector3(0.24 * r, 0.11 * r, 0.22 * r),
      };
}

export function buildHead(
  look: DragonLook,
  kit: Materials,
  detail: number,
): Head {
  const root = new Group();
  root.name = "head-shape";
  const r = look.head;
  const surface = headSurface(look);
  const [columns, rows, width] = fineness(detail);
  root.add(
    meshOf(
      [sculpted(surface, columns, rows)],
      kit.painted(paintByDirection(width, width / 2, headColour(look))),
    ),
  );
  const mouth = new Mesh(
    tint(new SphereGeometry(1, 20, 12).scale(r * 0.3, r * 0.14, r * 0.12)),
    kit.mouth,
  );
  mouth.position.set(0, -0.53 * r, 0.9 * r);
  mouth.scale.y = 0.05;
  mouth.visible = false;
  root.add(mouth);
  const shape = jawOf(look, r);
  const jaw = joint("jaw", shape.hinge.x, shape.hinge.y, shape.hinge.z, root);
  const chin = sculpted(
    ellipsoid(shape.size.x, shape.size.y, shape.size.z),
    32,
    20,
  );
  const position = chin.getAttribute("position");
  const colours = chin.getAttribute("color");
  const pale = linear(look.pale);
  const lip = linear(look.stripe);
  const snoutColour = linear(look.snout);
  for (let i = 0; i < position.count; i += 1) {
    const top = smooth(0.55, 0.9, position.getY(i) / shape.size.y);
    const front = smooth(0.2, 0.8, position.getZ(i) / shape.size.z);
    const below = smooth(0.2, -0.6, position.getY(i) / shape.size.y);
    const c = mix(mix(snoutColour, pale, below), lip, top * front * 0.2);
    colours.setXYZ(i, c[0], c[1], c[2]);
    position.setXYZ(
      i,
      position.getX(i) + shape.centre.x - shape.hinge.x,
      position.getY(i) + shape.centre.y - shape.hinge.y,
      position.getZ(i) + shape.centre.z - shape.hinge.z,
    );
  }
  jaw.add(meshOf([chin], kit.tinted));
  const eyes: readonly [Eye, Eye] = [
    buildEye(look, kit, 1, detail, root),
    buildEye(look, kit, -1, detail, root),
  ];
  const chinAt = new Vector3(
    0,
    shape.centre.y - shape.hinge.y - shape.size.y * 0.78,
    shape.centre.z - shape.hinge.z + shape.size.z * 0.55,
  );
  const ears = addHeadFur(look, kit, surface, root, jaw, chinAt, detail);
  return { ears, eyes, jaw, mouth, root };
}
