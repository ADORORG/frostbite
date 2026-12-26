import { holdFlute } from "./inscription.ts";
import {
  CanvasTexture,
  CylinderGeometry,
  DoubleSide,
  Group,
  LinearFilter,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  NoColorSpace,
  PlaneGeometry,
  ShaderMaterial,
  type Texture,
  Vector3,
} from "three";

import type { PlayState } from "../../rules/types.ts";
import {
  type Layout,
  layOut,
  perLineOf,
  type Reading,
  readingNow,
  wordsRead,
} from "../reading.ts";
import { ease } from "../beast/stance.ts";

// What the dragon sees as it reads: from a rune stone, a page of light hung in the air before it, its words faint until its eye reaches
// them, when each flares white and settles to gold; from a scroll, the parchment itself unrolled between its rollers in front of its nose,
// its ink catching light word by word. The words are drawn once onto one picture, each marked with its place in the line, and the shader
// does the rest. Everything behind it goes dark, so there is nothing to look at but the words.
const vertex = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
const fragment = /* glsl */ `
  uniform sampler2D words;
  uniform float read;
  uniform float open;
  uniform float paper;
  uniform float tall;
  varying vec2 vUv;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 45758.5); }
  float noise(vec2 p) {
    vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
  }
  // How lit the word marked in a texel is: 0 before it is reached, flaring as it is, 1 after.
  vec2 litOf(vec4 mark) {
    float place = floor(mark.g / max(mark.r, 0.01) * 31.875 + 0.5);
    float since = read - place;
    float on = smoothstep(0.0, 0.35, since);
    return vec2(on, on * exp(-max(0.0, since - 0.3) * 1.5));
  }
  void main() {
    vec2 at = vUv;
    float half_ = abs(at.y - 0.5) * 2.0;
    if (half_ > open) discard;
    vec4 mark = texture2D(words, at);
    vec2 lit = litOf(mark);
    // The halo round the words just read.
    float halo = 0.0;
    for (int k = 0; k < 10; k += 1) {
      float a = float(k) * 0.628;
      vec2 off = vec2(cos(a), sin(a) / tall) * (k % 2 == 0 ? 0.010 : 0.020);
      vec4 near = texture2D(words, at + off);
      halo += near.r * litOf(near).y;
    }
    halo *= 0.1;
    if (paper > 0.5) {
      // The parchment itself is all but lost in the dark, lit only by the words on it.
      float fibre = noise(vec2(at.x * 160.0, at.y * tall * 30.0)) * 0.5 + noise(vec2(at.x * 9.0, at.y * tall * 9.0) + 4.0) * 0.5;
      vec3 sheet = mix(vec3(0.012, 0.007, 0.003), vec3(0.026, 0.016, 0.007), fibre);
      float side = min(at.x, 1.0 - at.x) + (noise(vec2(at.y * tall * 26.0, at.x < 0.5 ? 1.0 : 9.0)) - 0.5) * 0.024;
      if (side < 0.012) discard;
      sheet *= 0.35 + 0.65 * smoothstep(0.012, 0.12, side);
      vec3 ink = mix(vec3(0.21, 0.135, 0.06), mix(vec3(1.0, 0.72, 0.30), vec3(1.7, 1.45, 1.05), lit.y), lit.x);
      vec3 colour = mix(sheet, ink, mark.r) + vec3(1.0, 0.45, 0.10) * halo * 0.9;
      gl_FragColor = vec4(colour, 1.0);
    } else {
      vec3 faint = vec3(0.07, 0.185, 0.22);
      vec3 gold = mix(vec3(1.0, 0.76, 0.34), vec3(1.7, 1.55, 1.3), lit.y);
      vec3 colour = mix(faint, gold, lit.x) * mark.r + vec3(1.0, 0.55, 0.16) * halo;
      gl_FragColor = vec4(colour, clamp(mark.r + halo * 0.8, 0.0, 1.0));
    }
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const across = 1024;
const font = (pixels: number): string =>
  `bold ${String(pixels)}px Georgia, "Times New Roman", serif`;

// Something to draw or measure with, where the page can have one.
function penOn(wide: number, high: number): CanvasRenderingContext2D | null {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = wide;
  canvas.height = high;
  return canvas.getContext("2d");
}

// Draws the words, each in red with its place (times eight) in green, on black; null where there is no pen to draw with.
function draw(layout: Layout): Texture | null {
  const pen = penOn(across, Math.max(8, Math.round(across * layout.tall)));
  if (pen === null) return null;
  const { canvas } = pen;
  pen.fillStyle = "#000";
  pen.fillRect(0, 0, canvas.width, canvas.height);
  pen.font = font(layout.size * across);
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  layout.placed.forEach((one, index) => {
    pen.fillStyle = `rgb(255, ${String(Math.min(248, index * 8))}, 0)`;
    pen.fillText(
      one.word,
      (one.x + 0.5) * across,
      canvas.height / 2 - one.y * across,
    );
  });
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = NoColorSpace;
  texture.minFilter = LinearFilter;
  texture.generateMipmaps = false;
  return texture;
}

function measureWith(): ((text: string) => number) | undefined {
  const pen = penOn(1, 1);
  if (pen === null) return undefined;
  pen.font = font(100);
  return (text) => pen.measureText(text).width / 100;
}

export interface Page {
  readonly group: Group;
  // The page as it is laid out for what is being read (null when nothing is), for the camera to follow.
  layout(): Layout | null;
  // Shows what is being read, `width` metres wide with its middle at `at`, facing `eye`; hides it otherwise.
  update(
    state: PlayState,
    alpha: number,
    upright: boolean,
    place: (reading: Reading) => {
      readonly at: Vector3;
      readonly eye: Vector3;
      readonly width: number;
    },
  ): void;
}

export function createPage(): Page {
  const group = new Group();
  group.name = "page";
  group.visible = false;
  const uniforms = {
    open: { value: 0 },
    paper: { value: 0 },
    read: { value: 0 },
    tall: { value: 1 },
    words: { value: null as Texture | null },
  };
  const sheet = new Mesh(
    new PlaneGeometry(1, 1),
    new ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      fragmentShader: fragment,
      side: DoubleSide,
      transparent: true,
      uniforms,
      vertexShader: vertex,
    }),
  );
  sheet.renderOrder = 30;
  // The dark that falls over all the rest.
  const dark = new MeshBasicMaterial({
    color: "#020304",
    depthTest: false,
    depthWrite: false,
    opacity: 0,
    toneMapped: false,
    transparent: true,
  });
  const veil = new Mesh(new PlaneGeometry(60, 60), dark);
  veil.renderOrder = 29;
  veil.position.z = -0.02;
  const wood = new MeshStandardMaterial({
    color: "#2e1c0e",
    depthTest: false,
    roughness: 0.6,
    transparent: true,
  });
  const rollers = [1, -1].map(() => {
    const roller = new Mesh(
      new CylinderGeometry(0.032, 0.032, 1.09, 14).rotateZ(Math.PI / 2),
      wood,
    );
    roller.renderOrder = 31;
    return roller;
  });
  const held = holdFlute();
  group.add(veil, sheet, held.group, ...rollers);
  let shown = "";
  let layout: Layout | null = null;
  return {
    group,
    layout: () => layout,
    update(state, alpha, upright, place) {
      const now = readingNow(state, alpha);
      group.visible = now !== null;
      if (now === null) {
        shown = "";
        layout = null;
        return;
      }
      const { reading, s } = now;
      const key = `${reading.text}|${String(upright)}`;
      if (key !== shown || layout === null) {
        shown = key;
        layout = layOut(
          reading.words,
          perLineOf(upright, reading.on === "flute"),
          measureWith(),
        );
        uniforms.words.value?.dispose();
        uniforms.words.value = draw(layout);
      }
      const { at, eye, width } = place(reading);
      group.position.copy(at);
      group.lookAt(eye);
      group.scale.setScalar(width);
      const opened = ease((s - 0.12) / 0.6);
      uniforms.open.value = opened;
      dark.opacity = 0.985 * ease(s / 0.55);
      uniforms.paper.value = reading.on === "scroll" ? 1 : 0;
      held.show(
        reading.on === "flute" ? s : -1,
        wordsRead(reading, s) / reading.words.length,
        layout.tall,
      );
      uniforms.read.value = wordsRead(reading, s);
      uniforms.tall.value = layout.tall;
      sheet.scale.set(1, layout.tall, 1);
      rollers.forEach((roller, k) => {
        roller.visible = reading.on === "scroll";
        roller.position.y =
          (k === 0 ? 0.5 : -0.5) * (layout?.tall ?? 1) * opened;
        roller.rotation.x = -opened * 5;
      });
    },
  };
}
