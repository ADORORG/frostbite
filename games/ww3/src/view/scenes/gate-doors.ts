import {
  BoxGeometry,
  BufferAttribute,
  type BufferGeometry,
  CylinderGeometry,
  Group,
  InstancedMesh,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  SphereGeometry,
  TorusGeometry,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

import { metal } from "../clay.ts";
import { rockPaint, weather } from "./rock.ts";

// The Fate Gate itself, built to keep something in or everybody out: two towers of great cut blocks leaning in as they rise, a beam of stone
// across them as thick as a house, and between them two doors of whole tree trunks, each as high as a six-storey building, bound with
// iron, their rings too big for any hand; chains run up from them to wheels on the towers. (All of it our own: no other gate is copied.)

// Half the way between the towers' middles, how high the doors stand, and where the gate stands (z).
export const span = 14.7;
export const doorHigh = 20.4;
export const gateAt = -12.8;
export const beamHigh = 6.2;
const leaf = span - 2.9;
const boards = 7;

// Trunks sawn and set side by side: grain running up them, knots, splits, and wear where they were pushed.
function timber(): MeshStandardMaterial {
  const made = new MeshStandardMaterial({ metalness: 0, roughness: 0.82 });
  made.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nattribute float board; varying vec3 vWood; varying float vBoard;",
      )
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvWood = position; vBoard = board;",
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
         varying vec3 vWood; varying float vBoard;
         float wh(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
         float wn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(wh(i), wh(i + vec2(1.0, 0.0)), f.x), mix(wh(i + vec2(0.0, 1.0)), wh(i + vec2(1.0, 1.0)), f.x), f.y); }
         float grainAt(vec2 p) {
           vec2 q = vec2(p.x * 7.0 + wn(vec2(p.x * 1.4, p.y * 0.32) + vBoard * 9.0) * 5.0, p.y * 0.4 + vBoard * 13.0);
           float g = wn(q) * 0.5 + wn(q * vec2(3.1, 1.6)) * 0.32 + wn(q * vec2(9.0, 2.5)) * 0.18;
           float split = smoothstep(0.93, 1.0, wn(vec2(p.x * 5.0 + vBoard * 7.0, p.y * 0.16)));
           return g - split * 0.55;
         }`,
      )
      .replace(
        "#include <color_fragment>",
        `float grain = grainAt(vWood.xy);
         vec3 wood = mix(vec3(0.075, 0.036, 0.016), vec3(0.33, 0.175, 0.075), grain) * (0.75 + 0.5 * wh(vec2(vBoard, 3.0)));
         wood = mix(wood, vec3(0.2, 0.19, 0.17) * (0.5 + grain), smoothstep(14.0, 20.0, vWood.y) * 0.5);
         wood *= mix(0.45, 1.0, smoothstep(0.0, 3.4, vWood.y));
         diffuseColor.rgb = wood;`,
      )
      .replace(
        "#include <normal_fragment_maps>",
        `#include <normal_fragment_maps>
         {
           vec3 a = dFdx(-vViewPosition), b = dFdy(-vViewPosition);
           vec3 r1 = cross(b, normal), r2 = cross(normal, a);
           float d = dot(a, r1);
           vec3 bent = abs(d) * normal - sign(d) * 0.05 * (clamp(dFdx(grain), -1.0, 1.0) * r1 + clamp(dFdy(grain), -1.0, 1.0) * r2);
           if (dot(bent, bent) > 1e-20) normal = normalize(bent);
         }`,
      );
  };
  made.customProgramCacheKey = () => "timber";
  return made;
}

// One leaf, its hinge up the origin and the leaf along +x.
function leafBoards(): BufferGeometry {
  const wide = leaf / boards;
  const pieces = Array.from({ length: boards }, (_, n) => {
    const top = doorHigh - 0.3 - (n % 3) * 0.22;
    const trunk = new CylinderGeometry(wide * 0.52, wide * 0.55, top, 12, 14);
    trunk.scale(1, 1, 0.62);
    const at = trunk.getAttribute("position");
    for (let k = 0; k < at.count; k += 1) {
      const y = at.getY(k);
      at.setX(k, at.getX(k) + 0.07 * Math.sin(y * 0.9 + n * 2.1));
      at.setZ(k, at.getZ(k) + 0.06 * Math.sin(y * 1.3 + n * 4.7));
    }
    trunk.translate(wide * (n + 0.5), top / 2, 0);
    trunk.computeVertexNormals();
    trunk.setAttribute(
      "board",
      new BufferAttribute(new Float32Array(at.count).fill(n + 0.5), 1),
    );
    return trunk;
  });
  return mergeGeometries(pieces);
}

export interface Doors {
  readonly group: Group;
  // How far open they are (0 to 1), shuddering as they start.
  open(much: number, time: number): void;
}

export function createDoors(): Doors {
  const group = new Group();
  group.position.z = gateAt;
  const stone = rockPaint({
    bright: "#9a8b76",
    courses: 2.05,
    dark: "#4a4036",
  });
  const iron = metal("#4a4648");
  const gold = metal("#c8963a");
  const solid = (
    shape: BufferGeometry,
    x: number,
    y: number,
    z: number,
  ): Mesh => {
    const made = new Mesh(shape, stone);
    made.position.set(x, y, z);
    made.castShadow = true;
    made.receiveShadow = true;
    group.add(made);
    return made;
  };
  const high = doorHigh + beamHigh + 2.6;
  for (const side of [-1, 1]) {
    // A tower, broad at its foot, its corners broken by the years.
    const tower = new BoxGeometry(7.4, high, 7, 8, 26, 8);
    const at = tower.getAttribute("position");
    for (let n = 0; n < at.count; n += 1) {
      const up = (at.getY(n) + high / 2) / high;
      const much = 1 - up * 0.2;
      at.setX(n, at.getX(n) * much);
      at.setZ(n, at.getZ(n) * much);
    }
    weather(tower, 0.32, (p) => p.clone().setY(0).normalize());
    solid(tower, side * (span + 0.4), high / 2 - 0.1, 0);
    solid(
      weathered(new BoxGeometry(8.6, 1.6, 8.2, 8, 2, 8)),
      side * (span + 0.4),
      0.7,
      0,
    );
    solid(
      weathered(new BoxGeometry(7, 1.3, 6.8, 8, 2, 8)),
      side * (span + 0.4),
      high + 0.4,
      0,
    );
    // A bowl on top for the fire, and the wheel its chain runs over.
    const bowl = new Mesh(
      new CylinderGeometry(2.1, 1.1, 1.5, 18, 1, true),
      iron,
    );
    bowl.position.set(side * (span + 0.4), high + 1.8, 0);
    const wheel = new Mesh(new TorusGeometry(1.05, 0.22, 8, 22), iron);
    wheel.position.set(side * (span - 3.6), doorHigh + beamHigh + 1.3, 3.6);
    wheel.rotation.y = Math.PI / 2;
    group.add(bowl, wheel);
  }
  const beam = new BoxGeometry(span * 2 + 3.4, beamHigh, 5.6, 34, 7, 6);
  weather(beam, 0.34, (p) => p.clone().setX(0).normalize());
  solid(beam, 0, doorHigh + beamHigh / 2, 0.2);
  // The block over the middle, with the show's own mark.
  solid(
    weathered(new BoxGeometry(12, 4.4, 5, 12, 5, 5)),
    0,
    doorHigh + beamHigh + 2,
    0.1,
  );
  const wood = timber();
  const link = new TorusGeometry(0.34, 0.1, 6, 12);
  const hinges = [-1, 1].map((side) => {
    const hinge = new Group();
    hinge.position.set(side * leaf, 0.12, 0.4);
    const facing = new Group();
    // (Each leaf is built along +x; the right one is turned over to meet it.)
    facing.scale.x = -side;
    hinge.add(facing);
    const door = new Mesh(leafBoards(), wood);
    door.castShadow = true;
    door.receiveShadow = true;
    facing.add(door);
    for (const y of [2.2, 7.6, 13, 18.2]) {
      const band = new Mesh(new BoxGeometry(leaf * 0.97, 0.95, 0.24), iron);
      band.position.set(leaf * 0.49, y, 0.62);
      band.castShadow = true;
      facing.add(band);
    }
    const studs = new InstancedMesh(new SphereGeometry(0.2, 10, 6), gold, 44);
    const place = new Object3D();
    for (let n = 0; n < 44; n += 1) {
      place.position.set(
        0.7 + (n % 11) * ((leaf - 1.2) / 10),
        [2.2, 7.6, 13, 18.2][Math.floor(n / 11)] ?? 2.2,
        0.76,
      );
      place.updateMatrix();
      studs.setMatrixAt(n, place.matrix);
    }
    const plate = new Mesh(
      new CylinderGeometry(0.95, 1.1, 0.3, 24).rotateX(Math.PI / 2),
      gold,
    );
    plate.position.set(leaf - 1.5, 10.2, 0.7);
    const ring = new Mesh(new TorusGeometry(1.35, 0.2, 10, 32), iron);
    ring.position.set(leaf - 1.5, 9.1, 1.05);
    ring.rotation.x = 0.12;
    ring.castShadow = true;
    // The chain, from high on the leaf up to its wheel.
    const chain = new InstancedMesh(link, iron, 16);
    for (let n = 0; n < 16; n += 1) {
      const f = n / 15;
      place.position.set(
        3.4 + 0.3 * f,
        16.4 + f * 11,
        0.9 + f * 2.7 - Math.sin(f * Math.PI) * 0.5,
      );
      place.rotation.set(0.25, n % 2 === 0 ? 0 : Math.PI / 2, 0);
      place.updateMatrix();
      chain.setMatrixAt(n, place.matrix);
    }
    facing.add(studs, plate, ring);
    group.add(hinge);
    chain.position.set(side * leaf, 0, 0.4);
    chain.scale.x = -side;
    group.add(chain);
    return { hinge, ring, side };
  });
  return {
    group,
    open(much, time) {
      const shudder = much > 0 && much < 0.2 ? Math.sin(time * 60) * 0.006 : 0;
      for (const { hinge, ring, side } of hinges) {
        hinge.rotation.y = -side * (much * 1.42 + shudder);
        ring.rotation.x =
          0.12 + Math.sin(time * 7) * 0.12 * (much > 0 ? 1 - much : 0);
      }
    },
  };
}

function weathered(shape: BufferGeometry): BufferGeometry {
  weather(shape, 0.3, (p) => p.clone().normalize());
  return shape;
}
