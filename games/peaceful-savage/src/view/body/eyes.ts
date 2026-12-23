import {
  Color,
  MeshPhysicalMaterial,
  Mesh,
  Object3D,
  SphereGeometry,
} from "three";

import type { HeroId } from "../../rules/constants.ts";
import { matter } from "../matter.ts";
import type { Tone } from "../palette.ts";

// Eyes: large and wet, and old light in them. The iris lies deep behind a clear front, so it slides a little as you move past it; fibres of
// honey and amber run out from a corona of gold round the pupil to a dark ring; a thin circle of each one's own light turns slowly in it;
// the lids and lashes shade the top of the white; and there is always a spark on them.
const drawn = `
  vec3 d_ = normalize(vBall);
  float away = acos(clamp(d_.z, -1.0, 1.0));
  vec3 v_ = normalize(vSee);
  vec2 slip = v_.xy / max(v_.z, 0.35) * 0.09;
  vec2 q_ = d_.xy / max(d_.z, 0.2) + slip * (1.0 - smoothstep(0.1, 0.5, away));
  float r_ = length(q_) / irisSize;
  vec2 u_ = q_ / max(length(q_), 1e-4);
  // Fibres: noise drawn out along the radius, so no two are alike and none is a straight ruled line.
  float fine = cloud_(vec3(u_ * 13.0, r_ * 1.3)) ;
  float broad = cloud_(vec3(u_ * 4.2 + 9.0, r_ * 2.2));
  float thread = smoothstep(0.42, 0.72, cloud_(vec3(u_ * 21.0 + 4.0, r_ * 0.9 + 2.0)));
  float iris = 1.0 - smoothstep(0.93, 1.03, r_);
  float hole = 1.0 - smoothstep(0.38, 0.43, r_);
  vec3 deep = mix(vec3(0.022, 0.007, 0.003), vec3(0.115, 0.040, 0.012), smoothstep(0.3, 0.7, fine * 0.6 + broad * 0.4));
  deep = mix(deep, vec3(0.30, 0.125, 0.026), thread * smoothstep(0.98, 0.5, r_) * 0.6);
  // The corona, ragged at its edge.
  deep = mix(deep, vec3(0.40, 0.17, 0.032), smoothstep(0.66 + 0.16 * broad, 0.44, r_) * 0.7);
  // Light from above goes through the iris and gathers in its lower half.
  deep *= 1.0 + 1.0 * smoothstep(0.15, -0.6, q_.y / irisSize) * (1.0 - hole);
  deep *= 1.0 - 0.9 * smoothstep(0.76, 1.0, r_);
  float shade = mix(0.4, 1.0, smoothstep(0.5, 0.02, vWhere.y)) * mix(0.62, 1.0, smoothstep(1.0, 0.55, abs(vWhere.x)));
  vec3 white_ = mix(vec3(0.64, 0.60, 0.57), vec3(0.62, 0.42, 0.36), smoothstep(0.6, 1.3, away));
  diffuseColor.rgb = mix(white_, deep, iris) * shade * (1.0 - hole);
  vec3 light_ = deep * 0.16 * iris * (1.0 - hole);
  float ring = exp(-pow((r_ - 0.8) / 0.055, 2.0)) * (0.35 + 0.65 * smoothstep(0.35, 0.7, cloud_(vec3(u_ * 2.6, savageClock * 0.22))));
  light_ += own * ring * iris * (0.34 + 0.1 * sin(savageClock * 1.1));
  float spark = 1.0 - smoothstep(0.075, 0.115, length((vWhere.xy - vec2(-0.16, 0.2)) * vec2(1.0, 1.2)));
  spark += 0.45 * (1.0 - smoothstep(0.03, 0.065, length(vWhere.xy - vec2(0.15, -0.17))));
  light_ += vec3(1.0, 0.95, 0.88) * spark * 0.95;`;

// The light in each one's eyes.
const lights: Readonly<Record<HeroId, string>> = {
  ali: "#ff9a2e",
  heerah: "#c06bff",
  kai: "#2fd8ff",
  zora: "#ff6fc4",
};

export interface Eyes {
  // Turns both to the one place (radians: to their left, and down).
  look(aside: number, down: number): void;
}

export function eyesOf(
  head: Object3D,
  balls: readonly (readonly number[])[],
  tone: Tone,
  hero: HeroId,
  fine: number,
): Eyes {
  const material = matter(
    new MeshPhysicalMaterial({
      clearcoat: 1,
      clearcoatRoughness: 0.03,
      envMapIntensity: 0.8,
      roughness: 0.3,
    }),
    tone,
    {
      colour: drawn,
      glow: "totalEmissiveRadiance += light_;",
      head: "varying vec3 vBall;\nvarying vec3 vSee;\nvarying vec3 vWhere;\nuniform float irisSize;\nuniform vec3 own;",
      key: "eyes",
      move: `
  vBall = position;
  // Where it is behind the lids: the eye turns, but they do not.
  vWhere = mat3(ballTurn) * position;
  vSee = (inverse(modelViewMatrix) * vec4(0.0, 0.0, 0.0, 1.0)).xyz - position;`,
      uniforms: {
        irisSize: { value: hero === "kai" || hero === "zora" ? 0.64 : 0.6 },
        own: { value: new Color(lights[hero]) },
      },
      vertexHead:
        "varying vec3 vBall;\nvarying vec3 vSee;\nvarying vec3 vWhere;\nuniform mat4 ballTurn;",
    },
  );
  const turned = new Object3D();
  const built = material.onBeforeCompile.bind(material);
  material.onBeforeCompile = (shader, renderer) => {
    built(shader, renderer);
    shader.uniforms.ballTurn = { value: turned.matrix };
  };
  const shape = new SphereGeometry(1, fine > 0 ? 32 : 14, fine > 0 ? 24 : 10);
  const made = balls.map(([x = 0, y = 0, z = 0, r = 0.015]) => {
    const ball = new Mesh(shape, material);
    ball.scale.setScalar(r * 0.985);
    ball.position.set(x, y, z);
    head.add(ball);
    return ball;
  });
  return {
    look(aside, down) {
      turned.rotation.set(down, aside, 0, "YXZ");
      turned.updateMatrix();
      made.forEach((ball, k) => {
        ball.rotation.set(down, aside + (k === 0 ? -0.02 : 0.02), 0, "YXZ");
      });
    },
  };
}
