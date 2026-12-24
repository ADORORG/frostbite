import {
  type PerspectiveCamera,
  type Scene,
  Vector2,
  type WebGLRenderer,
  type WebGLRenderTarget,
} from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";

export interface Glow {
  render(): void;
  resize(width: number, height: number, ratio: number): void;
  // Where the scene is drawn before it is seen.
  readonly target: WebGLRenderTarget;
  // Draws as `render` does, but nothing is seen.
  unseen(): void;
}

// The bloom: the scene drawn, its brightest parts blurred back over it, then tone mapped. Null where it cannot be made.
export function glowFor(
  renderer: WebGLRenderer,
  scene: Scene,
  camera: PerspectiveCamera,
): Glow | null {
  try {
    const composer = new EffectComposer(renderer);
    const bloom = new UnrealBloomPass(new Vector2(640, 360), 0.38, 0.4, 1.0);
    composer.addPass(new RenderPass(scene, camera));
    composer.addPass(bloom);
    composer.addPass(new OutputPass());
    return {
      render() {
        composer.render();
      },
      resize(width, height, ratio) {
        composer.setPixelRatio(ratio);
        composer.setSize(width, height);
      },
      target: composer.renderTarget1,
      unseen() {
        composer.renderToScreen = false;
        composer.render();
        composer.renderToScreen = true;
      },
    };
  } catch {
    return null;
  }
}
