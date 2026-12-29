import {
  ACESFilmicToneMapping,
  HalfFloatType,
  PCFShadowMap,
  PerspectiveCamera,
  PMREMGenerator,
  Scene,
  SRGBColorSpace,
  Vector2,
  WebGLRenderer,
  WebGLRenderTarget,
} from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

import { finishShader, mendShader } from "./finish.ts";
import type { Quality } from "./quality.ts";

// The stage the arena is drawn on: a WebGL renderer on the page's world canvas, filmic tone mapping, soft shadows from the key light,
// a dim room for the gold to reflect, smoothed edges (several samples a pixel), bloom for the glows and, last, a light finish
// (`finish.ts`). Where the browser has no WebGL there is no stage, and the page says so and stays usable.

export interface Stage {
  readonly renderer: WebGLRenderer;
  readonly scene: Scene;
  readonly camera: PerspectiveCamera;
  render(
    seconds: number,
    flash: number,
    flashColour: readonly [number, number, number],
  ): void;
  resize(width: number, height: number): void;
  apply(quality: Quality): void;
}

export function createStage(
  canvas: HTMLCanvasElement,
  quality: Quality,
): Stage | null {
  let renderer: WebGLRenderer;
  try {
    renderer = new WebGLRenderer({
      antialias: false,
      canvas,
      powerPreference: "high-performance",
    });
  } catch {
    return null;
  }
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.92;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  const scene = new Scene();
  const environment = new PMREMGenerator(renderer).fromScene(
    new RoomEnvironment(),
    0.04,
  ).texture;
  scene.environment = environment;
  scene.environmentIntensity = 0.35;
  const camera = new PerspectiveCamera(42, 16 / 9, 0.1, 400);
  const composer = new EffectComposer(
    renderer,
    new WebGLRenderTarget(640, 360, {
      samples: quality.samples,
      type: HalfFloatType,
    }),
  );
  const bloom = new UnrealBloomPass(new Vector2(640, 360), 0.32, 0.35, 1.05);
  const finish = new ShaderPass(finishShader);
  const mend = new ShaderPass(mendShader);
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(mend);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  composer.addPass(finish);
  let size: readonly [number, number] = [640, 360];
  const set = (name: string, value: unknown): void => {
    const uniform: { value: unknown } | undefined = finish.uniforms[name];
    if (uniform !== undefined) uniform.value = value;
  };
  const apply = (next: Quality): void => {
    const ratio = Math.max(
      1,
      Math.min(next.pixels, globalThis.devicePixelRatio || 1),
    );
    renderer.setPixelRatio(ratio);
    composer.setPixelRatio(ratio);
    for (const target of [composer.renderTarget1, composer.renderTarget2])
      if (target.samples !== next.samples) {
        target.samples = next.samples;
        target.dispose();
      }
    renderer.shadowMap.enabled = next.shadows > 0;
    bloom.enabled = next.bloom;
    mend.enabled = next.bloom;
    resize(size[0], size[1]);
  };
  const resize = (width: number, height: number): void => {
    size = [width, height];
    renderer.setSize(width, height, false);
    composer.setSize(width, height);
    camera.aspect = width / Math.max(1, height);
    camera.updateProjectionMatrix();
  };
  apply(quality);
  return {
    apply,
    camera,
    render(seconds, flash, flashColour) {
      set("flash", flash);
      set("flashColour", [...flashColour]);
      composer.render();
    },
    renderer,
    resize,
    scene,
  };
}
