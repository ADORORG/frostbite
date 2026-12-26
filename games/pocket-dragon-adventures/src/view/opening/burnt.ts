import {
  type BufferGeometry,
  Color,
  Float32BufferAttribute,
  Mesh,
  MeshStandardMaterial,
  RepeatWrapping,
  type Texture,
  Vector3,
} from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

import { bytesOf, textureOf } from "../dragons/load.ts";
import burnt from "./data/burnt.json" with { type: "json" };

// The burning forest's pieces, modelled in Blender: a charred tree snapped at its foot, its splintered stump, a whole tree as it stands in
// the forest, two boulders, the pieces the first breaks into, and three thorny vines; with tiling pictures of charred bark, scorched rock
// and burnt earth. Each picture has its embers apart, and each model says at every point how hot it burns there, so the cracks glow and
// breathe like the inside of a log fire while the faces stay black.
export type PieceName =
  | "Tree"
  | "Stump"
  | "Grown"
  | "BoulderA"
  | "BoulderB"
  | "Thorn0"
  | "Thorn1"
  | "Thorn2";

export interface Shard {
  readonly geometry: BufferGeometry;
  readonly at: Vector3;
}

export interface Burnt {
  piece(name: PieceName): BufferGeometry;
  readonly shards: readonly Shard[];
  readonly bark: MeshStandardMaterial;
  readonly rock: MeshStandardMaterial;
  readonly earth: MeshStandardMaterial;
  // Where flames stand on the tree (in its own frame) and how big each is.
  readonly flames: readonly { readonly at: Vector3; readonly size: number }[];
  // The seconds the embers breathe by, and how hot everything burns.
  readonly clock: { value: number };
  readonly heat: { value: number };
}

type LookName = keyof typeof burnt.looks;

const emberChunk = `
#ifdef USE_EMISSIVEMAP
  float ember = texture2D( emissiveMap, vEmissiveMapUv ).r;
#else
  float ember = 0.0;
#endif
#ifdef USE_COLOR_ALPHA
  ember *= vColor.a * 1.5;
#endif
  float breathe = 0.72 + 0.28 * sin( emberClock * 2.3 + vEmberAt.x * 2.1 + vEmberAt.y * 1.3 ) * sin( emberClock * 1.4 - vEmberAt.z * 1.7 );
  // Only the hearts of the cracks glow: most of the wood is black.
  ember = ember * ember * breathe * emberHeat;
  totalEmissiveRadiance = mix( vec3( 1.0, 0.09, 0.01 ), vec3( 1.0, 0.46, 0.12 ), clamp( ember, 0.0, 1.0 ) ) * ember * emberGlow;
`;

async function lookOf(name: LookName): Promise<(Texture | null)[]> {
  const look = burnt.looks[name];
  const textures = await Promise.all([
    textureOf(look.map, true),
    textureOf(look.normal, false),
    textureOf(look.ember, false),
  ]);
  for (const texture of textures) {
    if (texture === null) continue;
    texture.wrapS = RepeatWrapping;
    texture.wrapT = RepeatWrapping;
    texture.anisotropy = 4;
  }
  return textures;
}

function material(
  [map, normalMap, ember]: readonly (Texture | null)[],
  glow: number,
  relief: number,
  clock: { value: number },
  heat: { value: number },
): MeshStandardMaterial {
  const made = new MeshStandardMaterial({
    emissive: new Color("#ffffff"),
    emissiveMap: ember ?? null,
    map: map ?? null,
    normalMap: normalMap ?? null,
    roughness: 0.88,
    vertexColors: true,
  });
  made.normalScale.setScalar(relief);
  made.onBeforeCompile = (shader) => {
    shader.uniforms.emberClock = clock;
    shader.uniforms.emberHeat = heat;
    shader.uniforms.emberGlow = { value: glow };
    shader.vertexShader = shader.vertexShader
      .replace("void main() {", "varying vec3 vEmberAt;\nvoid main() {")
      .replace(
        "#include <project_vertex>",
        "#include <project_vertex>\n  vEmberAt = position;",
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "void main() {",
        "varying vec3 vEmberAt;\nuniform float emberClock;\nuniform float emberHeat;\nuniform float emberGlow;\nvoid main() {",
      )
      .replace("#include <emissivemap_fragment>", emberChunk);
  };
  return made;
}

// A model's shape as it stands in its scene, in plain numbers (they are packed small in the file).
function shapeOf(mesh: Mesh): BufferGeometry {
  const shape: BufferGeometry = mesh.geometry.clone();
  for (const name of ["position", "normal"]) {
    const packed = shape.getAttribute(name);
    const plain = new Float32Array(packed.count * 3);
    for (let i = 0; i < packed.count; i += 1)
      plain.set([packed.getX(i), packed.getY(i), packed.getZ(i)], i * 3);
    shape.setAttribute(name, new Float32BufferAttribute(plain, 3));
  }
  mesh.updateWorldMatrix(true, false);
  return shape.applyMatrix4(mesh.matrixWorld);
}

let loading: Promise<Burnt> | null = null;

export function loadBurnt(): Promise<Burnt> {
  loading ??= Promise.all([
    new GLTFLoader().parseAsync(bytesOf(burnt.glb), ""),
    lookOf("bark"),
    lookOf("rock"),
    lookOf("earth"),
  ]).then(([gltf, bark, rock, earth]) => {
    const pieces = new Map<string, BufferGeometry>();
    gltf.scene.updateMatrixWorld(true);
    gltf.scene.traverse((part) => {
      if (part instanceof Mesh) pieces.set(part.name, shapeOf(part));
    });
    const shards: Shard[] = [];
    for (const [name, geometry] of pieces) {
      if (!name.startsWith("Shard")) continue;
      geometry.computeBoundingSphere();
      const at = geometry.boundingSphere?.center.clone() ?? new Vector3();
      shards.push({ at, geometry: geometry.translate(-at.x, -at.y, -at.z) });
    }
    const clock = { value: 0 };
    const heat = { value: 1 };
    return {
      bark: material(bark, 1.5, 1.3, clock, heat),
      clock,
      earth: material(earth, 0.8, 1.1, clock, heat),
      flames: burnt.flames.tree.map(([x = 0, y = 0, z = 0, size = 0.5]) => ({
        at: new Vector3(x, y, z),
        size,
      })),
      heat,
      piece(name) {
        const shape = pieces.get(name);
        if (shape === undefined) throw new Error(`no piece ${name}`);
        return shape;
      },
      rock: material(rock, 2.4, 1.4, clock, heat),
      shards,
    };
  });
  return loading;
}
