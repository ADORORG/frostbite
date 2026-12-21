import {
  type Bone,
  BoxGeometry,
  type BufferGeometry,
  Color,
  Euler,
  Group,
  InstancedMesh,
  type Material,
  Mesh,
  MeshStandardMaterial,
  Quaternion,
  type SkinnedMesh,
  SphereGeometry,
  Vector3,
} from "three";

import type { BoneName } from "../dragons/rig-map.ts";
import { clothMaterial, createWeather, cutCloth, wear } from "./cloth.ts";
import { type HoloUniforms, withHolo } from "./holo.ts";
import { addGold } from "./jewellery.ts";
import { frontOf, hang, type OutfitId, styles } from "./wardrobe.ts";

export { type OutfitId, outfitIds, styles } from "./wardrobe.ts";

// What a dragon wears. The tiger's own outfit ("street"): a peach bandana with white sparkles round its forehead, knotted on top with two
// tails that flutter; a pale shirt with sparkles, done up with one button at the collar and open below it, its front and hem lifting in
// the wind as the dragon runs; a gold chain round its neck with a diamond medallion that swings; and gold bracelets on its front legs.
// The other outfits are the same pieces in other colours (and some leave pieces off); "bare" is the dragon as it is. The cloth is cut
// from each dragon's own skin, so it fits every one of them. Names and colours are drafts for the owner.
export interface Outfit {
  readonly id: OutfitId;
  update(time: number, wind: number): void;
  // Whether it shows.
  show(shown: boolean): void;
  dispose(): void;
}

const smooth = (low: number, high: number, x: number): number => {
  const t = Math.max(0, Math.min(1, (x - low) / (high - low)));
  return t * t * (3 - 2 * t);
};

// The shirt: chest, belly and back to behind the front legs, with short sleeves; open at the front below the collar's one button.
const shirtBones =
  /^(spine_0[12]x|neckx|shoulder[lr]|c_arm_twist_offset[lr]|thigh_(stretch|twist)_dupli_001[lr]|rootx)$/u;
const collarY = 0.232;
const buttonY = 0.198;
// The shirt's edges: the collar (dipping a little at the front), the back hem (gently wavy), the sleeves (above the front legs' knees),
// and the open front, a gap down the middle that widens below the button.
const shirtTrim = `at.y > ${String(collarY)} - 0.012 * smoothstep(0.0, 0.2, at.z) || at.z < -0.075 + 0.006 * sin(at.x * 70.0) || at.y < 0.092 || (at.z > 0.05 && at.y < ${String(buttonY)} && abs(at.x) < 0.003 + 0.34 * (${String(buttonY)} - at.y))`;
// The bandana's edges: a band round the forehead, a little higher at the back.
const bandTrim =
  "at.y < 0.36 + 0.012 * smoothstep(0.2, 0.02, at.z) || at.y > 0.4 + 0.012 * smoothstep(0.2, 0.02, at.z)";

export function dressDragon(
  meshes: readonly SkinnedMesh[],
  bones: Readonly<Record<BoneName, Bone>>,
  id: OutfitId,
  holo: HoloUniforms,
): Outfit {
  const style = styles[id];
  const body = meshes.reduce<SkinnedMesh | null>(
    (best, mesh) =>
      best === null ||
      mesh.geometry.getAttribute("position").count >
        best.geometry.getAttribute("position").count
        ? mesh
        : best,
    null,
  );
  const weather = createWeather();
  const parts: (Mesh | Group | InstancedMesh)[] = [];
  const geometries: BufferGeometry[] = [];
  const materials: Material[] = [];
  const swinging: { object: Mesh | Group; rest: Quaternion; amount: number }[] =
    [];
  if (body !== null && style.shirt !== null) {
    const shirt = cutCloth(body, {
      flow: (at) =>
        at.z > 0.02
          ? smooth(collarY, collarY - 0.13, at.y)
          : 0.35 * smooth(0.02, -0.08, at.z),
      keep: ({ at, bone }) =>
        shirtBones.test(bone) &&
        at.y < collarY + 0.01 &&
        at.z > -0.09 &&
        !(bone === "rootx" && at.z < -0.04),
      lift: (at) =>
        0.0045 + 0.004 * smooth(collarY - 0.04, collarY - 0.14, at.y),
    });
    if (shirt !== null) {
      const material = clothMaterial(
        { ...style.shirt, trim: shirtTrim },
        weather,
        holo,
      );
      parts.push(wear(body, shirt, material));
      geometries.push(shirt);
      materials.push(material);
      // The one button, at the top of the opening, sitting on the cloth.
      const top = frontOf(shirt, buttonY);
      if (top !== null) {
        const pearl = new SphereGeometry(0.009, 10, 8).scale(1, 1, 0.55);
        const shine = withHolo(
          new MeshStandardMaterial({
            color: new Color(style.button),
            roughness: 0.25,
          }),
          holo,
        );
        geometries.push(pearl);
        materials.push(shine);
        const button = new Mesh(pearl, shine);
        hang(bones.chest, button, top.add(new Vector3(0, 0, 0.006)));
        parts.push(button);
      }
    }
  }
  if (body !== null && style.bandana !== null) {
    const band = cutCloth(body, {
      flow: () => 0,
      keep: ({ at, bone }) => bone === "headx" && at.y > 0.35 && at.y < 0.42,
      lift: () => 0.0042,
    });
    if (band !== null) {
      const material = clothMaterial(
        { ...style.bandana, trim: bandTrim },
        weather,
        holo,
      );
      parts.push(wear(body, band, material));
      geometries.push(band);
      materials.push(material);
      // The knot high on the dragon's right, and its two tails (cloth with no edges cut, since it is not cut from the skin).
      const knotCloth = clothMaterial(style.bandana, weather, holo);
      materials.push(knotCloth);
      const knot = new Group();
      const lobe = new SphereGeometry(0.03, 12, 8);
      const tail = new BoxGeometry(0.024, 0.005, 0.075).translate(0, 0, -0.037);
      geometries.push(lobe, tail);
      for (const [x, s] of [
        [-0.022, 1],
        [0.022, 0.9],
      ] as const) {
        const piece = new Mesh(lobe, knotCloth);
        piece.position.set(x, 0, 0);
        piece.scale.set(s, 0.75 * s, 0.85 * s);
        knot.add(piece);
      }
      for (const turn of [-0.5, 0.35]) {
        const flap = new Group();
        flap.add(new Mesh(tail, knotCloth));
        flap.rotation.set(0.7, turn, 0);
        knot.add(flap);
        swinging.push({
          amount: 0.35,
          object: flap,
          rest: flap.quaternion.clone(),
        });
      }
      hang(bones.head, knot, new Vector3(-0.148, 0.418, 0.118));
      knot.quaternion.multiply(
        new Quaternion().setFromEuler(new Euler(0, -0.9, 0.5)),
      );
      parts.push(knot);
    }
  }
  if (style.gold !== null)
    addGold(bones, style.gold, style.gem, holo, {
      geometries,
      materials,
      parts,
      swinging,
    });
  const swing = new Quaternion();
  return {
    dispose: () => {
      for (const part of parts) part.removeFromParent();
      for (const geometry of geometries) geometry.dispose();
      for (const material of materials) material.dispose();
    },
    id,
    show: (shown) => {
      for (const part of parts) part.visible = shown;
    },
    update(time, wind) {
      weather.time.value = time;
      weather.wind.value = wind;
      for (const [i, piece] of swinging.entries()) {
        const angle =
          piece.amount * (0.4 + wind) * Math.sin(time * (5 + i) + i);
        piece.object.quaternion
          .copy(piece.rest)
          .multiply(swing.setFromAxisAngle(new Vector3(1, 0, 0), angle));
      }
    },
  };
}
