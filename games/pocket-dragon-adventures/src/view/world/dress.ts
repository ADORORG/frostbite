import {
  DoubleSide,
  FrontSide,
  type Material,
  Mesh,
  MeshStandardMaterial,
  type Object3D,
} from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

import { eggs, vines } from "../../rules/level.ts";
import { bytesOf } from "../dragons/load.ts";
import { beckoning } from "../fx/beckon.ts";
import props from "./data/props.json" with { type: "json" };
import type { Depths } from "./depths.ts";

// The Depths' furniture, modelled in Blender: the portcullis of heavy forged bars on riveted straps with spiked feet, the shrine gate as a
// carved slab bound with studded iron, the fire pits (a fluted stone column under a thick-rimmed iron bowl of coals on curled brackets),
// the glyph statues with their recessed panels and capstones, the egg altars (a twisted fluted shaft and a dish of stone claws), and the
// vine curtains of thick twisted vines thick with leaves. They come in once loaded, in place of the simple shapes the Depths are built
// with, and take over those shapes' jobs (the portcullis still rises, the coals still glow, the curtains still burn away). The stone
// takes the Depths' own stone, tinted by the model's moss and grime.
export type PropName =
  "Portcullis" | "ShrineGate" | "Brazier" | "RuneStone" | "Altar" | "Vines";

export type PropModels = ReadonlyMap<PropName, Object3D>;

const names: readonly PropName[] = [
  "Portcullis",
  "ShrineGate",
  "Brazier",
  "RuneStone",
  "Altar",
  "Vines",
];

let loading: Promise<PropModels> | null = null;

export function loadProps(): Promise<PropModels> {
  loading ??= new GLTFLoader()
    .parseAsync(bytesOf(props.glb), "")
    .then((gltf) => {
      const found = new Map<PropName, Object3D>();
      for (const name of names) {
        const part = gltf.scene.getObjectByName(name);
        if (part !== undefined) found.set(name, part);
      }
      return found;
    });
  return loading;
}

const isStandard = (material: Material): material is MeshStandardMaterial =>
  material instanceof MeshStandardMaterial;

// Those the dragon can use or burn: they glow as it comes near (see `fx/beckon.ts`).
const beckons: ReadonlySet<PropName> = new Set([
  "Brazier",
  "RuneStone",
  "Altar",
  "Vines",
]);

// A copy of a model, its stone turned to the Depths' stone (tinted by the model's colours) and every part casting shadows.
function copyOf(
  model: Object3D,
  stone: MeshStandardMaterial,
  glows: boolean,
): Object3D {
  const made = model.clone(true);
  made.position.set(0, 0, 0);
  const tinted = stone.clone();
  tinted.vertexColors = true;
  if (glows) beckoning(tinted);
  made.traverse((part) => {
    if (!(part instanceof Mesh) || Array.isArray(part.material)) return;
    const material: Material = part.material;
    part.castShadow = true;
    part.receiveShadow = true;
    if (material.name === "DP_Stone") part.material = tinted;
    else if (isStandard(material)) {
      const own = material.clone();
      if (glows) beckoning(own);
      own.side = material.name === "DP_Leaf" ? DoubleSide : FrontSide;
      // The Depths keep their reflections low, so bare metal would show black: the iron is lit more like forged, oiled iron.
      if (material.name === "DP_Iron") {
        own.metalness = 0.45;
        own.roughness = 0.5;
        own.color.setScalar(2.4);
      }
      part.material = own;
    }
  });
  return made;
}

const hideShapes = (group: Object3D, keep: (part: Object3D) => boolean) => {
  for (const child of group.children) if (!keep(child)) child.visible = false;
};

// Puts the models in the Depths in place of the simple shapes; returns how many it placed.
export function dressDepths(depths: Depths, models: PropModels): number {
  const stone = depths.kit.darkStone;
  let placed = 0;
  const add = (name: PropName, into: Object3D): Object3D | null => {
    const model = models.get(name);
    if (model === undefined) return null;
    const made = copyOf(model, stone, beckons.has(name));
    into.add(made);
    placed += 1;
    return made;
  };
  // The portcullis: its width runs across the sanctum's door (along z).
  const bars = depths.gates.portcullis;
  hideShapes(bars, () => false);
  const portcullis = add("Portcullis", bars);
  if (portcullis !== null) portcullis.rotation.y = Math.PI / 2;
  // The shrine gate keeps its glowing rings.
  const gate = depths.gates.shrineGate;
  const slab = gate.children[0];
  if (slab !== undefined) slab.visible = false;
  add("ShrineGate", gate);
  // The fire pits: the model's coals share the coals' own material, so they still warm and blaze.
  for (const coals of depths.props.coals) {
    const pit = coals.parent;
    if (pit === null) continue;
    hideShapes(pit, () => false);
    const made = add("Brazier", pit);
    made?.traverse((part) => {
      if (part instanceof Mesh && part.name.includes("Coals"))
        part.material = coals.material;
    });
  }
  // The glyph statues keep their glyphs, set into the carved panels.
  for (const glyphs of depths.props.glyphs) {
    const statue = glyphs.parent;
    if (statue === null) continue;
    hideShapes(
      statue,
      (part) => part instanceof Mesh && part.material === glyphs.material,
    );
    for (const child of statue.children)
      if (child.visible) child.position.z = Math.sign(child.position.z) * 0.147;
    add("RuneStone", statue);
  }
  // The egg altars, in place of the plain stands under the violet and cyan eggs.
  for (const point of eggs.slice(0, 2)) {
    const stand = depths.props.group.children.find(
      (part) =>
        part instanceof Mesh &&
        part.position.y === 0 &&
        Math.abs(part.position.x - point.x / 1000) < 0.01 &&
        Math.abs(part.position.z - point.z / 1000) < 0.01,
    );
    if (stand === undefined) continue;
    stand.visible = false;
    const altar = add("Altar", depths.props.group);
    altar?.position.copy(stand.position);
  }
  // The vine curtains: the model hangs in each, stretched to its doorway; the leaves the curtain was drawn with stand aside.
  depths.greenery.curtains.forEach((curtain, index) => {
    const vine = vines[index];
    if (vine === undefined) return;
    curtain.count = 0;
    const made = add("Vines", curtain);
    if (made === null) return;
    const alongX = vine.x1 - vine.x0 > vine.z1 - vine.z0;
    const span = (alongX ? vine.x1 - vine.x0 : vine.z1 - vine.z0) / 1000;
    made.position.set(
      (vine.x0 + vine.x1) / 2000 - curtain.position.x,
      0,
      (vine.z0 + vine.z1) / 2000 - curtain.position.z,
    );
    made.rotation.y = alongX ? 0 : Math.PI / 2;
    made.scale.set(span / 4, index === 0 ? 1 : 0.9, 1);
  });
  return placed;
}
