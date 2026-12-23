import { MeshPhysicalMaterial, Mesh, Object3D, SphereGeometry } from "three";

import { matter } from "../matter.ts";
import type { Tone } from "../palette.ts";

// Eyes: warm brown, large and wet. The iris lies deep behind a clear front, so it slides a little as you move past it; threads of honey run
// out from the pupil to a dark ring; the lids and lashes shade the top of the white; and there is always a spark of light on them.
const drawn = `
  vec3 d_ = normalize(vBall);
  float away = acos(clamp(d_.z, -1.0, 1.0));
  vec3 v_ = normalize(vSee);
  vec2 slip = v_.xy / max(v_.z, 0.35) * 0.09;
  vec2 q_ = d_.xy / max(d_.z, 0.2) + slip * (1.0 - smoothstep(0.1, 0.5, away));
  float r_ = length(q_) / irisSize;
  float turn_ = atan(q_.y, q_.x);
  float fine = 0.5 + 0.5 * sin(turn_ * 41.0 + sin(r_ * 8.0 + turn_ * 3.0) * 1.7);
  float broad = 0.5 + 0.5 * sin(turn_ * 11.0 + r_ * 4.0);
  float iris = 1.0 - smoothstep(0.93, 1.03, r_);
  float hole = 1.0 - smoothstep(0.41, 0.46, r_);
  vec3 deep = mix(vec3(0.030, 0.010, 0.004), vec3(0.125, 0.045, 0.013), fine * 0.5 + broad * 0.4);
  deep = mix(deep, vec3(0.24, 0.095, 0.026), smoothstep(0.72, 0.4, r_) * (0.2 + 0.45 * fine));
  // Light from above goes through the iris and gathers in its lower half.
  deep *= 1.0 + 1.1 * smoothstep(0.15, -0.6, q_.y / irisSize) * (1.0 - hole);
  deep *= 1.0 - 0.85 * smoothstep(0.7, 1.0, r_);
  float shade = mix(0.36, 1.0, smoothstep(0.5, 0.02, vWhere.y)) * mix(0.6, 1.0, smoothstep(1.0, 0.55, abs(vWhere.x)));
  vec3 white_ = mix(vec3(0.60, 0.55, 0.52), vec3(0.62, 0.40, 0.34), smoothstep(0.6, 1.3, away));
  diffuseColor.rgb = mix(white_, deep, iris) * shade * (1.0 - hole);
  vec3 light_ = deep * 0.12 * iris * (1.0 - hole);
  float spark = 1.0 - smoothstep(0.075, 0.115, length((vWhere.xy - vec2(-0.16, 0.2)) * vec2(1.0, 1.2)));
  spark += 0.45 * (1.0 - smoothstep(0.03, 0.065, length(vWhere.xy - vec2(0.15, -0.17))));
  light_ += vec3(1.0, 0.95, 0.88) * spark * 0.95;`;

export interface Eyes {
  // Turns both to the one place (radians: to their left, and down).
  look(aside: number, down: number): void;
}

export function eyesOf(
  head: Object3D,
  balls: readonly (readonly number[])[],
  tone: Tone,
  young: boolean,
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
      head: "varying vec3 vBall;\nvarying vec3 vSee;\nvarying vec3 vWhere;\nuniform float irisSize;",
      key: "eyes",
      move: `
  vBall = position;
  // Where it is behind the lids: the eye turns, but they do not.
  vWhere = mat3(ballTurn) * position;
  vSee = (inverse(modelViewMatrix) * vec4(0.0, 0.0, 0.0, 1.0)).xyz - position;`,
      uniforms: { irisSize: { value: young ? 0.62 : 0.56 } },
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
