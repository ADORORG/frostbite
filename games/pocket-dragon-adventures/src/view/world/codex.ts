import {
  AdditiveBlending,
  BoxGeometry,
  Color,
  ConeGeometry,
  DoubleSide,
  Group,
  Mesh,
  PlaneGeometry,
  ShaderMaterial,
} from "three";

import { runeStones } from "../../rules/level.ts";
import { has } from "../../rules/state.ts";
import { readMoment } from "../../rules/moments.ts";
import type { PlayState } from "../../rules/types.ts";
import { readingNow } from "../reading.ts";

// A holographic codex over each glyph statue: an open book of light hovering above the stone, turning slowly and bobbing, its pages
// written with lines of glyphs and swept by scan lines, a faint cone of light holding it up from the stone. Unread, it glows the cyan of
// the Depths' runes; once the glyph is read it turns gold, opens wide and leafs through its pages.
export interface Codex {
  readonly group: Group;
  update(state: PlayState, time: number): void;
}

const vertex = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const fragment = /* glsl */ `
  uniform float time;
  uniform vec3 tint;
  uniform float strength;
  varying vec2 vUv;
  void main() {
    float row = floor(vUv.y * 14.0);
    float word = floor(vUv.x * 9.0);
    float inside = step(0.12, vUv.x) * step(vUv.x, 0.88) * step(0.1, vUv.y) * step(vUv.y, 0.9);
    float line = step(0.45, fract(vUv.y * 14.0)) * inside;
    float glyph = line * step(0.35, fract(sin(row * 91.3 + word * 17.1) * 43758.5));
    float scan = 0.6 + 0.4 * sin(vUv.y * 110.0 - time * 6.0);
    float edge = smoothstep(0.0, 0.05, vUv.x) * smoothstep(1.0, 0.95, vUv.x) * smoothstep(0.0, 0.05, vUv.y) * smoothstep(1.0, 0.95, vUv.y);
    float rim = 1.0 - smoothstep(0.0, 0.06, min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y)));
    float flicker = 0.88 + 0.12 * sin(time * 29.0);
    float light = (0.22 + glyph * 0.95 + rim * 0.6) * scan * flicker * edge * strength;
    gl_FragColor = vec4(tint * light, 1.0);
  }
`;

const cyan = new Color("#58eaff");
const gold = new Color("#ffcf6a");
const metres = (mm: number): number => mm / 1000;
const hover = 2.2;

interface Book {
  readonly holder: Group;
  readonly left: Group;
  readonly right: Group;
  readonly leaf: Group;
  readonly material: ShaderMaterial;
  readonly beam: ShaderMaterial;
  read: number;
}

function hologram(time: { value: number }): ShaderMaterial {
  return new ShaderMaterial({
    blending: AdditiveBlending,
    depthWrite: false,
    fragmentShader: fragment,
    side: DoubleSide,
    transparent: true,
    uniforms: {
      strength: { value: 1 },
      time,
      tint: { value: cyan.clone() },
    },
    vertexShader: vertex,
  });
}

// A page (or the cover), hinged at the spine along its left edge.
function page(material: ShaderMaterial, size: number): Group {
  const hinge = new Group();
  const sheet = new Mesh(
    new PlaneGeometry(size * 0.75, size).translate(size * 0.375, 0, 0),
    material,
  );
  hinge.add(sheet);
  return hinge;
}

export function createCodex(): Codex {
  const group = new Group();
  const time = { value: 0 };
  const books: Book[] = runeStones.map((point) => {
    const holder = new Group();
    holder.position.set(metres(point.x), hover, metres(point.z));
    const material = hologram(time);
    const beam = hologram(time);
    beam.uniforms.strength = { value: 0.18 };
    const left = page(material, 0.5);
    const right = page(material, 0.5);
    const leaf = page(material, 0.5);
    const spine = new Mesh(new BoxGeometry(0.03, 0.52, 0.03), material);
    const cone = new Mesh(
      new ConeGeometry(0.28, 0.32, 18, 1, true).translate(0, -0.16, 0),
      beam,
    );
    cone.rotation.x = Math.PI;
    cone.position.y = -0.28;
    holder.add(left, right, leaf, spine, cone);
    group.add(holder);
    return { beam, holder, leaf, left, material, read: 0, right };
  });
  return {
    group,
    update(state, seconds) {
      time.value = seconds;
      books.forEach((book, index) => {
        const target = has(state.read, index) ? 1 : 0;
        book.read += (target - book.read) * 0.05;
        const open = 0.55 + 0.5 * book.read;
        // While its page hangs before the dragon's eyes, the book itself is out of the way.
        book.holder.visible =
          readingNow(state) === null || state.moment !== readMoment + index;
        book.holder.position.y =
          hover + 0.06 * Math.sin(seconds * 1.6 + index * 2.1);
        book.holder.rotation.y = seconds * 0.45 + index * 2;
        book.holder.rotation.x = -0.2;
        book.left.rotation.y = Math.PI / 2 + open;
        book.right.rotation.y = Math.PI / 2 - open;
        // Once read, a page leafs over from right to left, again and again.
        const turn = (seconds * 0.7 + index * 0.3) % 1;
        book.leaf.visible = book.read > 0.5;
        book.leaf.rotation.y =
          Math.PI / 2 - open + 2 * open * turn * turn * (3 - 2 * turn);
        const tint = book.material.uniforms.tint?.value;
        if (tint instanceof Color) tint.copy(cyan).lerp(gold, book.read);
        const beamTint = book.beam.uniforms.tint?.value;
        if (beamTint instanceof Color)
          beamTint.copy(cyan).lerp(gold, book.read);
        const strength = book.material.uniforms.strength;
        if (strength !== undefined) strength.value = 1.3 + 0.5 * book.read;
      });
    },
  };
}
