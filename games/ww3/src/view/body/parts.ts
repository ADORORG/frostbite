import { BufferAttribute, type BufferGeometry, Color, Matrix4 } from "three";

// The small hard pieces a wrestler wears or carries, each following one joint (an eye, a lid, a hat, a hammer in a fist). Every piece says of
// itself what the pieces' material reads (position, normal, colour, metal, shine, and the joint it follows), so all of a wrestler's merge into
// one mesh on the same skeleton as the body.
type Skin = readonly [number, number, number, number];

// A piece's paint: its colour, gold or chrome (metal 1) or not, and how brightly it glows.
export interface Paint {
  readonly colour: string;
  readonly metal?: number;
  readonly shine?: number;
}

const tone = new Color();

function finish(
  geometry: BufferGeometry,
  paint: Paint,
  skin: Skin,
): BufferGeometry {
  const count = geometry.getAttribute("position").count;
  const colours = new Float32Array(count * 3);
  const metal = new Float32Array(count).fill(paint.metal ?? 0);
  const shine = new Float32Array(count).fill(paint.shine ?? 0);
  const skinIndex = new Uint16Array(count * 4);
  const skinWeight = new Float32Array(count * 4);
  tone.set(paint.colour);
  const { b: blue, g: green, r: red } = tone;
  for (let index = 0; index < count; index += 1) {
    colours[index * 3] = red;
    colours[index * 3 + 1] = green;
    colours[index * 3 + 2] = blue;
    skinIndex[index * 4] = skin[0];
    skinIndex[index * 4 + 1] = skin[1];
    skinWeight[index * 4] = skin[2];
    skinWeight[index * 4 + 1] = skin[3];
  }
  // (Every piece has an index, so that they all go into one.)
  if (geometry.index === null)
    geometry.setIndex(Array.from({ length: count }, (_, index) => index));
  geometry.setAttribute("color", new BufferAttribute(colours, 3));
  geometry.setAttribute("metal", new BufferAttribute(metal, 1));
  geometry.setAttribute("shine", new BufferAttribute(shine, 1));
  geometry.setAttribute("skinIndex", new BufferAttribute(skinIndex, 4));
  geometry.setAttribute("skinWeight", new BufferAttribute(skinWeight, 4));
  geometry.deleteAttribute("uv");
  return geometry;
}

// A rigid piece: a primitive placed by `local` in a joint's frame, the joint standing at `world` in the bound pose.
export function rigid(
  primitive: BufferGeometry,
  local: Matrix4,
  world: Matrix4,
  bone: number,
  paint: Paint,
): BufferGeometry {
  const geometry = primitive.clone();
  geometry.applyMatrix4(new Matrix4().multiplyMatrices(world, local));
  return finish(geometry, paint, [bone, 0, 1, 0]);
}
