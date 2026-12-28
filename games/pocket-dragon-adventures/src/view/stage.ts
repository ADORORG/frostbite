import {
  ACESFilmicToneMapping,
  Color,
  FogExp2,
  HemisphereLight,
  PCFShadowMap,
  PerspectiveCamera,
  PMREMGenerator,
  Scene,
  SRGBColorSpace,
  Vector2,
  WebGLRenderer,
} from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";

import { createMend } from "./mend.ts";

// The stage the Forgotten Depths are drawn on: a WebGL 2 renderer on the page's world canvas (the game screen's words are drawn over it),
// filmic tone mapping, a soft room light for reflections in wet stone and gold, a teal sky light falling from the shafts above, deep teal
// fog, and bloom so the neon eggs, the fire and the runes glow. Where the browser has no WebGL 2, or would take a third of a second over
// every picture, there is no stage and the screen draws a flat map instead.
export interface Quality {
  // Device pixels per CSS pixel, at most.
  readonly pixels: number;
  // The size of the shadow map (0 for no shadows).
  readonly shadows: number;
  // How many torches and braziers give real light at once.
  readonly lights: number;
  // How fine the dragon is made (0 to 2), and how much small stuff (leaves, ferns, motes) the world grows (0 to 1).
  readonly detail: number;
  readonly amount: number;
  readonly bloom: boolean;
}

export const qualities: readonly Quality[] = [
  { amount: 0.35, bloom: false, detail: 0, lights: 2, pixels: 1, shadows: 0 },
  {
    amount: 0.7,
    bloom: true,
    detail: 1,
    lights: 4,
    pixels: 1.5,
    shadows: 1024,
  },
  { amount: 1, bloom: true, detail: 2, lights: 6, pixels: 2, shadows: 2048 },
];

// A machine with no graphics card draws in software, so it gets the lightest picture of all.
export const softwareQuality: Quality = {
  amount: 0.15,
  bloom: false,
  detail: 0,
  lights: 1,
  pixels: 0.5,
  shadows: 0,
};

// With few cores as well, even that is three or four pictures a second, which nobody can play: there it is the flat map instead.
export const tooSlow = (software: boolean, cores: number): boolean =>
  software && cores <= 4;

// And never more than this many pixels of it: with more, each picture takes so long that a key pressed waits seconds to be answered.
export const softwarePixels = 60_000;

export const pixelRatio = (
  width: number,
  height: number,
  most: number,
  software: boolean,
): number =>
  software
    ? Math.min(most, Math.sqrt(softwarePixels / Math.max(1, width * height)))
    : most;

interface Describes {
  getExtension(
    name: "WEBGL_debug_renderer_info",
  ): { readonly UNMASKED_RENDERER_WEBGL: number } | null;
  getParameter(name: number): unknown;
}

// Whether the picture is drawn in software (SwiftShader, llvmpipe, the basic render driver), by what the context says it runs on.
export function isSoftware(context: Describes): boolean {
  try {
    const info = context.getExtension("WEBGL_debug_renderer_info");
    const name =
      info === null
        ? ""
        : String(context.getParameter(info.UNMASKED_RENDERER_WEBGL));
    return /swiftshader|llvmpipe|software|basic render/i.test(name);
  } catch {
    return false;
  }
}

// A phone, a tablet or a machine with few cores starts at the middle step; anything else at the top.
export function startingQuality(coarse: boolean, cores: number): number {
  return coarse || cores <= 4 ? 1 : 2;
}

export interface Shown {
  readonly camera: PerspectiveCamera;
  readonly scene: Scene;
}

export interface Stage {
  readonly camera: PerspectiveCamera;
  readonly quality: Quality;
  readonly renderer: WebGLRenderer;
  readonly scene: Scene;
  readonly software: boolean;
  readonly sky: HemisphereLight;
  // Fits the picture to its box.
  fit(): void;
  // Sets the lens for a shot framed at 16 by 9 (narrower boxes widen the view so the sides stay in).
  lens(fov: number): void;
  prepare(): Promise<void>;
  // Draws the scene, or another in its place through its own camera.
  render(other?: Shown): void;
  // Sets the fog and the background to a colour and a thickness.
  air(colour: Color, density: number): void;
}

export const aspect = 16 / 9;

function glowFor(
  renderer: WebGLRenderer,
  scene: Scene,
  camera: PerspectiveCamera,
): { readonly composer: EffectComposer; readonly first: RenderPass } | null {
  try {
    const composer = new EffectComposer(renderer);
    const first = new RenderPass(scene, camera);
    composer.addPass(first);
    // Before the glow, or one broken point blacks out the whole screen.
    composer.addPass(createMend());
    composer.addPass(
      new UnrealBloomPass(new Vector2(640, 360), 0.55, 0.5, 0.82),
    );
    composer.addPass(new OutputPass());
    return { composer, first };
  } catch {
    return null;
  }
}

export function createStage(
  canvas: HTMLCanvasElement,
  asked: Quality,
): Stage | null {
  if (typeof WebGL2RenderingContext === "undefined") return null;
  const context = canvas.getContext("webgl2", {
    // The page behind it never shows through.
    alpha: false,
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
  // (Brighter where the room light below is left out.)
  renderer.toneMappingExposure = software ? 1.75 : 1.15;
  renderer.shadowMap.enabled = quality.shadows > 0;
  renderer.shadowMap.type = PCFShadowMap;
  const scene = new Scene();
  const deep = new Color("#08171a");
  scene.background = deep.clone();
  scene.fog = new FogExp2(deep.getHex(), 0.045);
  try {
    if (!software) {
      const rooms = new PMREMGenerator(renderer);
      scene.environment = rooms.fromScene(new RoomEnvironment(), 0.04).texture;
      scene.environmentIntensity = 0.14;
      rooms.dispose();
    }
  } catch {
    // Without the room light the wet stone and the gold are a little duller; nothing else changes.
  }
  const sky = new HemisphereLight("#4fa7b3", "#1c1611", 1.1);
  scene.add(sky);
  const camera = new PerspectiveCamera(52, aspect, 0.05, 120);
  const glow = quality.bloom ? glowFor(renderer, scene, camera) : null;
  let fitted = "";
  return {
    air(colour, density) {
      if (scene.background instanceof Color) scene.background.copy(colour);
      if (scene.fog instanceof FogExp2) {
        scene.fog.color.copy(colour);
        scene.fog.density = density;
      }
    },
    camera,
    fit() {
      const width = Math.round(
        canvas.clientWidth > 0 ? canvas.clientWidth : 640,
      );
      const height = Math.round(
        canvas.clientHeight > 0 ? canvas.clientHeight : 360,
      );
      const most = Math.min(quality.pixels, globalThis.devicePixelRatio || 1);
      const ratio = pixelRatio(width, height, most, software);
      const size = `${String(width)}x${String(height)}@${String(ratio)}`;
      if (size === fitted) return;
      fitted = size;
      renderer.setPixelRatio(ratio);
      renderer.setSize(width, height, false);
      camera.aspect = width / Math.max(1, height);
      glow?.composer.setPixelRatio(ratio);
      glow?.composer.setSize(width, height);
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
    async prepare() {
      try {
        await renderer.compileAsync(scene, camera);
      } catch {
        // Whatever could not be built ahead is built when it is first drawn.
      }
    },
    quality,
    render(other) {
      const shown = other ?? { camera, scene };
      if (glow === null) {
        renderer.render(shown.scene, shown.camera);
        return;
      }
      glow.first.scene = shown.scene;
      glow.first.camera = shown.camera;
      glow.composer.render();
    },
    renderer,
    scene,
    sky,
    software,
  };
}
