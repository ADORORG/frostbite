import {
  type AmbientLight,
  type DirectionalLight,
  FogExp2,
  HalfFloatType,
  Light,
  type Object3D,
  PerspectiveCamera,
  PointLight,
  type Scene,
  Vector3,
  type WebGLRenderer,
  WebGLRenderTarget,
} from "three";

import type { HeroId } from "../rules/constants.ts";
import type { Character } from "./body/character.ts";
import type { Expression } from "./body/face.ts";
import { both, hand } from "./body/keys.ts";
import { folded } from "./body/poses.ts";
import type { Pose } from "./body/rig.ts";
import { developed } from "./developing.ts";
import { tall } from "./matter.ts";
import type { Tone } from "./palette.ts";

// One of the family alone, on nothing, for the front of a card: posed as only they would stand, lit like a film poster (a warm key from one
// side, a cold edge from the other), and filmed with a long lens from the hips up.
interface Sitting {
  readonly expression: Expression;
  readonly pose: Pose;
  // How far round they are turned from the lens.
  readonly turned: number;
  // How much of their height is in the picture, and where its middle is (both in their heights).
  readonly tall: number;
  readonly middle: number;
}

export const sittings: Readonly<Record<HeroId, Sitting>> = {
  ali: {
    expression: "smile",
    middle: 0.84,
    pose: {
      ...both({ ...hand(0.2, 0.3), "arm.side": 0.14, elbow: 0.3 }),
      "arm.frontL": 0.42,
      "arm.sideL": 0.12,
      "arm.twistL": -0.78,
      elbowL: 1.95,
      "chest.bend": -0.06,
      "head.tilt": 0.06,
    },
    tall: 0.62,
    turned: -0.3,
  },
  heerah: {
    expression: "smile",
    middle: 0.84,
    pose: {
      ...both({ ...hand(0.2, 0.3), "arm.side": 0.14, elbow: 0.3 }),
      "arm.frontR": 0.55,
      "arm.twistR": -0.75,
      elbowR: 1.95,
      "chest.bend": -0.06,
      "head.tilt": -0.08,
      "hips.roll": -0.08,
    },
    tall: 0.64,
    turned: 0.34,
  },
  kai: {
    expression: "smirk",
    middle: 0.76,
    pose: { ...folded, "head.tilt": 0.12, "hips.roll": 0.07 },
    tall: 0.62,
    turned: 0.34,
  },
  zora: {
    expression: "smile",
    middle: 0.84,
    pose: {
      ...both({
        ...hand(0.2, 0.5),
        "arm.front": 0.5,
        "arm.side": 0.34,
        "arm.twist": -0.35,
        elbow: 2,
        "fore.twist": 0.5,
      }),
      "chest.bend": -0.06,
      "head.tilt": -0.1,
    },
    tall: 0.76,
    turned: -0.26,
  },
};

// A layer only the one being filmed is on. The lights are on it too, so there are as many as ever and no shader is built again.
const alone = 7;

export interface Studio {
  readonly key: DirectionalLight;
  readonly fill: AmbientLight;
  readonly renderer: WebGLRenderer;
  readonly scene: Scene;
}

export function filmAlone(
  studio: Studio,
  character: Character,
  tone: Tone,
  size: number,
  close = false,
): HTMLCanvasElement | null {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const pen = canvas.getContext("2d");
  if (pen === null) return null;
  const { fill, key, renderer, scene } = studio;
  const whole = sittings[character.hero];
  // Close, it is their face and as much of their hair as there is room for, looking up at whoever they talk to.
  const sitting = close
    ? {
        ...whole,
        expression: "smile" as const,
        middle: 0.925,
        tall: 0.27,
        turned: whole.turned * 0.7,
      }
    : whole;
  const { height } = character;
  const lens = new PerspectiveCamera(17, 1, 0.5, 30);
  const far = (sitting.tall * height) / 2 / Math.tan((8.5 * Math.PI) / 180);
  const look = new Vector3(0, sitting.middle * height, 0);
  lens.position.set(
    -Math.sin(sitting.turned) * far,
    look.y - 0.04 * far,
    Math.cos(sitting.turned) * far,
  );
  lens.lookAt(look);
  lens.layers.set(alone);
  const lamps: Light[] = [];
  scene.traverse((one: Object3D) => {
    if (one instanceof Light) lamps.push(one);
  });
  character.root.traverse((one) => one.layers.enable(alone));
  const points = lamps.filter((lamp) => lamp instanceof PointLight).slice(0, 2);
  const kept = [key, fill, ...points].map((lamp) => ({
    at: lamp.position.clone(),
    colour: lamp.color.clone(),
    lamp,
    much: lamp.intensity,
    parent: lamp.parent,
  }));
  const { background, environmentIntensity, fog } = scene;
  const [solid, coloured] = [tone.fade?.value ?? 1, tone.value];
  const seen = character.root.visible;
  const thick = fog instanceof FogExp2 ? fog.density : 0;
  const aimed = key.target.position.clone();
  const target = new WebGLRenderTarget(size, size, {
    samples: 4,
    type: HalfFloatType,
  });
  const read = new Uint16Array(size * size * 4);
  const clear = renderer.getClearAlpha();
  const high = tall.value;
  try {
    // Whole, and in full colour, whatever the camera or a sly snake has done to them.
    if (tone.fade !== undefined) tone.fade.value = 1;
    tone.value = 1;
    character.root.visible = true;
    for (const lamp of lamps) lamp.layers.enable(alone);
    // The key, warm, high and to one side; two of the house's lamps borrowed for the edges, one cold, one gold.
    const side = sitting.turned > 0 ? 1 : -1;
    key.color.set("#ffe2bd");
    key.intensity = 2.5;
    key.position.set(-side * 2.6 + lens.position.x * 0.5, height + 2.6, 4.4);
    key.target.position.set(0, height * 0.6, 0);
    key.target.updateMatrixWorld(true);
    fill.intensity = 0.35;
    points.forEach((lamp, k) => {
      scene.add(lamp);
      lamp.color.set(k === 0 ? "#8ab4ff" : "#ffb45a");
      lamp.intensity = k === 0 ? 34 : 22;
      lamp.position.set((k === 0 ? side : -side) * 1.5, height + 0.35, -1.7);
    });
    tall.value = size;
    scene.background = null;
    scene.environmentIntensity = 0.62;
    if (fog instanceof FogExp2) fog.density = 0;
    renderer.setClearAlpha(0);
    character.pose({ ...sitting, lookAt: lens.position }, () => {
      renderer.setRenderTarget(target);
      renderer.clear();
      renderer.render(scene, lens);
      renderer.readRenderTargetPixels(target, 0, 0, size, size, read);
    });
    const picture = pen.createImageData(size, size);
    developed(read, size, picture.data);
    pen.putImageData(picture, 0, 0);
    return canvas;
  } catch {
    return null;
  } finally {
    renderer.setRenderTarget(null);
    renderer.setClearAlpha(clear);
    tall.value = high;
    target.dispose();
    for (const { at, colour, lamp, much, parent } of kept) {
      parent?.add(lamp);
      lamp.position.copy(at);
      lamp.color.copy(colour);
      lamp.intensity = much;
    }
    if (tone.fade !== undefined) tone.fade.value = solid;
    tone.value = coloured;
    character.root.visible = seen;
    key.target.position.copy(aimed);
    scene.background = background;
    scene.environmentIntensity = environmentIntensity;
    if (fog instanceof FogExp2) fog.density = thick;
    character.root.traverse((one) => one.layers.disable(alone));
    for (const lamp of lamps) lamp.layers.disable(alone);
  }
}
