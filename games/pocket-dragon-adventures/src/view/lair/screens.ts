import {
  CanvasTexture,
  Color,
  Group,
  Mesh,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  SRGBColorSpace,
  Texture,
  Vector3,
} from "three";

import { lineAt, mantra } from "../../script/mantra.ts";
import type { Lamp } from "../lights.ts";
import { treasureClock } from "../treasures/looks.ts";
import { machineLook, machineShape } from "../world/works.ts";
import { createBroadcast } from "./broadcast.ts";
import { createChain } from "./chains.ts";
import type { Defu } from "./defu.ts";
import { storey } from "./lift.ts";
import { middleOf } from "./silo.ts";

// Defu's great screens on the two lower floors: four of them, each nearly as wide as the rocket is, hung on chains from the floor above
// and all showing the same thing: her, twice as large as life, saying what she always says. Close to, the picture is made of little lights; it
// slips and tears whenever she changes her mind, and her words come up under her as she says them.
export interface Screens {
  readonly group: Group;
  update(
    defu: Defu,
    stage: 1 | 2,
    // Where in her mantra she is (thousandths of a second).
    into: number,
    time: number,
    dt: number,
    lamps: Lamp[],
  ): void;
}

const big = 5.4;
export const screenHigh = 5.2;
export const screenPlaces = [
  [-11.6, -13.7],
  [11.6, -13.7],
  [-11.6, 13.7],
  [11.6, 13.7],
] as const;
const [across, high] = [1200, 190];

// Her words, a line at a time, each word brighter once it is said.
// (Nothing, where there is no page to write them on.)
function subtitles(): {
  readonly texture: Texture;
  say(line: number, words: number): void;
} {
  if (typeof document === "undefined")
    return { say: () => undefined, texture: new Texture() };
  const canvas = document.createElement("canvas");
  canvas.width = across;
  canvas.height = high;
  const pen = canvas.getContext("2d");
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  let shown = "";
  return {
    say(line, words) {
      const key = `${String(line)}/${String(words)}`;
      if (key === shown || pen === null) return;
      shown = key;
      pen.clearRect(0, 0, across, high);
      const all = (mantra[line]?.says ?? "").split(" ");
      if (words > 0 && all[0] !== "") {
        pen.font = "900 118px Impact, 'Arial Black', system-ui, sans-serif";
        pen.textBaseline = "middle";
        pen.lineJoin = "round";
        const gap = pen.measureText(" ").width;
        const wide = all.map((word) => pen.measureText(word).width);
        const total = wide.reduce((sum, w) => sum + w, gap * (all.length - 1));
        const small = Math.min(1, (across - 60) / total);
        pen.save();
        pen.translate((across - total * small) / 2, high / 2);
        pen.scale(small, small);
        let x = 0;
        all.forEach((word, k) => {
          if (k < words) {
            pen.lineWidth = 22;
            pen.strokeStyle = "#1a0210";
            pen.strokeText(word, x, 0);
            pen.fillStyle = k === words - 1 ? "#ffffff" : "#ff8fc6";
            pen.fillText(word, x, 0);
          }
          x += (wide[k] ?? 0) + gap;
        });
        pen.restore();
      }
      texture.needsUpdate = true;
    },
    texture,
  };
}

const face = `
varying vec2 vUv; uniform sampler2D map; uniform sampler2D words; uniform float clock; uniform float torn;
float bit(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 45758.5); }
void main() {
  // It slips sideways in bands when it tears.
  float band = floor(vUv.y * 22.0);
  float slip = (bit(vec2(band, floor(clock * 18.0))) - 0.5) * step(0.55, bit(vec2(band + 3.0, floor(clock * 11.0)))) * torn * 0.16;
  vec2 at = vec2(vUv.x + slip, vUv.y);
  float apart = 0.0016 + 0.010 * torn;
  vec3 seen = vec3(texture2D(map, at + vec2(apart, 0.0)).r, texture2D(map, at).g, texture2D(map, at - vec2(apart, 0.0)).b);
  seen = pow(max(seen, 0.0), vec3(1.12)) * 1.3;
  vec2 low = vec2((at.x - 0.04) / 0.92, (vUv.y - 0.045) / 0.245);
  if (low.y > 0.0 && low.y < 1.0 && low.x > 0.0 && low.x < 1.0) {
    vec4 word = texture2D(words, low);
    seen = mix(seen, word.rgb * word.rgb * 1.15, word.a);
  }
  seen += (bit(vUv * vec2(640.0, 360.0) + fract(clock) * 90.0) - 0.5) * (0.05 + 0.5 * torn);
  // Little lights, close to; further off they run together.
  vec2 cell = vUv * vec2(330.0, 186.0);
  float blur = clamp(max(fwidth(cell.x), fwidth(cell.y)) * 1.6, 0.0, 1.0);
  vec2 inCell = fract(cell) - 0.5;
  float light = smoothstep(0.56, 0.24, length(inCell));
  seen *= mix(0.35 + 1.05 * light, 0.86, blur);
  float roll = fract(vUv.y * 0.6 + clock * 0.11);
  seen *= 1.0 + 0.16 * smoothstep(0.92, 1.0, roll);
  vec2 q = (vUv - 0.5) * 2.0;
  seen *= 1.0 - 0.38 * pow(max(abs(q.x), abs(q.y)), 6.0);
  gl_FragColor = vec4(min(seen, 1.25), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export function createScreens(): Screens {
  const group = new Group();
  group.name = "screens";
  group.visible = false;
  const broadcast = createBroadcast();
  const below = subtitles();
  const torn = { value: 0 };
  const glass = new ShaderMaterial({
    fragmentShader: face,
    uniforms: {
      clock: treasureClock,
      map: { value: broadcast.picture.texture },
      torn,
      words: { value: below.texture },
    },
    vertexShader:
      "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
  });
  const pane = new PlaneGeometry(1.6, 0.9);
  const hooks: Vector3[] = [];
  const casings = screenPlaces.map(([x, z]) => {
    const screen = new Group();
    screen.position.set(x, screenHigh, z);
    screen.lookAt(0, 1.9, Math.sign(-z) * 7);
    screen.scale.setScalar(big);
    const shown = new Mesh(pane, glass);
    shown.position.z = 0.03;
    shown.onBeforeRender = (renderer, scene) => {
      if (scene instanceof Scene) broadcast.film(renderer, scene);
    };
    const casing = new Mesh(undefined, machineLook("screen"));
    casing.castShadow = true;
    casing.receiveShadow = true;
    screen.add(shown, casing);
    group.add(screen);
    screen.updateMatrixWorld(true);
    for (const side of [-1, 1]) {
      const hook = screen.localToWorld(new Vector3(side * 0.52, 0.6, 0));
      hooks.push(hook);
      const chain = createChain(0.42, 24, false);
      chain.hang(
        hook.clone().add(new Vector3(0, storey - hook.y + 0.4, 0)),
        hook,
        0,
      );
      group.add(chain.links);
    }
    return casing;
  });
  void machineShape("screen").then((shape) => {
    if (shape === null) return;
    // Modelled lying on its back; stood up here.
    const stood = shape.clone().rotateX(Math.PI / 2);
    for (const casing of casings) casing.geometry = stood;
  });
  const colour = new Color();
  const glow = screenPlaces.map(([x, z]) => ({
    at: new Vector3(x * 0.72, 4.4, z * 0.72),
    colour,
    flicker: 0.12,
    power: 0,
    reach: 13,
  }));
  let last = -1;
  return {
    group,
    update(defu, stage, into, time, dt, lamps) {
      group.position.set(0, 0, middleOf(stage));
      const line = lineAt(into);
      const since = into - (mantra[line]?.at ?? 0);
      if (line !== last) torn.value = 1;
      last = line;
      // It tears as the line changes, and now and then for no reason at all.
      torn.value = Math.max(
        torn.value * Math.exp(-dt * 6),
        Math.sin(time * 0.9) * Math.sin(time * 2.3) > 0.93 ? 0.35 : 0,
      );
      const words = (mantra[line]?.says ?? "").split(" ").length;
      below.say(
        line,
        line < 0 || since > 3_100
          ? 0
          : Math.min(words, 1 + Math.trunc(since / 330)),
      );
      broadcast.update(defu, into, time, dt);
      colour.set(line === 4 ? "#ff7a3a" : line === 3 ? "#ffb060" : "#4fd8e8");
      glow.forEach((lamp, k) => {
        lamp.at.z = middleOf(stage) + (screenPlaces[k]?.[1] ?? 0) * 0.72;
        lamp.power = 8 + 5 * torn.value;
      });
      lamps.push(...glow);
    },
  };
}
