import {
  AnimationClip,
  type Group,
  type KeyframeTrack,
  Mesh,
  type Object3D,
  QuaternionKeyframeTrack,
  SRGBColorSpace,
  Texture,
  VectorKeyframeTrack,
} from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

import type { DragonId } from "./catalog.ts";
import clipData from "./data/clips.json" with { type: "json" };
import { type PackedMaterial, packs } from "./packs.ts";
import { rehang } from "./rig-map.ts";

// Reading the official dragons from inside the game's own script (its frame can download nothing): each model is parsed from memory once,
// its skeleton re-hung (rig-map.ts), and its textures decoded from their data (an image from data is all the frame allows); the official
// clips are built once and fit every dragon, as they all share one skeleton.
export interface DragonModel {
  readonly scene: Group;
  // Each material's textures and settings, by the material's name in the model.
  readonly looks: ReadonlyMap<string, Look>;
}

export interface Look {
  readonly map: Texture | null;
  readonly normalMap: Texture | null;
  readonly blend: boolean;
  readonly double: boolean;
}

export function bytesOf(base64: string): ArrayBuffer {
  const text = atob(base64);
  const bytes = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i += 1) bytes[i] = text.charCodeAt(i);
  return bytes.buffer;
}

// Re-hangs each bone from its new parent, keeping it exactly where it is.
export function rehangBones(scene: Object3D): void {
  scene.updateMatrixWorld(true);
  const named = new Map<string, Object3D>();
  scene.traverse((object) => named.set(object.name, object));
  for (const [child, parent] of Object.entries(rehang)) {
    const bone = named.get(child);
    const holder = named.get(parent);
    if (bone !== undefined && holder !== undefined) holder.attach(bone);
  }
  scene.updateMatrixWorld(true);
}

// A texture from image data, or null where there is no image to draw it with (as in the tests).
export async function textureOf(
  data: string | undefined,
  colour: boolean,
): Promise<Texture | null> {
  if (data === undefined || typeof Image === "undefined") return null;
  const image = new Image();
  image.src = data;
  try {
    await image.decode();
  } catch {
    return null;
  }
  const texture = new Texture(image);
  texture.flipY = false;
  if (colour) texture.colorSpace = SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

async function lookOf(packed: PackedMaterial): Promise<Look> {
  const [map, normalMap] = await Promise.all([
    textureOf(packed.map, true),
    textureOf(packed.normalMap, false),
  ]);
  return { blend: packed.blend, double: packed.double, map, normalMap };
}

const loading = new Map<DragonId, Promise<DragonModel>>();

export function loadDragon(id: DragonId): Promise<DragonModel> {
  const known = loading.get(id);
  if (known !== undefined) return known;
  const pack = packs[id];
  const made = Promise.all([
    new GLTFLoader().parseAsync(bytesOf(pack.glb), ""),
    Promise.all(
      Object.entries(pack.materials).map(
        async ([name, packed]) => [name, await lookOf(packed)] as const,
      ),
    ),
  ]).then(([gltf, looks]) => {
    rehangBones(gltf.scene);
    gltf.scene.traverse((object) => {
      if (object instanceof Mesh) object.name ||= "part";
    });
    return { looks: new Map(looks), scene: gltf.scene };
  });
  loading.set(id, made);
  return made;
}

// The official clips, built once: the nine idles (sitting and looking about, surprised, grooming, sneezing, yawning, scratching and
// breathing), the jump, and the sitting and standing poses.
export const idleClipNames = [
  "Sit_Idle",
  "Sit_Look_Around_A",
  "Sit_Look_Around_B",
  "Sit_Surprised",
  "Sit_Groom",
  "Sit_Sneeze",
  "Yawn",
  "Scratch",
  "Breath",
] as const;
export type ClipName =
  (typeof idleClipNames)[number] | "Jump" | "Pose_Sit" | "Pose_Stand";

const decode = (base64: string): ArrayBuffer => bytesOf(base64);
let built: ReadonlyMap<string, AnimationClip> | null = null;

export function officialClips(): ReadonlyMap<string, AnimationClip> {
  if (built !== null) return built;
  const fps = clipData.fps;
  const clips = new Map<string, AnimationClip>();
  for (const [name, clip] of Object.entries(clipData.clips)) {
    const tracks: KeyframeTrack[] = [];
    for (const track of clip.tracks) {
      const [bone = "", path = "", timesData = "", valuesData = ""] = track;
      const times = Array.from(
        new Uint16Array(decode(timesData)),
        (f) => f / fps,
      );
      if (path === "q") {
        const values = Array.from(
          new Int16Array(decode(valuesData)),
          (v) => v / 32767,
        );
        tracks.push(
          new QuaternionKeyframeTrack(`${bone}.quaternion`, times, values),
        );
      } else {
        const values = Array.from(new Float32Array(decode(valuesData)));
        tracks.push(
          new VectorKeyframeTrack(
            `${bone}.${path === "p" ? "position" : "scale"}`,
            times,
            values,
          ),
        );
      }
    }
    clips.set(
      name,
      new AnimationClip(name, Math.max(0, (clip.frames - 1) / fps), tracks),
    );
  }
  built = clips;
  return clips;
}
