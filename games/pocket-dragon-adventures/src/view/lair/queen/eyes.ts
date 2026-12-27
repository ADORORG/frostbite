import {
  Euler,
  Group,
  Matrix3,
  Matrix4,
  Mesh,
  MeshPhysicalMaterial,
  SphereGeometry,
  type WebGLProgramParametersWithUniforms as Shader,
} from "three";

import { treasureClock } from "../../treasures/looks.ts";
import { measured } from "./load.ts";

// Her eyes, large and still: rubies with gold in them. Threads of light run in from the dark ring round each to its pupil, turning slowly,
// a pulse going out through them like a ring on water; as her temper rises they burn. They are wet, and shaded by her lids.
export interface Eyes {
  readonly group: Group;
  // Turns them (radians: to her left, and down).
  look(aside: number, down: number): void;
}

const turn = new Matrix4();
const euler = new Euler();

const drawn = `
  vec3 d_ = normalize(vBall);
  float away = acos(clamp(d_.z, -1.0, 1.0));
  float round_ = atan(d_.y, d_.x);
  // Looked at from the side, what is deep in the eye slides behind its front.
  vec3 v_ = normalize(vSee);
  vec2 slip = v_.xy / max(v_.z, 0.35) * 0.10;
  vec2 q_ = d_.xy / max(d_.z, 0.2) + slip * (1.0 - smoothstep(0.1, 0.5, away));
  float r_ = length(q_) / 0.60;
  float turn_ = atan(q_.y, q_.x);
  float slow = treasureTime * 0.22;
  float hot = smoothstep(0.25, 0.75, fury);
  float fine = 0.5 + 0.5 * sin(turn_ * 46.0 + sin(r_ * 9.0 + turn_ * 3.0) * 1.6);
  float wide_ = 0.5 + 0.5 * sin(turn_ * 13.0 + r_ * 5.0 - slow * 6.0);
  float whirl = 0.5 + 0.5 * sin(turn_ * 5.0 + r_ * 15.0 - slow * 9.0);
  float pulse = exp(-pow(abs((r_ - 0.35 - 0.75 * fract(treasureTime * 0.34)) * 7.0), 2.0));
  float iris = 1.0 - smoothstep(0.94, 1.02, r_);
  float hole = 1.0 - smoothstep(0.42 - 0.12 * hot, 0.46 - 0.12 * hot, r_);
  // Honey and amber at rest; ruby as her temper rises.
  vec3 deep = mix(mix(vec3(0.13, 0.036, 0.008), vec3(0.50, 0.17, 0.030), fine * 0.55 + wide_ * 0.45), mix(vec3(0.20, 0.004, 0.006), vec3(0.72, 0.030, 0.020), fine * 0.6 + wide_ * 0.4), hot);
  deep = mix(deep, mix(vec3(0.95, 0.46, 0.12), vec3(0.85, 0.10, 0.04), hot), smoothstep(0.66, 0.36, r_) * (0.22 + 0.5 * fine));
  deep *= (0.72 + 0.45 * whirl) * (1.0 - 0.86 * smoothstep(0.72, 1.0, r_));
  float shade = mix(0.42, 1.0, smoothstep(0.42, -0.02, vWhere.y)) * mix(0.62, 1.0, smoothstep(0.98, 0.55, abs(vWhere.x)));
  vec3 white_ = mix(vec3(0.62, 0.555, 0.525), vec3(0.52, 0.30, 0.27), smoothstep(0.55, 1.25, away) + 0.12 * smoothstep(0.7, 1.0, sin(round_ * 23.0 + away * 30.0)));
  diffuseColor.rgb = mix(white_, deep * 0.6, iris) * shade;
  diffuseColor.rgb *= 1.0 - hole;
  vec3 light_ = deep * (0.20 + 0.34 * pulse + hot * 2.4) * iris * (1.0 - hole);
  // Two sparks of light on the wet of them, always.
  vec2 s_ = vWhere.xy - vec2(-0.17, 0.19);
  float spark = 1.0 - smoothstep(0.055, 0.085, length(s_ * vec2(1.0, 1.25)));
  spark += 0.5 * (1.0 - smoothstep(0.02, 0.05, length(vWhere.xy - vec2(0.15, -0.15))));
  light_ += vec3(1.0, 0.96, 0.92) * spark * 0.9 + vec3(0.9, 0.05, 0.02) * hot * hole * 0.25;`;

export function createEyes(fury: { value: number }): Eyes {
  const group = new Group();
  const turned = { value: new Matrix3() };
  const material = new MeshPhysicalMaterial({
    clearcoat: 1,
    clearcoatRoughness: 0.03,
    envMapIntensity: 1.6,
    roughness: 0.22,
  });
  material.customProgramCacheKey = () => "queen eyes";
  material.onBeforeCompile = (shader: Shader) => {
    Object.assign(shader.uniforms, {
      fury,
      treasureTime: treasureClock,
      turned,
    });
    shader.vertexShader =
      `uniform mat3 turned;\nvarying vec3 vBall;\nvarying vec3 vSee;\nvarying vec3 vWhere;\n${shader.vertexShader}`.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
  vBall = position;
  // Where it is behind the lids: the eye turns, but they do not.
  vWhere = turned * position;
  vSee = (inverse(modelViewMatrix) * vec4(0.0, 0.0, 0.0, 1.0)).xyz - position;`,
      );
    shader.fragmentShader =
      `varying vec3 vBall;\nvarying vec3 vSee;\nvarying vec3 vWhere;\nuniform float fury;\nuniform float treasureTime;\n${shader.fragmentShader}`
        .replace("#include <color_fragment>", drawn)
        .replace(
          "#include <emissivemap_fragment>",
          "#include <emissivemap_fragment>\n  totalEmissiveRadiance += light_;",
        );
  };
  const balls = measured.eyes.map(([x = 0, y = 0, z = 0, r = 0.015]) => {
    const ball = new Mesh(new SphereGeometry(1, 48, 32), material);
    ball.scale.setScalar(r * 0.985);
    ball.position.set(x, y, z);
    group.add(ball);
    return ball;
  });
  return {
    group,
    look(aside, down) {
      turned.value.setFromMatrix4(
        turn.makeRotationFromEuler(euler.set(down, aside, 0, "YXZ")),
      );
      balls.forEach((ball, k) => {
        // Both to the one place, a little way off.
        ball.rotation.set(down, aside + (k === 0 ? -0.022 : 0.022), 0, "YXZ");
      });
    },
  };
}
