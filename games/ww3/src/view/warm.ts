import {
  HalfFloatType,
  Light,
  Line,
  Material,
  Mesh,
  InstancedMesh,
  type Object3D,
  type PerspectiveCamera,
  Points,
  type Scene,
  SkinnedMesh,
  Sprite,
  WebGLRenderTarget,
  type WebGLRenderer,
} from "three";

// Getting ready ahead of time. The first time anything is drawn the browser has to make its shader and send its shape and pictures over,
// and a new place's worth of that at once stops the picture dead for a moment. So while the opening and the Fate Gate are on, the places
// that come after them are made ready a little a frame: first their shaders are asked for, which browsers make on the side; then, once
// those are made, each thing is drawn once onto a picture too small to matter. It goes in rounds: what the gate still has hidden, with
// the gate's lights; then everywhere else without them, as it will be when those places are on.

export type Drawn = Line | Mesh | Points | Sprite;
const drawn = (object: Object3D): object is Drawn =>
  object instanceof Mesh ||
  object instanceof Points ||
  object instanceof Line ||
  object instanceof Sprite;

// A layer nothing else is on: what is being made ready is put there alone.
const own = 30;

const materialsOf = ({ material }: Drawn): readonly Material[] =>
  Array.isArray(material) ? material : [material];

// What a thing's shader depends on besides its surface: things alike in all this share one.
function kindOf(object: Drawn): string {
  const bits = [
    object instanceof InstancedMesh,
    object instanceof InstancedMesh && object.instanceColor !== null,
    object instanceof SkinnedMesh,
  ];
  const morphs = object.geometry.morphAttributes.position?.length ?? 0;
  return `${materialsOf(object)
    .map(({ uuid }) => uuid)
    .join()}|${bits.map(Number).join("")}|${String(morphs)}`;
}

// As much of a renderer as this needs.
export type Readying = Pick<
  WebGLRenderer,
  | "compileAsync"
  | "getRenderTarget"
  | "render"
  | "setRenderTarget"
  | "shadowMap"
>;

export interface Warmer {
  // Makes more ready for about `most` milliseconds; false once there is nothing left to.
  step(renderer: Readying, most: number): boolean;
}

export interface Round {
  readonly places: () => readonly Object3D[];
  // What is left out of the picture meanwhile, lights and all.
  readonly without: readonly Object3D[];
}

// First what is on at the start, with `always` (what is in every place, under any lights); then everything else in the world, without it.
export const roundsOf = (
  world: Object3D,
  first: readonly Object3D[],
  always: Object3D,
): readonly Round[] => [
  { places: () => [...first, always], without: [] },
  {
    places: () => world.children.filter((one) => !first.includes(one)),
    without: first,
  },
];

export function createWarmer(
  scene: Scene,
  camera: PerspectiveCamera,
  rounds: readonly Round[],
  samples: number,
  // One of each kind of thing that throws a shadow, where there are shadows at all (`shades.ts`).
  shades: readonly Drawn[] = [],
): Warmer {
  let thrown = 0;
  let round = 0;
  let shaders: Drawn[] | null = null;
  const things: Drawn[] = [];
  let making = 0;
  const target = new WebGLRenderTarget(4, 4, { samples, type: HalfFloatType });
  const list = ({ places }: Round): Drawn[] => {
    const seen = new Set<string>();
    const first: Drawn[] = [];
    for (const place of places())
      place.traverse((object) => {
        if (!drawn(object)) return;
        things.push(object);
        const kind = kindOf(object);
        if (!seen.has(kind)) first.push(object);
        seen.add(kind);
      });
    scene.traverse((object) => {
      if (object instanceof Light) object.layers.enable(own);
    });
    return first;
  };
  // Runs `work` with everything put back afterwards as it was.
  const aside = (
    renderer: Readying,
    { without }: Round,
    work: () => void,
  ): void => {
    const back: (() => void)[] = [];
    for (const one of without) {
      const { visible } = one;
      one.visible = false;
      back.push(() => {
        one.visible = visible;
      });
    }
    const on = renderer.getRenderTarget();
    const { autoUpdate } = renderer.shadowMap;
    const { mask } = camera.layers;
    renderer.setRenderTarget(target);
    renderer.shadowMap.autoUpdate = false;
    try {
      work();
    } finally {
      renderer.setRenderTarget(on);
      renderer.shadowMap.autoUpdate = autoUpdate;
      camera.layers.mask = mask;
      for (const one of back) one();
    }
  };
  const drawOnce = (renderer: Readying, some: readonly Drawn[]): void => {
    const back: (() => void)[] = [];
    for (const one of some) {
      const { frustumCulled, layers } = one;
      const { mask } = layers;
      one.frustumCulled = false;
      layers.set(own);
      back.push(() => {
        one.frustumCulled = frustumCulled;
        layers.mask = mask;
      });
      for (let up: Object3D | null = one; up !== null; up = up.parent) {
        const at = up;
        if (at.visible) continue;
        at.visible = true;
        back.push(() => {
          at.visible = false;
        });
      }
    }
    camera.layers.set(own);
    scene.matrixWorldAutoUpdate = false;
    renderer.render(scene, camera);
    scene.matrixWorldAutoUpdate = true;
    for (const one of back.reverse()) one();
  };
  return {
    step(renderer, most) {
      const now = rounds[round];
      if (now === undefined) return false;
      const shade = shades[thrown];
      if (shade !== undefined) {
        thrown += 1;
        aside(renderer, now, () => {
          renderer.shadowMap.autoUpdate = true;
          drawOnce(renderer, [shade]);
        });
        return true;
      }
      shaders ??= list(now);
      const until = performance.now() + most;
      aside(renderer, now, () => {
        while (performance.now() < until) {
          const next = shaders?.shift();
          if (next !== undefined) {
            making += 1;
            const made = (): void => {
              making -= 1;
            };
            renderer.compileAsync(next, camera, scene).then(made, made);
          } else if (making === 0 && things.length > 0)
            drawOnce(renderer, things.splice(0, 6));
          else return;
        }
      });
      if (shaders.length === 0 && things.length === 0) {
        round += 1;
        thrown = 0;
        shaders = null;
        if (round === rounds.length) target.dispose();
      }
      return true;
    },
  };
}
