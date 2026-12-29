import {
  ACESFilmicToneMapping,
  Color,
  DirectionalLight,
  Fog,
  HemisphereLight,
  PCFShadowMap,
  PerspectiveCamera,
  PointLight,
  Scene,
  SRGBColorSpace,
  Vector3,
  WebGLRenderer,
} from "three";

import type { Place } from "./land/places.ts";

// The stage every scene is played on: the renderer, the haze, a fill of sky and snow, one great light low behind the scene that casts the
// shadows and edges everything with light, a soft one from the front so that no face is dark, and one warm light that waits for the crystal
// flash; all of them in the colours of the round's place. It sizes itself to its box and steps its quality down (and back up) by how long
// frames really take, so a phone stays smooth.
export const night = new Color("#0B0A08");

export interface Quality {
  readonly level: number;
  readonly pixelRatio: number;
  readonly shadows: number;
  readonly snow: number;
}

const ladder: readonly Quality[] = [
  { level: 0, pixelRatio: 0.85, shadows: 0, snow: 250 },
  { level: 1, pixelRatio: 1.25, shadows: 1024, snow: 600 },
  { level: 2, pixelRatio: 1.6, shadows: 1024, snow: 1000 },
  { level: 3, pixelRatio: 2, shadows: 2048, snow: 1500 },
];

// The most pixels a screen drawn in software is given, however big the page: at the lowest step a wide window still had seven hundred thousand,
// which took so long to draw that a key pressed waited seconds for its answer.
export const softwarePixels = 120_000;

// The parts of three's renderer the stage uses, so a test can stand in for it.
export type StageRenderer = Pick<
  WebGLRenderer,
  | "domElement"
  | "outputColorSpace"
  | "render"
  | "setClearColor"
  | "setPixelRatio"
  | "setSize"
  | "shadowMap"
  | "toneMapping"
  | "toneMappingExposure"
> &
  Partial<Pick<WebGLRenderer, "compile">>;

export interface Stage {
  readonly camera: PerspectiveCamera;
  readonly flash: PointLight;
  readonly moon: DirectionalLight;
  readonly quality: () => Quality;
  readonly renderer: StageRenderer;
  readonly scene: Scene;
  readonly sky: HemisphereLight;
  // The light of a round's place.
  readonly show: (place: Place) => void;
  // Follows the moon's shadow to a point on the floor, so the shadows near the player stay sharp.
  readonly aim: (at: Vector3) => void;
  readonly frameTook: (ms: number) => void;
  readonly onQuality: (listener: (quality: Quality) => void) => void;
  readonly render: () => void;
  // Makes every shader the scene has, before anybody is waiting for one.
  readonly warm: () => void;
  readonly resize: () => void;
}

// What the browser says draws the screen. A software renderer (SwiftShader, llvmpipe, the basic display driver) draws every pixel on the
// processor, so the stage starts at its lowest step there instead of finding out from two seconds of slow frames.
export type RendererInfo = Pick<
  WebGL2RenderingContext,
  "RENDERER" | "getParameter"
> & {
  getExtension(
    name: "WEBGL_debug_renderer_info",
  ): WEBGL_debug_renderer_info | null;
};

export function rendererName(context: RendererInfo): string {
  const info = context.getExtension("WEBGL_debug_renderer_info");
  const name: unknown = context.getParameter(
    info === null ? context.RENDERER : info.UNMASKED_RENDERER_WEBGL,
  );
  return typeof name === "string" ? name : "";
}

export const drawsInSoftware = (name: string): boolean =>
  /swiftshader|llvmpipe|softpipe|software|basic render/iu.test(name);

// Asks a scratch canvas what would draw the screen, then lets that context go, so the real one can be made to suit it: no smoothing of
// edges where every pixel is drawn on the processor.
function probeRenderer(): string {
  const probe = document.createElement("canvas").getContext("webgl2");
  if (!(probe instanceof WebGL2RenderingContext)) return "";
  const name = rendererName(probe);
  probe.getExtension("WEBGL_lose_context")?.loseContext();
  return name;
}

export function createStage(
  canvas: HTMLCanvasElement,
  touch: boolean,
): Stage | null {
  if (typeof WebGL2RenderingContext === "undefined") return null;
  const software = drawsInSoftware(probeRenderer());
  const smooth = !touch && !software;
  const context = canvas.getContext("webgl2", {
    alpha: false,
    antialias: smooth,
    powerPreference: "high-performance",
  });
  if (!(context instanceof WebGL2RenderingContext)) return null;
  try {
    return buildStage(
      new WebGLRenderer({ antialias: smooth, canvas, context }),
      touch,
      window.location.search,
      software || drawsInSoftware(rendererName(context)),
    );
  } catch {
    return null;
  }
}

// The stage around a renderer: `ask` is the page's query, where `?quality=0` to `3` asks for a quality, and `software` says the screen is
// drawn without a graphics chip.
export function buildStage(
  renderer: StageRenderer,
  touch: boolean,
  ask: string,
  software = false,
): Stage {
  renderer.setClearColor(night);
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;

  const scene = new Scene();
  scene.background = night;
  const haze = new Fog(night.getHex(), 22, 58);
  scene.fog = haze;
  const camera = new PerspectiveCamera(50, 16 / 9, 0.1, 220);

  const sky = new HemisphereLight("#cfe8ff", "#1b2633", 1.25);
  scene.add(sky);
  const moon = new DirectionalLight("#e2efff", 2.1);
  moon.position.set(-7, 15, 9);
  moon.shadow.camera.left = -13;
  moon.shadow.camera.right = 13;
  moon.shadow.camera.top = 13;
  moon.shadow.camera.bottom = -13;
  moon.shadow.camera.near = 1;
  moon.shadow.camera.far = 45;
  moon.shadow.bias = -0.0008;
  moon.shadow.normalBias = 0.03;
  scene.add(moon, moon.target);
  // From the camera's side, with no shadow: a face is never dark.
  const front = new DirectionalLight("#ffffff", 0.9);
  front.position.set(3, 5, 10);
  scene.add(front);
  const towards = new Vector3(-7, 15, 9);
  const flash = new PointLight("#F7931A", 0, 7, 1.6);
  scene.add(flash);

  // A page can ask for a quality (`?quality=0` to `3`); otherwise a screen drawn in software starts at the bottom, a phone one step down,
  // and the ladder moves from there.
  const asked = Number(new URLSearchParams(ask).get("quality") ?? "-1");
  const asksForOne =
    Number.isInteger(asked) && asked >= 0 && asked < ladder.length;
  let level = asksForOne ? asked : software ? 0 : touch ? 2 : 3;
  let slow = 0;
  let quick = 0;
  let average = 16;
  const listeners: ((quality: Quality) => void)[] = [];
  const current = (): Quality =>
    ladder[level] ?? { level: 1, pixelRatio: 1, shadows: 1024, snow: 600 };

  const resize = (): void => {
    const box = renderer.domElement.parentElement ?? renderer.domElement;
    const width = Math.max(1, box.clientWidth);
    const height = Math.max(1, box.clientHeight);
    const most =
      software && !asksForOne
        ? Math.sqrt(softwarePixels / (width * height))
        : Number.POSITIVE_INFINITY;
    renderer.setPixelRatio(
      Math.min(window.devicePixelRatio || 1, current().pixelRatio, most),
    );
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    // A tall phone sees less from side to side, so it stands a little further back in field of view.
    camera.fov = camera.aspect < 1 ? 64 : 50;
    camera.updateProjectionMatrix();
  };

  const apply = (): void => {
    const quality = current();
    renderer.shadowMap.enabled = quality.shadows > 0;
    moon.castShadow = quality.shadows > 0;
    if (quality.shadows > 0 && moon.shadow.mapSize.x !== quality.shadows) {
      moon.shadow.mapSize.set(quality.shadows, quality.shadows);
      moon.shadow.map?.dispose();
      moon.shadow.map = null;
    }
    resize();
    for (const listener of listeners) listener(quality);
  };
  apply();

  return {
    aim(at) {
      moon.position.copy(at).add(towards);
      moon.target.position.copy(at);
    },
    camera,
    flash,
    // Every frame says how long it took. Two slow seconds step down; eight quick ones step back up. Time is counted, not frames, so a slow
    // device (whose frames are few) steps down as soon as a quick one would; one long pause (a hidden tab) counts as half a second at most.
    frameTook(ms) {
      const took = Math.min(ms, 500);
      average += (Math.min(ms, 100) - average) * 0.05;
      slow = average > 22 ? slow + took : 0;
      quick = average < 12 ? quick + took : 0;
      if (slow > 2000 && level > 0) {
        level -= 1;
        slow = 0;
        apply();
      } else if (quick > 8000 && level < ladder.length - 1 && !touch) {
        level += 1;
        quick = 0;
        apply();
      }
    },
    moon,
    onQuality(listener) {
      listeners.push(listener);
      listener(current());
    },
    quality: current,
    render: () => renderer.render(scene, camera),
    renderer,
    resize,
    scene,
    show(place) {
      towards.copy(place.sun).setLength(20);
      moon.color.copy(place.key);
      moon.intensity = place.bright;
      sky.color.copy(place.above);
      sky.groundColor.copy(place.below);
      sky.intensity = place.fill;
      front.color.copy(place.key).lerp(place.above, 0.4);
      haze.color.copy(place.horizon);
      [haze.near, haze.far] = place.fog;
    },
    sky,
    warm: () => void renderer.compile?.(scene, camera),
  };
}
