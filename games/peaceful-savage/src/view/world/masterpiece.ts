import {
  AdditiveBlending,
  CatmullRomCurve3,
  Group,
  Mesh,
  PlaneGeometry,
  ShaderMaterial,
  Vector3,
} from "three";

import { crackle, energy, ray } from "../fx/energy.ts";
import { createMotes } from "../fx/motes.ts";
import { clock } from "../matter.ts";
import { painted } from "../palette.ts";
import type { Made } from "./hologram.ts";
import { block, drum, ring } from "./shapes.ts";

// Zora's masterpiece: a night she has painted, and it will not lie still. Thick strokes of blue, violet and rose turn round three moons,
// a tree of gold grows up the middle with its roots in the light, and the stars she flicked on with her thumb wink. It comes onto the
// canvas a stroke at a time, and when it is done the colours climb off the edge and go round her easel in the air.
const night = `
varying vec2 vAt; uniform float made; uniform float savageClock;
${crackle}
float brush_(vec2 p) { return n2_(p) * 0.55 + n2_(p * 2.1 + 4.0) * 0.3 + n2_(p * 4.3 + 9.0) * 0.15; }
vec2 round_(vec2 p, vec2 c, float much, float reach) { vec2 d = p - c; float l = length(d); float a = much * exp(-l * l / reach) + 0.12 * savageClock * exp(-l * l / reach) * 0.4; float s = sin(a), k = cos(a); return c + mat2(k, -s, s, k) * d; }
float stem_(vec2 a, vec2 b, vec2 p, float w0, float w1) { vec2 d = b - a; float h = clamp(dot(p - a, d) / dot(d, d), 0.0, 1.0); return smoothstep(0.006, -0.004, length(p - a - d * h) - mix(w0, w1, h)); }
void main() {
  vec2 p = (vAt - 0.5) * vec2(1.3, 1.0); vec2 w = p;
  w = round_(w, vec2(-0.36, 0.2), 4.2, 0.030); w = round_(w, vec2(0.38, 0.26), -4.6, 0.022); w = round_(w, vec2(0.1, 0.02), 1.6, 0.09);
  vec2 q = w + 0.10 * vec2(brush_(w * 5.0 + 3.0), brush_(w * 5.0 + 17.0));
  // Bristles: the strokes run the way the paint was turned.
  float bristle = n2_(vec2(q.x * 7.0 + q.y * 3.0, q.y * 90.0)) * 0.6 + n2_(vec2(q.x * 15.0, q.y * 210.0)) * 0.4;
  float band = brush_(q * vec2(3.0, 9.0));
  vec3 paint = mix(vec3(0.03, 0.03, 0.20), vec3(0.05, 0.22, 0.62), smoothstep(0.3, 0.62, band));
  paint = mix(paint, vec3(0.42, 0.13, 0.66), smoothstep(0.5, 0.72, brush_(q * vec2(4.0, 7.0) + 21.0)));
  paint = mix(paint, vec3(0.95, 0.32, 0.55), smoothstep(0.6, 0.8, brush_(q * 6.0 + 40.0)) * 0.8);
  paint = mix(paint, vec3(0.08, 0.62, 0.66), smoothstep(0.58, 0.78, brush_(q * vec2(5.0, 12.0) + 60.0)) * 0.7);
  for (int k = 0; k < 3; k += 1) {
    vec2 c = k == 0 ? vec2(-0.36, 0.2) : k == 1 ? vec2(0.38, 0.26) : vec2(-0.08, 0.37); float r = k == 0 ? 0.085 : k == 1 ? 0.062 : 0.03;
    float d = length(p - c); paint = mix(paint, vec3(1.0, 0.82, 0.38), exp(-max(0.0, d - r) * 17.0) * 0.75); paint = mix(paint, vec3(1.0, 0.95, 0.76), smoothstep(0.01, -0.01, d - r + 0.012 * bristle));
  }
  // The land, and the tree.
  float hill = -0.3 + 0.06 * sin(p.x * 5.0 + 1.0) + 0.02 * bristle; paint = mix(paint, mix(vec3(0.02, 0.12, 0.16), vec3(0.10, 0.36, 0.30), bristle), smoothstep(0.006, -0.006, p.y - hill));
  vec2 t = p + vec2(0.012 * sin(p.y * 30.0), 0.0); float tree = stem_(vec2(0.02, -0.36), vec2(0.03, -0.02), t, 0.034, 0.018);
  tree = max(tree, stem_(vec2(0.03, -0.05), vec2(-0.13, 0.12), t, 0.016, 0.005)); tree = max(tree, stem_(vec2(0.03, -0.03), vec2(0.17, 0.13), t, 0.016, 0.005));
  tree = max(tree, stem_(vec2(0.03, -0.02), vec2(0.03, 0.2), t, 0.013, 0.004)); tree = max(tree, stem_(vec2(0.02, -0.34), vec2(-0.14, -0.42), t, 0.02, 0.004)); tree = max(tree, stem_(vec2(0.02, -0.34), vec2(0.19, -0.42), t, 0.02, 0.004));
  float crown = smoothstep(0.52, 0.62, brush_(t * 26.0 + 5.0)) * smoothstep(0.23, 0.10, length((t - vec2(0.02, 0.13)) * vec2(0.85, 1.15)));
  float run = 0.75 + 0.35 * sin(p.y * 34.0 - savageClock * 2.2);
  paint = mix(paint, vec3(1.0, 0.70, 0.20) * run, max(tree, crown * 0.9));
  vec2 g = p * 26.0; vec2 cell = floor(g); vec2 off = vec2(h2_(cell), h2_(cell + 7.0)) - 0.5; float star = step(0.8, h2_(cell + 3.0)) * smoothstep(0.16, 0.0, length(fract(g) - 0.5 - off * 0.6)) * step(hill, p.y);
  paint += vec3(1.0, 0.95, 0.8) * star * (0.5 + 0.5 * sin(savageClock * (1.0 + h2_(cell) * 3.0) + h2_(cell) * 40.0)) * (1.0 - tree);
  // Raised paint catches the light.
  float high = bristle * 0.6 + band * 0.4; paint *= 0.82 + 0.5 * clamp(0.5 + (high - 0.5) * 1.3 + (dFdx(high) - dFdy(high)) * 3.0, 0.0, 1.0);
  // What is not painted yet is canvas.
  float when = brush_(vec2(q.x * 2.2, q.y * 13.0) + 80.0) * 0.55 + 0.45 * (0.5 - p.y * 0.9);
  float on = smoothstep(-0.02, 0.03, made * 1.25 - when); float weave = 0.9 + 0.1 * sin(vAt.x * 620.0) * sin(vAt.y * 480.0);
  gl_FragColor = vec4(mix(vec3(0.62, 0.57, 0.48) * weave, paint, on), 1.0);
  #include <colorspace_fragment>
}`;

const board = { high: 0.86, middle: 1.42, wide: 1.12 } as const;

export function masterpiece(): Made {
  const group = new Group();
  // The easel stands at the meadow's east edge and faces in, toward the meadow.
  group.rotation.y = -Math.PI / 2;
  const tone = { value: 1 };
  const wood = painted(tone, { color: "#8a5630", stuff: "wood" });
  const gilt = painted(tone, { color: "#d8a13c", stuff: "brass" });
  const canvas = painted(tone, { color: "#d9cdb4", stuff: "linen" });
  const made = { value: 0 };
  const picture = new Mesh(
    new PlaneGeometry(board.wide - 0.08, board.high - 0.08),
    new ShaderMaterial({
      fragmentShader: night,
      uniforms: { made, savageClock: clock },
      vertexShader:
        "varying vec2 vAt; void main() { vAt = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    }),
  );
  picture.position.set(0, 0, 0.032);
  const stood = new Group();
  stood.position.set(0, board.middle, 0);
  stood.rotation.x = -0.1;
  const [x, y] = [board.wide / 2, board.high / 2];
  stood.add(
    block(canvas, [board.wide - 0.03, board.high - 0.03, 0.04], [0, 0, 0]),
    picture,
    // A gilded frame, with a boss at each corner.
    block(gilt, [board.wide + 0.08, 0.06, 0.07], [0, y, 0.012]),
    block(gilt, [board.wide + 0.08, 0.06, 0.07], [0, -y, 0.012]),
    block(gilt, [0.06, board.high + 0.08, 0.07], [x, 0, 0.012]),
    block(gilt, [0.06, board.high + 0.08, 0.07], [-x, 0, 0.012]),
    ...[
      [x, y],
      [-x, y],
      [x, -y],
      [-x, -y],
    ].map(([a = 0, b = 0]) => {
      const boss = ring(gilt, 0.045, 0.02, [a, b, 0.045]);
      return boss;
    }),
    // The ledge it stands on, with her brushes in a pot.
    block(wood, [board.wide + 0.24, 0.05, 0.14], [0, -y - 0.055, 0.05]),
  );
  const leg = (
    from: readonly [number, number, number],
    to: readonly [number, number, number],
  ): Mesh => {
    const a = new Vector3(...from);
    const b = new Vector3(...to);
    const made_ = drum(wood, 0.023, a.distanceTo(b), [0, 0, 0]);
    made_.position.copy(a.clone().lerp(b, 0.5));
    made_.quaternion.setFromUnitVectors(
      new Vector3(0, 1, 0),
      a.clone().sub(b).normalize(),
    );
    return made_;
  };
  group.add(
    stood,
    leg([-0.1, 2.06, -0.12], [-0.5, 0, 0.16]),
    leg([0.1, 2.06, -0.12], [0.5, 0, 0.16]),
    leg([0, 2.02, -0.14], [0, 0, -0.72]),
    leg([-0.33, 0.62, 0.02], [0.33, 0.62, 0.02]),
  );
  // The colours that climb off the canvas and go round.
  const ways = (
    [
      ["#ff5f9e", "#ffbf4a", 0],
      ["#38cfff", "#8d6bff", 2.1],
      ["#ffd25a", "#4fe0b0", 4.2],
    ] as const
  ).map(([edge, far, off], k) => {
    const points = new CatmullRomCurve3(
      Array.from({ length: 26 }, (_, at) => {
        const t = at / 25;
        const a = off + t * Math.PI * 3.1;
        const r = 0.5 + 0.42 * Math.sin(Math.PI * t) + 0.1 * k;
        return new Vector3(
          Math.sin(a) * r,
          0.95 + t * 1.55 + 0.1 * Math.sin(a * 2 + k),
          0.1 + Math.cos(a) * r * 0.9,
        );
      }),
    ).getPoints(150);
    const light = energy({ edge, far, power: 0.85, pulses: 3, speed: 0.55 });
    const line = new Mesh(ray(points, 0.0075 + k * 0.001), light);
    line.frustumCulled = false;
    group.add(line);
    return { light, line };
  });
  const dust = createMotes({
    colours: ["#ff8fbf", "#ffd98a", "#8fe3ff", "#c9a2ff", "#8ff0c4"],
    count: 220,
    flow: "rise",
    high: 1.9,
    seed: 401,
    size: 0.045,
    wide: 0.95,
  });
  dust.points.position.y = 0.7;
  const halo = new Mesh(
    new PlaneGeometry(2.4, 2.1),
    new ShaderMaterial({
      blending: AdditiveBlending,
      depthWrite: false,
      fragmentShader: `varying vec2 vAt; uniform float made; uniform float savageClock;
void main() { vec2 p = (vAt - 0.5) * 2.0; float d = length(p); float a = atan(p.y, p.x); float beams = 0.55 + 0.45 * sin(a * 9.0 + savageClock * 0.4) * sin(a * 5.0 - savageClock * 0.3);
  vec3 tint = 0.5 + 0.5 * cos(a + savageClock * 0.3 + vec3(0.0, 2.1, 4.2)); gl_FragColor = vec4(tint * beams * pow(max(0.0, 1.0 - d), 1.8) * 0.5 * made, 1.0); }`,
      transparent: true,
      uniforms: { made, savageClock: clock },
      vertexShader:
        "varying vec2 vAt; void main() { vAt = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    }),
  );
  halo.position.set(0, board.middle, -0.08);
  group.add(dust.points, halo);
  return {
    group,
    show(much) {
      group.visible = much > 0;
      made.value = Math.min(1, much);
      const climbs = Math.max(0, (much - 0.55) / 0.45);
      for (const { light, line } of ways) {
        line.visible = climbs > 0;
        light.uniforms.drawn.value = climbs;
      }
      dust.show(climbs);
    },
  };
}
