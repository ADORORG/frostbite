import {
  AdditiveBlending,
  CylinderGeometry,
  DoubleSide,
  Group,
  Mesh,
  PlaneGeometry,
  PointLight,
  ShaderMaterial,
  Vector3,
} from "three";

import { createAir } from "../air.ts";
import { createSpring } from "./bulge.ts";
import {
  createBars,
  createBody,
  createLightning,
  faceOf,
  signWheel,
} from "./holo-parts.ts";

// The symbol the player is on, over them before the Fate Gate, as big as a house and alive: a solid body of light with fire eating at its
// edges, beating like a heart, inside a hypercube (a four-dimensional cube, turned in four dimensions and cast down into three, so its
// inner cube swallows the outer and turns inside out); lightning crawls over it and strikes the floor, sparks stream up into it from a
// wheel of signs round the player's feet, and its light falls on them. It opens out of the device they hold up, overshooting and settling.
// Moving to another symbol tears it across, heaves it out on a spring and throws sparks; when fate is asked it goes from blue to fire,
// swells, and bursts.

const cyan = "#7ff0ff";
// The hypercube's sixteen corners, and its thirty-two edges (corners that differ in one coordinate).
const corners = Array.from({ length: 16 }, (_, n) =>
  [0, 1, 2, 3].map((bit) => ((n >> bit) & 1) * 2 - 1),
);
const edges: (readonly [number, number])[] = [];
for (let a = 0; a < 16; a += 1)
  for (let bit = 0; bit < 4; bit += 1) {
    const b = a ^ (1 << bit);
    if (a < b) edges.push([a, b]);
  }

// A corner turned in the x-w and y-z planes (and z-w more slowly), and cast into three dimensions from w.
export function cast(
  corner: readonly number[],
  turn: number,
): readonly [number, number, number] {
  const [x = 0, y = 0, z = 0, w = 0] = corner;
  const [c1, s1] = [Math.cos(turn), Math.sin(turn)];
  const [c2, s2] = [Math.cos(turn * 0.7), Math.sin(turn * 0.7)];
  const x1 = x * c1 - w * s1;
  const w1 = x * s1 + w * c1;
  const y1 = y * c2 - z * s2;
  const z1 = y * s2 + z * c2;
  const z2 = z1 * Math.cos(turn * 0.4) - w1 * Math.sin(turn * 0.4);
  const w2 = z1 * Math.sin(turn * 0.4) + w1 * Math.cos(turn * 0.4);
  const scale = 1 / (2.6 - w2);
  return [x1 * scale, y1 * scale, z2 * scale];
}

export interface HoloMoment {
  // The symbol shown; how far it has opened out (0 gone, 1 open); how far it has swelled as fate is asked, and how far it has burst
  // (each 0 to 1).
  readonly symbol: number;
  readonly shown: number;
  readonly swell: number;
  readonly burst: number;
}

export interface Hologram {
  readonly group: Group;
  // Its light, which stays in the scene by itself (as the spark's does).
  readonly light: PointLight;
  // Shows the hologram at (x, y, z), its beam opening out of the device held up beneath it.
  update(
    time: number,
    now: HoloMoment,
    at: readonly [number, number, number],
    // How high up what it comes out of is.
    foot: number,
  ): void;
}

// Opening out with a little overshoot.
const outBack = (t: number): number => {
  const f = Math.max(0, Math.min(1, t)) - 1;
  return 1 + 2.7 * f ** 3 + 1.7 * f ** 2;
};
// A heart's beat: twice close together, then a rest.
const beat = (time: number): number => {
  const t = (time * 1.05) % 1;
  return (
    Math.exp(-((t - 0.1) ** 2) / 0.0022) +
    0.6 * Math.exp(-((t - 0.3) ** 2) / 0.003)
  );
};

const bolts = 9;

interface Rays {
  readonly shown: { value: number };
  readonly time: { value: number };
  readonly [name: string]: { value: number };
}

function beamOf(uniforms: Rays): Mesh<CylinderGeometry, ShaderMaterial> {
  return new Mesh(
    new CylinderGeometry(1, 0.03, 1, 40, 1, true).translate(0, 0.5, 0),
    new ShaderMaterial({
      blending: AdditiveBlending,
      depthWrite: false,
      fragmentShader: /* glsl */ `
        varying vec2 at; uniform float time; uniform float shown;
        float h(vec2 p) { return fract(sin(dot(p, vec2(12.98, 78.23))) * 43758.5); }
        float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1.0, 0.0)), f.x), mix(h(i + vec2(0.0, 1.0)), h(i + vec2(1.0, 1.0)), f.x), f.y); }
        void main() {
          float streaks = pow(n(vec2(at.x * 60.0, at.y * 2.0 - time * 1.8)), 3.0) + 0.25 * n(vec2(at.x * 24.0, at.y * 5.0 - time * 3.0));
          float fade = pow(max(0.0, 1.0 - at.y), 1.2) * smoothstep(0.0, 0.05, at.y) + 0.08;
          gl_FragColor = vec4(vec3(0.35, 0.9, 1.0) * streaks * fade * shown * 0.85, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      side: DoubleSide,
      transparent: true,
      uniforms,
      vertexShader:
        "varying vec2 at; void main() { at = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    }),
  );
}

// The dark it hangs in: a soft round shade behind it, so it is made out against bright timber and gold.
function shadeOf(uniforms: Rays): Mesh<PlaneGeometry, ShaderMaterial> {
  const made = new Mesh(
    new PlaneGeometry(1, 1),
    new ShaderMaterial({
      depthWrite: false,
      fragmentShader: `varying vec2 at; uniform float shown;
        void main() { float far = length(at - 0.5) * 2.0; gl_FragColor = vec4(0.004, 0.012, 0.022, (1.0 - smoothstep(0.35, 1.0, far)) * 0.86 * shown); }`,
      transparent: true,
      uniforms,
      vertexShader:
        "varying vec2 at; void main() { at = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    }),
  );
  made.renderOrder = -1;
  return made;
}

export function createHologram(): Hologram {
  const group = new Group();
  const body = createBody();
  const cube = createBars(edges.length, cyan);
  const lightning = createLightning(bolts, "#c8f6ff");
  const wheel = signWheel(cyan);
  const rays = { shown: { value: 1 }, time: { value: 0 } };
  const beam = beamOf(rays);
  const shade = shadeOf(rays);
  group.add(shade);
  const air = createAir(260, true);
  const glow = new PointLight(cyan, 0, 34, 1.4);
  group.add(body.mesh, cube.mesh, lightning.mesh, wheel, beam, air.points);
  let last = -1;
  let changed = -9;
  let then = -1;
  let owed = 0;
  const bulge = createSpring(120, 9);
  const from = new Vector3();
  const to = new Vector3();
  const middle = new Vector3();
  const spots = corners.map(() => new Vector3());
  return {
    group,
    light: glow,
    update(time, { burst, shown, swell, symbol }, [x, y, z], foot) {
      group.visible = shown > 0;
      if (!group.visible) glow.intensity = 0;
      const dt = then < 0 ? 0 : Math.max(0, Math.min(0.1, time - then));
      then = time;
      if (!group.visible) return;
      middle.set(x, y, z);
      if (symbol !== last) {
        if (last >= 0) {
          bulge.kick(17);
          air.puff("spark", [x, y, z + 1], [0, 1.5, 2], 46, 6, "#9ff6ff");
        }
        last = symbol;
        changed = time;
        body.uniforms.uFace.value = faceOf(symbol);
      }
      const glitch = Math.max(0, 1 - (time - changed) / 0.35);
      const pop = bulge.to(0, dt);
      const thump = beat(time) * 0.05 * (1 - swell);
      const size =
        (0.02 + 0.98 * outBack(shown)) *
        (1 + 0.42 * pop + 0.45 * swell + thump) *
        (1 + burst * 1.5);
      const there = Math.min(1, shown * 1.5) * (1 - burst);
      const { uniforms } = body;
      uniforms.uTime.value = time;
      uniforms.uGlitch.value = glitch;
      uniforms.uHeat.value = Math.min(1, swell + Math.max(0, pop) * 0.35);
      uniforms.uShown.value = there * (1 + thump * 6);
      body.mesh.position.copy(middle);
      body.mesh.rotation.set(
        0.05 * Math.sin(time * 0.7),
        0.3 * Math.sin(time * 0.55) + glitch * 0.4,
        0,
      );
      body.mesh.scale.set(
        7.4 * size,
        7.4 * size,
        7.4 * size * (1 + 1.4 * Math.max(-0.3, pop) + swell),
      );
      const turn = time * 0.55 + glitch * 3;
      corners.forEach((corner, n) => {
        const [cx, cy, cz] = cast(corner, turn);
        spots[n]?.set(
          x + cx * 5.4 * size,
          y + cy * 5.4 * size,
          z + cz * 5.4 * size,
        );
      });
      edges.forEach(([a, b], n) => {
        cube.lay(
          n,
          spots[a] ?? middle,
          spots[b] ?? middle,
          0.028 + 0.02 * thump * 10,
        );
      });
      cube.done();
      cube.mesh.material.opacity = 0.75 * there * (1 - glitch * 0.5);
      // Lightning: some of it over the body from corner to corner, some down to the wheel, each jumping fourteen times a second.
      const jump = Math.floor(time * 14);
      for (let n = 0; n < bolts; n += 1) {
        const live =
          Math.sin(jump * 1.7 + n * 2.9) > (n < 6 ? 0.1 : -0.2) - swell;
        from.copy(spots[(jump + n * 5) % 16] ?? middle);
        if (n < 6) to.copy(spots[(jump * 3 + n * 7 + 3) % 16] ?? middle);
        else {
          const a = jump * 0.9 + n * 2.1;
          to.set(x + Math.cos(a) * 3.1, 0.2, z + Math.sin(a) * 3.1);
        }
        lightning.strike(
          n,
          from,
          live ? to : from,
          1.7,
          jump * 13 + n * 31,
          live ? 0.07 : 0,
        );
      }
      lightning.done();
      lightning.mesh.material.opacity =
        there * (0.65 + 0.35 * Math.sin(time * 90));
      wheel.position.set(x, 0.16, z);
      wheel.rotation.z = time * 0.22;
      wheel.scale.setScalar(8.2 * Math.min(1, shown * 1.4) * (1 + thump));
      wheel.material.opacity = 0.75 * there;
      beam.position.set(x, foot, z);
      beam.scale.set(3.6 * size, Math.max(0.1, y + 0.6 - foot), 3.6 * size);
      shade.position.set(x, y + 0.2, z - 2.4);
      shade.scale.setScalar(12.5 * Math.min(1, size));
      rays.shown.value = there;
      rays.time.value = time;
      // Sparks stream up into it from the wheel.
      owed += dt * 34 * there;
      while (owed > 1) {
        owed -= 1;
        const a = time * 37 + owed * 11;
        air.puff(
          "ember",
          [x + Math.cos(a) * 3.2, 0.3, z + Math.sin(a) * 3.2],
          [-Math.cos(a) * 0.9, 3.4, -Math.sin(a) * 0.9],
          1,
          0.5,
          swell > 0.2 ? "#ff9a3a" : cyan,
        );
      }
      if (burst > 0 && burst < 0.12)
        air.puff("spark", [x, y, z], [0, 2, 6], 40, 13, "#ffd28a");
      air.update(dt);
      glow.position.set(x, y - 2.4, z + 2.6);
      glow.color.set(swell > 0.3 ? "#ffab5a" : cyan);
      glow.intensity =
        (17 + 60 * thump + 60 * swell) *
        there *
        (1 + 0.2 * Math.sin(time * 31) * glitch);
    },
  };
}
