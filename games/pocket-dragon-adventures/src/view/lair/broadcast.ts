import {
  Color,
  DirectionalLight,
  HalfFloatType,
  HemisphereLight,
  Mesh,
  PerspectiveCamera,
  PlaneGeometry,
  PointLight,
  Scene,
  ShaderMaterial,
  Vector3,
  type WebGLRenderer,
  WebGLRenderTarget,
} from "three";

import { lineAt, mantra } from "../../script/mantra.ts";
import type { Defu, Mood } from "./defu.ts";

// Defu's broadcast: she stands before a poster of her own sun, a camera on her, and recites. What the camera sees goes to every screen on the
// floor (`screens.ts`). She is the same Defu who waits at the top; while the dragon is on the floors below, this is where she is.
export interface Broadcast {
  readonly picture: WebGLRenderTarget;
  // Moves her on; `into` is where in her mantra she is (thousandths of a second).
  update(defu: Defu, into: number, time: number, dt: number): void;
  // Films her, if there is anything new to film. Called as a screen is drawn.
  film(renderer: WebGLRenderer, from: Scene): void;
}

const backdrop = `
varying vec2 vUv; uniform float clock; uniform float rage;
float bit(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 45758.5); }
float soft(vec2 p) { vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(bit(i), bit(i + vec2(1.0, 0.0)), f.x), mix(bit(i + vec2(0.0, 1.0)), bit(i + vec2(1.0, 1.0)), f.x), f.y); }
void main() {
  vec2 p = (vUv - 0.5) * vec2(2.78, 1.56);
  float r = length(p); float a = atan(p.y, p.x);
  float ray = smoothstep(-0.06, 0.06, sin(a * 12.0 + clock * 0.25));
  vec3 cold = mix(vec3(0.05, 0.02, 0.16), vec3(0.03, 0.30, 0.36), ray);
  vec3 hot = mix(vec3(0.20, 0.01, 0.05), vec3(0.85, 0.16, 0.03), ray);
  vec3 colour = mix(cold, hot, rage) * (0.62 - 0.30 * r);
  // Her sun, and the ring of eggs going into it.
  float edge = 0.27 + 0.006 * sin(a * 30.0 + clock * 3.0);
  float boil = soft(p * 14.0 + clock * 0.4) * 0.6 + soft(p * 34.0 - clock * 0.6) * 0.4;
  colour = mix(colour, mix(vec3(1.0, 0.36, 0.10), vec3(1.0, 0.80, 0.32), boil) * 0.62, 1.0 - smoothstep(edge - 0.008, edge, r));
  colour += vec3(1.0, 0.4, 0.15) * exp(-max(0.0, r - edge) * 9.0) * 0.16;
  float turn = a / 6.28318 * 9.0 + clock * 0.35;
  vec2 q = vec2((fract(turn) - 0.5) * 6.28318 * 0.40 / 9.0, r - 0.40 + 0.05 * fract(clock * 0.2));
  float egg = length(q * vec2(1.0, 0.78 + 1.6 * q.y));
  colour = mix(colour, 0.16 + 0.42 * (0.5 + 0.5 * cos(vec3(0.0, 2.1, 4.2) + floor(turn) * 1.7)), 1.0 - smoothstep(0.030, 0.034, egg));
  // Flames climb it when she is angry.
  float up = (vUv.y - 0.2) * 2.3 + 0.5 * soft(vec2(vUv.x * 9.0, vUv.y * 4.0 - clock * 2.4)) + 0.25 * soft(vec2(vUv.x * 23.0, vUv.y * 9.0 - clock * 4.0));
  colour += vec3(1.0, 0.38, 0.05) * rage * smoothstep(0.95, 0.35, up) * 0.6;
  // Printed on it in dots.
  vec2 cell = fract(vUv * vec2(278.0, 156.0)) - 0.5;
  colour *= 0.80 + 0.35 * smoothstep(0.62, 0.20, length(cell));
  gl_FragColor = vec4(colour, 1.0);
}`;

interface Shot {
  readonly mood: Mood;
  // Where the camera is, what it looks at, how far it leans, and how long her line takes to say (seconds).
  readonly eye: readonly [number, number, number];
  readonly look: readonly [number, number, number];
  readonly roll: number;
  readonly says: number;
  readonly rage: number;
}
const shots: readonly Shot[] = [
  {
    eye: [-0.32, 1.5, 2.15],
    look: [0.05, 1.5, 0],
    mood: "commanding",
    rage: 0,
    roll: 0,
    says: 2.2,
  },
  {
    eye: [0.34, 1.6, 1.25],
    look: [0, 1.7, 0],
    mood: "calm",
    rage: 0,
    roll: 0.05,
    says: 1.9,
  },
  {
    eye: [0, 1.68, 0.92],
    look: [0, 1.76, 0],
    mood: "stamping",
    rage: 0.35,
    roll: 0,
    says: 1.1,
  },
  {
    eye: [0.2, 1.1, 2.5],
    look: [0, 1.62, 0],
    mood: "calling",
    rage: 0.45,
    roll: -0.06,
    says: 1.5,
  },
  {
    eye: [-0.3, 1.12, 1.75],
    look: [0, 1.62, 0],
    mood: "raging",
    rage: 1,
    roll: 0.12,
    says: 1.9,
  },
];
const laugh: Shot = {
  eye: [0, 1.4, 2.3],
  look: [0, 1.55, 0],
  mood: "laughing",
  rage: 0.6,
  roll: 0,
  says: 0,
};
const lastSaid = mantra[mantra.length - 1]?.at ?? 0;
const between = 1 / 24;

export function createBroadcast(): Broadcast {
  const set = new Scene();
  set.background = new Color("#05030a");
  const look = { clock: { value: 0 }, rage: { value: 0 } };
  const wall = new Mesh(
    new PlaneGeometry(10, 5.6),
    new ShaderMaterial({
      fragmentShader: backdrop,
      uniforms: look,
      vertexShader:
        "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    }),
  );
  wall.position.set(0, 1.78, -1.9);
  const key = new DirectionalLight("#ffe2c4", 2.6);
  key.position.set(1.4, 2.6, 2.4);
  const rim = new DirectionalLight("#5ff0ff", 3);
  rim.position.set(-1.8, 2.2, -1.6);
  const foot = new PointLight("#ff3fa8", 3, 4);
  foot.position.set(0, 0.7, 1.1);
  set.add(wall, key, rim, foot, new HemisphereLight("#b8c8ff", "#3a1030", 0.7));
  const camera = new PerspectiveCamera(33, 16 / 9, 0.1, 12);
  const picture = new WebGLRenderTarget(640, 360, {
    samples: 2,
    type: HalfFloatType,
  });
  const lens = new Vector3();
  let filmed = Number.NEGATIVE_INFINITY;
  let now = 0;
  return {
    film(renderer, from) {
      if (now - filmed < between && now >= filmed) return;
      filmed = now;
      set.environment = from.environment;
      set.environmentIntensity = 0.3;
      const was = renderer.getRenderTarget();
      const shadows = renderer.shadowMap.autoUpdate;
      renderer.shadowMap.autoUpdate = false;
      renderer.setRenderTarget(picture);
      renderer.clear();
      renderer.render(set, camera);
      renderer.setRenderTarget(was);
      renderer.shadowMap.autoUpdate = shadows;
    },
    picture,
    update(defu, into, time, dt) {
      now = time;
      if (defu.group.parent !== set) set.add(defu.group);
      const line = lineAt(into);
      const since = (into - (mantra[line]?.at ?? 0)) / 1_000;
      const over = line === mantra.length - 1 && into - lastSaid > 3_000;
      const shot = line < 0 || over ? laugh : (shots[line] ?? laugh);
      look.clock.value = time;
      look.rage.value += (shot.rage - look.rage.value) * Math.min(1, dt * 7);
      // Slowly in on her as she speaks.
      const [x, y, z] = shot.eye;
      camera.position.set(x, y, z - 0.05 * Math.min(4, since));
      camera.lookAt(lens.set(...shot.look));
      camera.rotateZ(shot.roll);
      foot.intensity = 2.4 + shot.rage * 5;
      foot.color.set(shot.rage > 0.5 ? "#ff6a1e" : "#ff3fa8");
      defu.group.visible = true;
      defu.group.position.set(0, 0, 0);
      defu.group.scale.setScalar(1);
      defu.group.rotation.set(0, 0, 0);
      defu.update(
        time,
        dt,
        shot.mood,
        since < shot.says,
        shot.mood === "calling" ? undefined : lens.copy(camera.position),
      );
    },
  };
}
