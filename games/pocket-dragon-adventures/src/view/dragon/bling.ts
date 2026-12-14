import {
  type BufferGeometry,
  OctahedronGeometry,
  TorusGeometry,
  Vector3,
} from "three";

import { placed, tint } from "./shapes.ts";

// The tiger's gold: a heavy curb chain lying round the neck on the shirt, lower at the front, with a diamond-shaped pendant hanging from
// it, and a matching bracelet on each wrist. Each link is turned a quarter round from the one before, as a curb chain's are.
function linksRound(
  count: number,
  centre: Vector3,
  radiusX: number,
  radiusZ: number,
  dip: number,
  linkSize: number,
): BufferGeometry[] {
  const links: BufferGeometry[] = [];
  for (let i = 0; i < count; i += 1) {
    const a = (i / count) * Math.PI * 2;
    const x = Math.sin(a) * radiusX;
    const z = Math.cos(a) * radiusZ;
    // Lower at the front (a = 0) than at the back.
    const y = -dip * (0.5 + 0.5 * Math.cos(a));
    const link = tint(new TorusGeometry(linkSize, linkSize * 0.42, 8, 14));
    link.scale(1.25, 1, 0.75);
    // Lay the link along the chain (its long side along the way round), every other one turned flat.
    link.rotateX(i % 2 === 0 ? 0 : Math.PI / 2);
    link.rotateY(Math.atan2(Math.sin(a) * radiusZ, Math.cos(a) * radiusX));
    link.translate(centre.x + x, centre.y + y, centre.z + z);
    links.push(link);
  }
  return links;
}

// The chain and pendant, for the chest joint: `neck` is where the chain's ring is centred.
export function chainPieces(neck: Vector3): BufferGeometry[] {
  const chain = linksRound(24, neck, 0.104, 0.108, 0.035, 0.0135);
  const front = new Vector3(neck.x, neck.y - 0.035 - 0.032, neck.z + 0.106);
  const pendant = placed(
    tint(new OctahedronGeometry(0.022, 0)),
    [front.x, front.y, front.z + 0.004],
    [0, 0, 0],
    [0.85, 1.35, 0.32],
  );
  const bail = placed(
    tint(new TorusGeometry(0.007, 0.0028, 6, 10)),
    [front.x, front.y + 0.028, front.z + 0.004],
    [0, 0, 0],
  );
  return [...chain, pendant, bail];
}

// A bracelet round a wrist joint, just above the paw.
export function braceletPieces(thick: number): BufferGeometry[] {
  return linksRound(
    12,
    new Vector3(0, -0.004, 0.004),
    0.047 * thick,
    0.047 * thick,
    0,
    0.0085,
  );
}
