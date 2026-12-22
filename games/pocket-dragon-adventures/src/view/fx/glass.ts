import { Mesh, PlaneGeometry, ShaderMaterial, Vector2 } from "three";

import { ease } from "../beast/stance.ts";

// The screen itself, as if it were a pane of glass between a dragon and whoever is watching: where its paws land they leave their prints,
// which smear as they slide off; its breath mists it; and its tongue goes up it, wiping the mist and leaving it streaked and running.
export interface Glass {
  readonly mesh: Mesh;
  // `q` seconds into the visit; where its paws and its mouth are on the picture (-1 to 1 each way), and how wide it is against
  // its height.
  update(
    q: number,
    paws: readonly [Vector2, Vector2],
    mouth: Vector2,
    aspect: number,
  ): void;
}

const vertexShader = `
varying vec2 vAt;
void main() {
  vAt = position.xy;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

const fragmentShader = `
varying vec2 vAt;
uniform float aspect;
uniform float seconds;
uniform vec3 pawA;
uniform vec3 pawB;
uniform vec3 mist;
uniform vec4 lick;
uniform float slid;
uniform float grown;
uniform vec4 tongue;
uniform float size;
float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 45758.5); }
float noise(vec2 p) {
  vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
float bean(vec2 p, vec2 at, vec2 r) { return 1.0 - smoothstep(0.82, 1.0, length((p - at) / r)); }
// One paw: a broad pad and four toes.
float pads(vec2 p) {
  float pad = bean(p, vec2(0.0, -0.02), vec2(0.088, 0.066)) * (1.0 - bean(p, vec2(0.0, -0.085), vec2(0.03, 0.03)));
  float toes = max(max(bean(p, vec2(-0.094, 0.052), vec2(0.028, 0.036)), bean(p, vec2(-0.036, 0.098), vec2(0.029, 0.039))),
    max(bean(p, vec2(0.036, 0.098), vec2(0.029, 0.039)), bean(p, vec2(0.094, 0.052), vec2(0.028, 0.036))));
  return max(pad, toes);
}
// Its print, smeared down the glass as far as it has slid.
float print(vec2 p, float turn) {
  p /= size;
  float c = cos(turn), s = sin(turn);
  float most = 0.0;
  for (int k = 0; k < 16; k += 1) {
    float down = slid * float(k) / 15.0 * 0.3;
    vec2 at = p - vec2(0.0, down);
    at = vec2(c * at.x - s * at.y, s * at.x + c * at.y);
    most = max(most, pads(at) * (1.0 - 2.2 * down));
  }
  return most;
}
void main() {
  // Everything is measured against how large he stands in the picture.
  vec2 p = vec2(vAt.x * aspect, vAt.y) / grown;
  vec3 colour = vec3(0.86, 0.92, 0.97);
  float grain = noise(p * 95.0) * 0.5 + noise(p * 31.0) * 0.5;
  // Breath: soft-edged, beaded.
  vec2 at = p - mist.xy;
  float cloud = mist.z * (1.0 - smoothstep(0.06, 0.46 + 0.12 * noise(p * 5.0), length(at * vec2(0.8, 1.3))));
  cloud *= 0.62 + 0.38 * grain;
  // The lick: a broad wet stripe from the bottom to wherever the tongue has got to.
  float along = (p.y - lick.y) / max(0.001, lick.z - lick.y);
  float mid = lick.x + 0.03 * sin(p.y * 6.0);
  float wide = 0.13 * (0.75 + 0.35 * sin(clamp(along, 0.0, 1.0) * 3.0)) + 0.012 * noise(vec2(p.y * 14.0, 2.0));
  float across = (p.x - mid) / wide;
  float wet = lick.w * (1.0 - smoothstep(0.86, 1.02, abs(across))) * smoothstep(-0.05, 0.02, p.y - lick.y) * (1.0 - smoothstep(-0.02, 0.03, p.y - lick.z));
  float streaks = noise(vec2(across * 11.0, p.y * 2.2)) * 0.6 + noise(vec2(across * 27.0, p.y * 3.1 + 7.0)) * 0.4;
  float lip = smoothstep(0.70, 0.93, abs(across)) * wet;
  float gleam = smoothstep(0.62, 0.80, streaks) * wet;
  // Drops let go of its edges and run.
  float drops = 0.0;
  for (int k = 0; k < 5; k += 1) {
    float n = float(k);
    float born = lick.w * smoothstep(0.0, 1.0, lick.w);
    vec2 drop = vec2(mid + wide * (hash(vec2(n, 3.0)) * 1.8 - 0.9), mix(lick.y, lick.z, 0.25 + 0.7 * hash(vec2(n, 9.0))));
    float fall = max(0.0, seconds - 0.25 * n) * (0.07 + 0.11 * hash(vec2(n, 5.0)));
    drop.y -= fall;
    vec2 off = p - drop;
    drops = max(drops, born * step(0.0, seconds - 0.25 * n) * (1.0 - smoothstep(0.6, 1.0, length(off / vec2(0.011, 0.017)))));
    drops = max(drops, born * 0.35 * step(0.0, off.y) * step(off.y, fall) * (1.0 - smoothstep(0.3, 1.0, abs(off.x) / 0.007)));
  }
  float a = pawA.z * print(p - pawA.xy, 0.12);
  float b = pawB.z * print(p - pawB.xy, -0.12);
  float prints = max(a, b) * (0.62 + 0.38 * grain);
  cloud *= (1.0 - 0.94 * wet) * (1.0 - 0.8 * max(a, b));
  // Pressed flat, a pad is pale with a brighter edge; sliding, it leaves only a greasy smear.
  float smear = smoothstep(0.0, 0.25, slid);
  float edge = prints * (1.0 - smoothstep(0.55, 0.95, max(a, b)));
  float marks = mix(0.24 * prints + 0.5 * edge, 0.2 * prints * (0.35 + 0.65 * noise(vec2(p.x * 80.0, p.y * 4.0))), smear);
  float alpha = max(max(0.42 * cloud, marks), max(0.07 * wet + 0.16 * lip * (0.4 + 0.6 * streaks) + 0.34 * gleam, 0.55 * drops));
  colour = mix(colour, vec3(1.0), max(gleam, max(lip, drops)));
  // The tongue itself, pressed flat to the glass from his mouth to its tip: pale where it is squashed, a groove down its middle.
  if (tongue.w > 0.0) {
    float tall = max(0.02, tongue.z - tongue.y);
    float t = (p.y - tongue.y) / tall;
    float sway = tongue.x + 0.03 * sin(p.y * 6.0) * smoothstep(0.0, 0.5, t);
    float wideness = 0.125 * (0.72 + 0.34 * smoothstep(0.0, 0.7, t)) * tongue.w;
    float tip = tongue.z - wideness;
    float root = min(tip, tongue.y + wideness * 0.8);
    float d = p.y > tip ? length(vec2(p.x - sway, p.y - tip)) : p.y < root ? length(vec2(p.x - sway, (p.y - root) * 1.2)) : abs(p.x - sway);
    // It comes up out of the dark of the mouth.
    float body = (1.0 - smoothstep(wideness - 0.006, wideness, d)) * smoothstep(-0.02, 0.05, p.y - tongue.y);
    float k = d / wideness;
    float groove = 1.0 - smoothstep(0.0, 0.05, abs(p.x - sway) / wideness * 0.35) * 0.9;
    float buds = noise(p * 120.0) * 0.6 + noise(p * 60.0) * 0.4;
    vec3 pink = mix(vec3(0.86, 0.22, 0.30), vec3(1.0, 0.52, 0.56), smoothstep(0.35, 0.95, k) * 0.75 + 0.25 * smoothstep(0.4, 1.0, t));
    pink *= (0.86 + 0.2 * buds) * (1.0 - 0.4 * groove * smoothstep(0.05, 0.3, t)) * (0.16 + 0.84 * smoothstep(0.0, 0.17, p.y - tongue.y));
    pink += vec3(0.5) * smoothstep(0.80, 0.90, noise(vec2(p.x * 26.0, p.y * 9.0 - seconds * 2.0))) * smoothstep(0.2, 0.7, t);
    colour = mix(colour, pink, body);
    alpha = mix(alpha, 0.97, body);
  }
  if (alpha < 0.003) discard;
  gl_FragColor = vec4(colour, alpha);
}`;

// When each paw lands, from when to when it licks, and when it gets down (seconds).
export interface Visit {
  readonly paws: readonly [number, number];
  readonly lick: readonly [number, number];
  readonly off: number;
}

// How far apart his paws land on a wide screen (against half its height).
const pawsApart = 0.92;

// `keeps`: how much of the prints is left on it for good.
export function createGlass(beats: Visit, keeps = 0.25): Glass {
  const uniforms = {
    aspect: { value: 1 },
    grown: { value: 1 },
    lick: { value: [0, -0.7, -0.7, 0] },
    mist: { value: [0, 0, 0] },
    pawA: { value: [0, 0, 0] },
    pawB: { value: [0, 0, 0] },
    seconds: { value: 0 },
    size: { value: 1.9 },
    slid: { value: 0 },
    tongue: { value: [0, 0, 0, 0] },
  };
  const mesh = new Mesh(
    new PlaneGeometry(2, 2),
    new ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      fragmentShader,
      transparent: true,
      uniforms,
      vertexShader,
    }),
  );
  mesh.frustumCulled = false;
  mesh.renderOrder = 60;
  mesh.visible = false;
  const kept = [new Vector2(), new Vector2()] as const;
  const breath = new Vector2();
  return {
    mesh,
    update(q, paws, mouth, aspect) {
      mesh.visible = q > beats.paws[0] - 0.05;
      if (!mesh.visible) return;
      uniforms.aspect.value = aspect;
      const [from, to] = beats.lick;
      const slide = ease((q - to - 0.12) / 0.42);
      uniforms.slid.value = slide;
      // His paws are this far apart on a wide screen; closer together, he is smaller.
      const wide = Math.hypot(
        (kept[0].x - kept[1].x) * aspect,
        kept[0].y - kept[1].y,
      );
      const grown = Math.max(0.35, Math.min(1.4, wide / pawsApart));
      uniforms.grown.value = grown;
      // They stay where they landed, and fade slowly once he has gone.
      const left = 1 - (1 - keeps) * ease((q - beats.off) / 1.4);
      [uniforms.pawA, uniforms.pawB].forEach((paw, k) => {
        const since = q - (beats.paws[k] ?? 0);
        const here = paws[k];
        if (since < 0.12 && here !== undefined) kept[k]?.copy(here);
        const at = kept[k] ?? breath;
        paw.value = [
          (at.x * aspect) / grown,
          at.y / grown,
          since < 0 ? 0 : Math.min(1, since / 0.06) * left,
        ];
      });
      if (q < from) breath.copy(mouth);
      const at = new Vector2(breath.x * aspect, breath.y).divideScalar(grown);
      const now = new Vector2(mouth.x * aspect, mouth.y).divideScalar(grown);
      const puffs = 0.5 + 0.5 * Math.sin((q - beats.paws[1]) * 5.2 - 1.2);
      const misted =
        ease((q - beats.paws[1] - 0.15) / 0.5) *
        (0.45 + 0.55 * (q < from ? puffs : 0.75)) *
        (1 - ease((q - to) / 1.6));
      uniforms.mist.value = [at.x, at.y, misted];
      const licked = ease((q - from - 0.1) / (to - from - 0.2));
      uniforms.lick.value = [
        at.x,
        at.y - 0.42,
        at.y - 0.42 + 1.15 * licked,
        q < from + 0.1
          ? 0
          : 1 - (0.85 + 0.15 * (1 - 4 * keeps)) * ease((q - to - 0.5) / 1.8),
      ];
      // It goes up with the lick and slips back in at the top of it.
      const tip = at.y - 0.3 + 1.03 * licked;
      const back = ease((q - to + 0.06) / 0.14);
      const out = ease((q - from + 0.08) / 0.16);
      uniforms.tongue.value = [
        now.x,
        now.y - 0.06,
        now.y + (tip - now.y) * out * (1 - back),
        q > from - 0.08 && back < 1 ? Math.min(1, 0.6 + 0.4 * out) : 0,
      ];
      uniforms.seconds.value = q - to + 0.3;
    },
  };
}
