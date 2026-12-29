import {
  Group,
  Mesh,
  MeshPhysicalMaterial,
  Quaternion,
  SphereGeometry,
  Vector3,
} from "three";

import { matter } from "../../matter.ts";
import type { Tone } from "../../palette.ts";
import { snakeFacts, snakeShape } from "./shapes.ts";
import { type SnakeLight, snakeSkin } from "./skin.ts";

// The great snake's head: old and heavy, its brow lifted in the middle and its mouth turned down, as it was shaped in Blender; and in it two
// great amber eyes that look at whoever has come, and close, slowly, and open again. It is grief, and there is nothing in it to fear.
export interface SnakeHead {
  readonly group: Group;
  // `gaze` is what it looks at, in the head's own space (null for nothing), and `open` how far its eyes are open (0 shut to 1).
  update(gaze: Vector3 | null, open: number, time: number): void;
}

const outward = (side: number): Vector3 =>
  new Vector3(0.52 * side, 0.1, 0.85).normalize();

// How far shut a blink has them, now: slow and heavy, every few seconds, and now and then twice.
export function blinkAt(time: number): number {
  const t = time % 6.3;
  const one = (from: number, long: number): number =>
    t < from || t > from + long
      ? 0
      : Math.sin((Math.PI * (t - from)) / long) ** 0.6;
  return Math.max(one(4.2, 0.62), one(5.05, 0.5) * 0.8);
}

export function buildSnakeHead(
  tone: Tone,
  light: SnakeLight,
  long: number,
  fine: boolean,
): SnakeHead {
  const group = new Group();
  const skin = snakeSkin(tone, light, null, long);
  const skull = new Mesh(snakeShape(fine ? "head" : "head-far"), skin);
  skull.castShadow = true;
  skull.receiveShadow = true;
  group.add(skull);
  const { eye, eyeRound } = snakeFacts;
  const iris = matter(
    new MeshPhysicalMaterial({
      clearcoat: 1,
      clearcoatRoughness: 0.04,
      color: "#ffffff",
      roughness: 0.3,
    }),
    tone,
    {
      colour: `
  vec3 way_ = normalize(vRest); float off_ = acos(clamp(way_.z, -1.0, 1.0)); float turn_ = atan(way_.x, way_.y);
  float fibre_ = 0.5 + 0.5 * sin(turn_ * 46.0 + 5.0 * soft_(vec3(turn_ * 3.0, off_ * 9.0, 1.0)));
  float in_ = smoothstep(0.82, 0.78, off_); float hole_ = smoothstep(0.3, 0.26, off_ * (1.0 + 0.16 * abs(sin(turn_))));
  vec3 amber_ = mix(vec3(1.0, 0.52, 0.06), vec3(0.5, 0.13, 0.01), smoothstep(0.32, 0.8, off_)) * (0.62 + 0.55 * fibre_);
  diffuseColor.rgb = mix(vec3(0.05, 0.035, 0.05), amber_, in_) * mix(1.0, 0.02, hole_) * mix(1.0, 0.25, smoothstep(0.66, 0.8, off_) * in_);`,
      glow: "totalEmissiveRadiance += diffuseColor.rgb * 1.1;",
      key: "snake-eye",
    },
  );
  const ahead = new Vector3(0, 0, 1);
  const up = new Vector3(0, 1, 0);
  const wanted = new Quaternion();
  const way = new Vector3();
  const eyes = [1, -1].map((side) => {
    const at = eye.clone().multiply(new Vector3(side, 1, 1));
    const out = outward(side);
    const ball = new Mesh(new SphereGeometry(eyeRound * 0.985, 32, 24), iris);
    ball.position.copy(at);
    ball.quaternion.setFromUnitVectors(ahead, out);
    // The lid: half a shell that lies back in the brow, and comes down over the eye.
    const dome = new SphereGeometry(
      eyeRound * 1.012,
      28,
      12,
      0,
      Math.PI * 2,
      0,
      Math.PI / 2,
    );
    const { count } = dome.getAttribute("position");
    dome.setAttribute("about", dome.getAttribute("position").clone());
    for (let k = 0; k < count; k += 1)
      dome.getAttribute("about").setXYZ(k, 0.8, 0, 0);
    const lid = new Mesh(dome, skin);
    lid.position.copy(at);
    // Heavier at the outer corner than by the nose, as sorrow hangs.
    const corner = new Vector3().crossVectors(up, out).multiplyScalar(side);
    const back = new Quaternion().setFromUnitVectors(
      up,
      up
        .clone()
        .addScaledVector(out, -0.3)
        .addScaledVector(corner, 0.62)
        .normalize(),
    );
    const shut = new Quaternion().setFromUnitVectors(
      up,
      out.clone().addScaledVector(up, 0.12).normalize(),
    );
    group.add(ball, lid);
    return { at, back, ball, lid, out, shut };
  });
  return {
    group,
    update(gaze, open, time) {
      const held = Math.max(0, Math.min(1, open)) * (1 - blinkAt(time));
      for (const { at, back, ball, lid, out, shut } of eyes) {
        way.copy(gaze ?? at).sub(at);
        if (gaze === null || way.lengthSq() < 1e-6) way.copy(out);
        way.normalize();
        // No further round than an eye goes.
        way.lerp(out, 0.35).normalize();
        wanted.setFromUnitVectors(ahead, way);
        ball.quaternion.slerp(wanted, 0.12);
        // Never quite open: heavy lids.
        lid.quaternion.copy(shut).slerp(back, held);
      }
    },
  };
}
