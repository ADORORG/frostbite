import {
  ACESFilmicToneMapping,
  AmbientLight,
  Color,
  DirectionalLight,
  FogExp2,
  HemisphereLight,
  PCFShadowMap,
  PerspectiveCamera,
  Scene,
  SRGBColorSpace,
  Vector3,
  WebGLRenderer,
} from "three";

import type { Character } from "./body/character.ts";
import type { Tone } from "./palette.ts";
import { pictured } from "./developing.ts";
import { tall } from "./matter.ts";
import { glowFor, type Picture } from "./glow.ts";
import { createPace, ratioFor } from "./pace.ts";
import { filmAlone } from "./portrait.ts";
import { drawnOnce } from "./rehearsal.ts";
import { surroundOf } from "./surround.ts";

// The stage the world is drawn on: a WebGL renderer on the page's world canvas (behind the game screen, whose words are drawn over it),
// filmic tone mapping, soft shadows from one key light that follows the lead, a sky light (cool above, purple from below, the book's
// shadows), fog, and a soft bloom so every line of gold, every lit window and every firefly glows. Its light warms from cold moonlight
// to the book's gold as colour comes back. Where the browser has no WebGL 2, or would take a second over every picture, there is no stage,
// and the screen draws a flat map instead.
export interface Quality {
  // How sharp the picture is (device pixels per CSS pixel, at most).
  readonly pixels: number;
  // Whether bodies and things cast shadows, and how fine they are.
  readonly shadows: number;
  // How much hair, grass and such to grow (0.3 to 1).
  readonly amount: number;
  // How smooth curved things are (1 to 3).
  readonly detail: number;
  // Whether lamps give real light.
  readonly lights: boolean;
  // Whether glowing things bloom.
  readonly bloom: boolean;
}

export const qualities: readonly Quality[] = [
  {
    amount: 0.35,
    bloom: false,
    detail: 1,
    lights: false,
    pixels: 1,
    shadows: 0,
  },
  {
    amount: 0.65,
    bloom: true,
    detail: 2,
    lights: true,
    pixels: 1.5,
    shadows: 1024,
  },
  { amount: 1, bloom: true, detail: 2, lights: true, pixels: 2, shadows: 2048 },
];

// A machine with no graphics card draws in software, a frame at a time on the processor, so it gets the lightest picture of all: half the
// pixels, no shadows, no bloom, no reflections and little of the small things, so the page stays quick to answer.
export const softwareQuality: Quality = {
  amount: 0.12,
  bloom: false,
  detail: 0,
  lights: false,
  pixels: 0.3,
  shadows: 0,
};

// With few cores as well, even that is a picture or two a second, and a key pressed waits seconds for its answer, which nobody can play: there
// it is the flat map instead.
export const tooSlow = (software: boolean, cores: number): boolean =>
  software && cores <= 4;

// Whether the picture is drawn in software (SwiftShader, llvmpipe, the basic render driver), by what the graphics context says it runs on.
interface Describes {
  getExtension(
    name: "WEBGL_debug_renderer_info",
  ): { readonly UNMASKED_RENDERER_WEBGL: number } | null;
  getParameter(name: number): unknown;
}
export function isSoftware(context: Describes): boolean {
  try {
    const info = context.getExtension("WEBGL_debug_renderer_info");
    const name =
      info === null
        ? ""
        : String(context.getParameter(info.UNMASKED_RENDERER_WEBGL));
    return /swiftshader|llvmpipe|software|basic render/i.test(name);
  } catch {
    // A context that cannot say what it runs on is taken to be a graphics card.
    return false;
  }
}

// A phone, a tablet or a machine with few cores starts at the middle step; anything else at the top.
export function startingQuality(coarse: boolean, cores: number): number {
  if (coarse || cores <= 4) return 1;
  return 2;
}

export interface Stage {
  readonly camera: PerspectiveCamera;
  // The quality it draws at: the one asked for, or the software one where there is no graphics card.
  readonly quality: Quality;
  readonly software: boolean;
  // Fits the picture to its box, filling it, as sharp as the machine keeps up with (told how long the last frame took, in milliseconds).
  fit(took?: number): void;
  // Sets the lens for a shot framed at 16 by 9: on a box narrower than that the view widens, so the sides of the shot stay in.
  lens(fov: number): void;
  // Builds every shader the scene (or another drawn in its place) needs, without holding the page where the browser can build them on
  // another thread.
  prepare(other?: Picture): Promise<void>;
  // One of the family alone, on nothing, for a card (or, `close`, only their face); null where they cannot be filmed.
  portrait(
    character: Character,
    tone: Tone,
    close?: boolean,
  ): HTMLCanvasElement | null;
  // Draws the scene, or another in its place, at its own brightness.
  render(other?: Picture & { readonly exposure: number }): void;
  readonly scene: Scene;
  // A small picture of another scene, on nothing.
  still(other: Picture, size: number): HTMLCanvasElement | null;
  // Moves the key light's shadows to where the lead is.
  follow(at: Vector3): void;
  // Warms the light from moonlight (0) to gold (1).
  warm(amount: number): void;
}

export const aspect = 16 / 9;

export function createStage(
  canvas: HTMLCanvasElement,
  asked: Quality,
): Stage | null {
  if (typeof WebGL2RenderingContext === "undefined") return null;
  const context = canvas.getContext("webgl2", {
    antialias: asked.pixels < 2,
    powerPreference: "high-performance",
  });
  if (!(context instanceof WebGL2RenderingContext)) return null;
  const software = isSoftware(context);
  if (tooSlow(software, navigator.hardwareConcurrency || 4)) return null;
  const quality = software ? softwareQuality : asked;
  let renderer: WebGLRenderer;
  try {
    renderer = new WebGLRenderer({ canvas, context });
  } catch {
    return null;
  }
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.45;
  renderer.shadowMap.enabled = quality.shadows > 0;
  renderer.shadowMap.type = PCFShadowMap;
  const scene = new Scene();
  const night = new Color("#1b1440");
  if (!software) scene.environment = surroundOf(renderer);
  scene.background = night.clone();
  scene.fog = new FogExp2(night.getHex(), 0.018);
  const sky = new HemisphereLight("#9fb2ff", "#5b3f86", 0.7);
  scene.add(sky);
  const fill = new AmbientLight("#6b5aa8", 0.15);
  scene.add(fill);
  const key = new DirectionalLight("#c9d4ff", 0.9);
  key.castShadow = quality.shadows > 0;
  key.shadow.mapSize.set(quality.shadows || 1, quality.shadows || 1);
  key.shadow.camera.left = -14;
  key.shadow.camera.right = 14;
  key.shadow.camera.top = 14;
  key.shadow.camera.bottom = -14;
  key.shadow.camera.near = 1;
  key.shadow.camera.far = 70;
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.03;
  scene.add(key, key.target);
  const camera = new PerspectiveCamera(50, aspect, 0.08, 160);
  const glow = quality.bloom ? glowFor(renderer, scene, camera) : null;
  const offset = new Vector3(-9, 22, -14);
  const moon = new Color("#c9d4ff");
  const gold = new Color("#ffe6bf");
  const coolSky = new Color("#9fb2ff");
  const warmSky = new Color("#ffe1b0");
  const dusk = new Color("#3a2a5e");
  let fitted = "";
  let frame = 0;
  const pace = createPace();
  return {
    camera,
    quality,
    software,
    fit(took = 0) {
      const ease = pace.update(software ? 0 : took);
      frame += 1;
      renderer.shadowMap.autoUpdate = ease.shadowEvery === 1;
      renderer.shadowMap.needsUpdate = frame % ease.shadowEvery === 0;
      const boxWidth = canvas.clientWidth > 0 ? canvas.clientWidth : 640;
      const boxHeight = canvas.clientHeight > 0 ? canvas.clientHeight : 360;
      const width = Math.round(boxWidth);
      const height = Math.round(boxHeight);
      const ratio = ratioFor(
        width,
        height,
        Math.min(quality.pixels, globalThis.devicePixelRatio || 1),
        ease.sharp,
      );
      const size = `${String(width)}x${String(height)}@${String(ratio)}`;
      if (size === fitted) return;
      fitted = size;
      renderer.setPixelRatio(ratio);
      renderer.setSize(width, height, false);
      tall.value = height * ratio;
      camera.aspect = width / Math.max(1, height);
      glow?.resize(width, height, ratio);
    },
    lens(fov) {
      const shape = camera.aspect;
      camera.fov =
        shape >= aspect
          ? fov
          : (2 *
              Math.atan(Math.tan((fov * Math.PI) / 360) * (aspect / shape)) *
              180) /
            Math.PI;
      camera.updateProjectionMatrix();
    },
    follow(at) {
      key.target.position.copy(at);
      key.position.copy(at).add(offset);
    },
    async prepare(other) {
      try {
        const drawn = other ?? { camera, scene };
        // Built for where the scene is drawn: built for the screen itself, every one would be built again at the first frame.
        renderer.setRenderTarget(glow?.target ?? null);
        const built = renderer.compileAsync(drawn.scene, drawn.camera);
        renderer.setRenderTarget(null);
        await built;
        if (!software && glow !== null)
          drawnOnce(drawn.scene, () => {
            glow.unseen(drawn);
          });
      } catch {
        // Whatever could not be built ahead is built when it is first drawn.
        renderer.setRenderTarget(null);
      }
    },
    portrait: (character, tone, close = false) =>
      filmAlone(
        { fill, key, renderer, scene },
        character,
        tone,
        close ? 200 : software ? 360 : 900,
        close,
      ),
    render(other) {
      const drawn = other ?? { camera, scene };
      const usual = renderer.toneMappingExposure;
      if (other !== undefined) renderer.toneMappingExposure = other.exposure;
      if (glow === null) renderer.render(drawn.scene, drawn.camera);
      else glow.render(drawn);
      renderer.toneMappingExposure = usual;
    },
    scene,
    still: (other, size) => pictured(renderer, other, size),
    warm(amount) {
      const t = Math.min(1, Math.max(0, amount));
      key.color.copy(moon).lerp(gold, t);
      key.intensity = 0.9 + t * 0.6;
      sky.color.copy(coolSky).lerp(warmSky, t * 0.6);
      sky.intensity = (software ? 0.9 : 0.5) + t * 0.2;
      scene.environmentIntensity = 0.42 + t * 0.3;
      const back = night.clone().lerp(dusk, t);
      scene.background = back;
      if (scene.fog instanceof FogExp2) scene.fog.color.copy(back);
    },
  };
}
