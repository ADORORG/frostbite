import {
  CircleGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  type PointLight,
  type Texture,
} from "three";

import { symbols } from "../../ui/feed-words.ts";
import { paintedTexture } from "../canvas.ts";
import { createSpring, domed } from "./bulge.ts";
import { beamHigh, doorHigh, gateAt, span } from "./gate-doors.ts";
import { cut } from "./glyphs.ts";
import { rockPaint } from "./rock.ts";

// The Fate Gate's twenty-one symbols, each cut deep into a round of stone set in the towers and along the beam. They sleep cold and dark
// until the way in wakes them: one after another, from the foot of the left tower up, over the beam and down the right, something molten
// rises into the cuts and runs over their edges. The one the player is on heaves out of the rock on a spring, its cuts blazing and the
// stone round it cracking open on the fire inside, each time they move to it; when fate is asked it swells bigger still, and a wave of
// the same runs out from it round the gate.

export const wide = 1.32;
const front = gateAt + 3.32;

// Where each of the twenty-one symbols sits: along the beam (two rows, turn about), then down both towers.
export function symbolSpot(at: number): readonly [number, number] {
  if (at < 11)
    return [
      12.6 - at * 2.52,
      doorHigh + beamHigh / 2 + (at % 2 === 0 ? 0.95 : -0.95),
    ];
  const row = (at - 11) % 5;
  const side = at < 16 ? -1 : 1;
  return [side * (span + 0.25), 17.8 - row * 3.35];
}

// The order they wake in: up the left tower, over the beam from left to right, and down the right tower.
const wakeOrder = [
  15, 14, 13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0, 16, 17, 18, 19, 20,
];
export const rankOf = (at: number): number => wakeOrder.indexOf(at);

export interface SymbolMoment {
  // The symbol the player is on (-1 for none), how far the symbols have woken (0 to 1), and seconds since fate was asked (below 0
  // before).
  readonly hover: number;
  readonly wake: number;
  readonly picked: number;
}

const ease = (t: number): number => {
  const f = Math.max(0, Math.min(1, t));
  return f * f * (3 - 2 * f);
};

// The cuts of a symbol, crisp in red and spread soft in green, for the stone to be sunk by and the fire to fill.
const cutsOf = (symbol: number): Texture | null => {
  const made = paintedTexture(256, 256, (ink, size) => {
    ink.fillStyle = "#000000";
    ink.fillRect(0, 0, size, size);
    ink.globalCompositeOperation = "lighter";
    for (const [wideAs, green] of [
      [22, 40],
      [16, 60],
      [11, 90],
    ] as const)
      cut(
        ink,
        symbol,
        size / 2,
        size / 2,
        size * 0.72,
        `rgb(0, ${String(green)}, 0)`,
        wideAs,
      );
    cut(ink, symbol, size / 2, size / 2, size * 0.72, "#ff0000", 6.5);
  });
  if (made !== null) made.colorSpace = "";
  return made;
};

interface Heat {
  readonly uHeat: { value: number };
  readonly uCrack: { value: number };
  readonly uTime: { value: number };
}

function moltenStone(cuts: Texture | null, heat: Heat): MeshStandardMaterial {
  const made = new MeshStandardMaterial({ metalness: 0, roughness: 0.85 });
  made.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, heat);
    shader.uniforms["uCuts"] = { value: cuts };
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec2 vCut;")
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvCut = uv;",
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
         varying vec2 vCut; uniform sampler2D uCuts; uniform float uHeat; uniform float uCrack; uniform float uTime;
         float mh(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
         float mn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(mh(i), mh(i + vec2(1.0, 0.0)), f.x), mix(mh(i + vec2(0.0, 1.0)), mh(i + vec2(1.0, 1.0)), f.x), f.y); }
         vec3 molten(float h) { return mix(mix(vec3(0.35, 0.02, 0.0), vec3(1.6, 0.34, 0.03), smoothstep(0.1, 0.5, h)), vec3(3.4, 1.9, 0.62), smoothstep(0.55, 1.0, h)); }`,
      )
      .replace(
        "#include <color_fragment>",
        `vec2 cutAt = texture2D(uCuts, vCut).rg;
         vec2 r = (vCut - 0.5) * 2.0;
         float far = length(r);
         float gritty = mn(vCut * 34.0) * 0.5 + mn(vCut * 90.0) * 0.5;
         // Cracks run out from the middle to the edge as it heaves.
         float a = atan(r.y, r.x);
         float jag = a * 2.4 + (mn(vec2(far * 5.0, floor(a * 2.4) * 7.0)) - 0.5) * 1.1;
         float crack = 1.0 - smoothstep(0.0, 0.05 + 0.07 * uCrack, abs(fract(jag) - 0.5) * (0.3 + far));
         crack *= smoothstep(0.35, 0.7, far) * uCrack;
         float sunk = max(cutAt.r, crack);
         float standing = gritty * 0.12 - cutAt.g * 0.9 - crack * 0.8 - smoothstep(0.86, 0.9, far) * (1.0 - smoothstep(0.92, 0.95, far)) * 0.7;
         diffuseColor.rgb = mix(vec3(0.3, 0.255, 0.2), vec3(0.17, 0.14, 0.11), gritty) * (1.0 - 0.75 * sunk);`,
      )
      .replace(
        "#include <normal_fragment_maps>",
        `#include <normal_fragment_maps>
         {
           vec3 e1 = dFdx(-vViewPosition), e2 = dFdy(-vViewPosition);
           vec3 r1 = cross(e2, normal), r2 = cross(normal, e1);
           float d = dot(e1, r1);
           vec3 bent = abs(d) * normal - sign(d) * 0.16 * (dFdx(standing) * r1 + dFdy(standing) * r2);
           if (dot(bent, bent) > 1e-20) normal = normalize(bent);
         }`,
      )
      .replace(
        "#include <emissivemap_fragment>",
        `{
           float boil = mn(vCut * 9.0 + vec2(uTime * 0.35, -uTime * 0.5)) * 0.6 + mn(vCut * 21.0 - uTime * 0.7) * 0.4;
           float inCut = smoothstep(0.2, 0.75, cutAt.r);
           totalEmissiveRadiance += molten(clamp(0.35 + boil * 0.75, 0.0, 1.0)) * inCut * uHeat;
           totalEmissiveRadiance += vec3(0.95, 0.2, 0.02) * cutAt.g * 0.55 * uHeat;
           totalEmissiveRadiance += molten(boil) * crack * uHeat * 0.9;
         }`,
      );
  };
  made.customProgramCacheKey = () => "molten";
  return made;
}

export interface Symbols {
  update(time: number, now: SymbolMoment): void;
  // Where the one the player is on stands out to now.
  at(symbol: number): readonly [number, number, number];
}

export function createSymbols(gate: Group, light: PointLight): Symbols {
  const face = domed(new CircleGeometry(1, 48), 1);
  const rimShape = new CylinderGeometry(1.1, 1.24, 0.55, 28);
  const rimPaint = rockPaint({ bright: "#a08e76", dark: "#4a3f34" });
  const rounds = symbols.map((_, at) => {
    const heat = {
      uCrack: { value: 0 },
      uHeat: { value: 0 },
      uTime: { value: 0 },
    };
    const holder = new Group();
    const [x, y] = symbolSpot(at);
    holder.position.set(x, y, front);
    const disc = new Mesh(face, moltenStone(cutsOf(at), heat));
    disc.position.z = 0.3;
    const rim = new Mesh(rimShape, rimPaint);
    rim.rotation.x = Math.PI / 2;
    rim.castShadow = true;
    holder.add(disc, rim);
    gate.add(holder);
    return { disc, heat, holder, spring: createSpring() };
  });
  let last = -1;
  return {
    at(symbol) {
      const one = rounds[symbol]?.holder.position;
      return one === undefined ? [0, 0, front] : [one.x, one.y, one.z];
    },
    update(time, { hover, picked, wake }) {
      const dt = last < 0 ? 0 : Math.max(0, time - last);
      last = time;
      const chosen = ease(picked / 0.5);
      rounds.forEach(({ disc, heat, holder, spring }, at) => {
        const rank = rankOf(at);
        const life = ease((wake - (rank / 21) * 0.85) / 0.15);
        const pop = Math.sin(life * Math.PI);
        const away = Math.abs(rank - rankOf(hover));
        const ripple =
          picked < 0 ? 0 : 0.8 * Math.exp(-((picked * 16 - away) ** 2) / 2);
        const lift = spring.to(
          life < 1 ? 0 : at === hover ? 1 + 1.2 * chosen : ripple,
          dt,
        );
        // It breathes, as something under it does.
        const breath =
          life < 1 ? 0 : 0.5 + 0.5 * Math.sin(time * 2.1 + at * 0.7);
        const size = wide * (0.94 + 0.06 * life + 0.3 * pop + 0.36 * lift);
        holder.scale.setScalar(size);
        const shiver = Math.max(0, lift) * Math.sin(time * 41 + at) * 0.012;
        holder.position.z = front + 1.25 * lift + 0.5 * pop;
        holder.rotation.set(
          -0.12 * lift + shiver,
          0.1 * lift * Math.sin(time * 0.9),
          shiver,
        );
        disc.scale.set(1, 1, 0.12 + 0.75 * Math.max(0, lift) + 0.03 * breath);
        heat.uHeat.value =
          life * (0.4 + 0.22 * breath) + 1.7 * pop + 1.5 * Math.max(0, lift);
        heat.uCrack.value =
          Math.max(0, Math.min(1.4, lift)) * (0.85 + 0.15 * breath);
        heat.uTime.value = time + at * 3.1;
        if (at !== hover) return;
        light.position.set(
          holder.position.x,
          holder.position.y,
          holder.position.z + 3.2,
        );
        light.intensity =
          Math.max(0, lift) * 90 * (0.85 + 0.15 * Math.sin(time * 13));
      });
    },
  };
}
