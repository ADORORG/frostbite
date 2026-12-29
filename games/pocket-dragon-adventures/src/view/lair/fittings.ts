import {
  BoxGeometry,
  CatmullRomCurve3,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  Quaternion,
  TorusGeometry,
  TubeGeometry,
  Vector3,
} from "three";

import { surfaced } from "../world/works.ts";

// What is bolted to the walls of Defu's halls: girders standing against them every few metres, and between them bundles of pipes running all
// the way round, each held to its girder by a collar.
export function fittings(
  rim: readonly (readonly [number, number])[],
  middle: { readonly x: number; readonly z: number },
  high: number,
): Group {
  const group = new Group();
  const inward = 0.985;
  // `lean` follows the wall as it swells out toward its middle; a girder stands straight.
  const at = (k: number, y: number, out = 1, leans = true): Vector3 => {
    const [x, z] = rim[k % rim.length] ?? [0, 0];
    const lean = leans ? 1 + 0.05 * Math.sin((y / high) * Math.PI) : 1;
    return new Vector3(
      middle.x + x * inward * lean * out,
      y,
      middle.z + z * inward * lean * out,
    );
  };
  const iron = surfaced("scales", { color: "#b9b2c8", envMapIntensity: 1.6 });
  const every = 6;
  const count = Math.floor((rim.length - 1) / every);
  const girders = new InstancedMesh(
    new BoxGeometry(0.34, high, 0.3, 1, 6, 1),
    iron,
    count * 2,
  );
  const up = new Vector3(0, 1, 0);
  const one = new Vector3(1, 1, 1);
  const thin = new Vector3(1.7, 1, 0.22);
  for (let k = 0; k < count; k += 1) {
    const place = at(k * every, high / 2, 0.988, false);
    const turn = new Quaternion().setFromAxisAngle(
      up,
      Math.atan2(middle.x - place.x, middle.z - place.z),
    );
    girders.setMatrixAt(k * 2, new Matrix4().compose(place, turn, one));
    // Its flange, wider and thinner, in front of it.
    girders.setMatrixAt(
      k * 2 + 1,
      new Matrix4().compose(
        place.clone().add(new Vector3(0, 0, 0.16).applyQuaternion(turn)),
        turn,
        thin,
      ),
    );
  }
  girders.castShadow = true;
  girders.receiveShadow = true;
  girders.frustumCulled = false;
  group.add(girders);
  const collars: Matrix4[] = [];
  const pipes = [
    [0.74, 0.085, "#8a5230"],
    [0.8, 0.13, "#8d8a96"],
    [0.86, 0.07, "#b98a3c"],
  ] as const;
  for (const [share, thick, colour] of pipes) {
    const y = high * share;
    const line = new CatmullRomCurve3(
      Array.from({ length: rim.length - 1 }, (_, k) => at(k, y, 0.99)),
      true,
    );
    const shape = new TubeGeometry(line, rim.length * 2, thick, 9, true);
    const uv = shape.getAttribute("uv");
    for (let i = 0; i < uv.count; i += 1)
      uv.setXY(i, uv.getX(i) * 30, uv.getY(i) * thick * 1.6);
    const pipe = new Mesh(
      shape,
      surfaced("scales", { color: colour, envMapIntensity: 1.8 }),
    );
    pipe.receiveShadow = true;
    group.add(pipe);
    for (let k = 0; k < count; k += 1) {
      const place = at(k * every, y, 0.99);
      const next = at(k * every + 1, y, 0.99);
      collars.push(
        new Matrix4().compose(
          place,
          new Quaternion().setFromUnitVectors(
            new Vector3(0, 0, 1),
            next.sub(place).normalize(),
          ),
          new Vector3(thick, thick, 0.1),
        ),
      );
    }
  }
  const rings = new InstancedMesh(
    new TorusGeometry(1.18, 0.3, 7, 18),
    iron,
    collars.length,
  );
  collars.forEach((collar, k) => {
    rings.setMatrixAt(k, collar);
  });
  rings.frustumCulled = false;
  group.add(rings);
  return group;
}
