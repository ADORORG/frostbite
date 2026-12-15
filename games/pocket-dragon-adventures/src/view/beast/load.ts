import { type Group, SkinnedMesh } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

import model from "./model.json" with { type: "json" };

// The tiger dragon as it was sculpted and rigged in Blender (see README: the model and how it is remade), carried inside the game's own
// script: the game's frame can download nothing, so the model travels as base64 in the bundle and is read from memory here, once.
// The fur's paint channels arrive as its two sets of texture coordinates; they are renamed to what the fur's shader reads.
function bytesOf(base64: string): ArrayBuffer {
  const text = atob(base64);
  const bytes = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i += 1) bytes[i] = text.charCodeAt(i);
  return bytes.buffer;
}

function renamePaint(scene: Group): void {
  scene.traverse((object) => {
    if (!(object instanceof SkinnedMesh) || object.name !== "Fur") return;
    const geometry = object.geometry;
    const a = geometry.getAttribute("uv");
    const b = geometry.getAttribute("uv1");
    if (a !== undefined) geometry.setAttribute("paintA", a);
    if (b !== undefined) geometry.setAttribute("paintB", b);
    geometry.deleteAttribute("uv");
    geometry.deleteAttribute("uv1");
  });
}

let loading: Promise<Group> | null = null;

export function loadBeast(): Promise<Group> {
  loading ??= new GLTFLoader()
    .parseAsync(bytesOf(model.glb), "")
    .then((gltf) => {
      renamePaint(gltf.scene);
      return gltf.scene;
    });
  return loading;
}
