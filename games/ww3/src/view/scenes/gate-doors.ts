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
  TorusGeometry,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

import { metal } from "../clay.ts";
import { crownIron, ironPaint, leafIron, type Power } from "./gate-iron.ts";
import { beamHigh, doorHigh, gateAt, leaf, span } from "./gate-size.ts";
import { rockPaint, weather } from "./rock.ts";

// The Fate Gate itself, built to keep something in or everybody out: two towers of great cut blocks leaning in as they rise, a beam of stone
// across them as thick as a house, and between them two doors of whole tree trunks, each as high as a six-storey building, bound and
// crowned in royal ironwork (`gate-iron.ts`); chains run up from them to wheels on the towers. When the gate is woken its power climbs the
// seams of the timber and lights every jewel on it. (All of it our own: no other gate is copied.)

const boards = 7;

// Trunks sawn and set side by side: grain running up them, knots, splits, and wear where they were pushed.
function timber(power: Power): MeshStandardMaterial {
  const made = new MeshStandardMaterial({ metalness: 0, roughness: 0.82 });
  made.onBeforeCompile = (shader) => {
    shader.uniforms["risen"] = power.risen;
    shader.uniforms["powerTime"] = power.time;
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
         varying vec3 vWood; varying float vBoard; uniform float risen; uniform float powerTime;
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
         vec3 wood = mix(vec3(0.045, 0.022, 0.012), vec3(0.2, 0.108, 0.052), grain) * (0.75 + 0.5 * wh(vec2(vBoard, 3.0)));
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
      )
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
         {
           // The gate's power, up the seams between the trunks and the splits in them, brightest where it is climbing.
           float up = smoothstep(0.0, 1.6, risen - vWood.y);
           float front = up * (1.0 - smoothstep(1.6, 6.0, risen - vWood.y));
           float across = abs(fract(vWood.x / ${(leaf / boards).toFixed(4)}) - 0.5) * 2.0;
           float seam = smoothstep(0.9, 1.0, across);
           float split = smoothstep(0.86, 1.0, wn(vec2(vWood.x * 5.0 + vBoard * 7.0, vWood.y * 0.16)));
           float runs = 0.45 + 0.55 * wn(vec2(vBoard * 5.0, vWood.y * 0.9 - powerTime * 2.6));
           totalEmissiveRadiance += vec3(0.16, 0.78, 1.0) * (seam + split * 0.7) * runs * (up * 0.5 + front * 2.4);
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
  // How far open they are (0 to 1), shuddering as they start; and how far their power has woken (0 to 1).
  open(much: number, time: number, woken: number): void;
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
  const power: Power = { risen: { value: -9 }, time: { value: 0 } };
  const royal = ironPaint(power);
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
  const crown = crownIron(royal);
  crown.position.set(0, doorHigh + beamHigh + 4.1, 2.75);
  group.add(crown);
  const wood = timber(power);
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
    const { group: work, ring } = leafIron(royal);
    facing.add(work);
    const place = new Object3D();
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
    group.add(hinge);
    chain.position.set(side * leaf, 0, 0.4);
    chain.scale.x = -side;
    group.add(chain);
    return { hinge, ring, side };
  });
  return {
    group,
    open(much, time, woken) {
      power.risen.value = woken * 42 - 4;
      power.time.value = time;
      const shudder = much > 0 && much < 0.2 ? Math.sin(time * 60) * 0.006 : 0;
      for (const { hinge, ring, side } of hinges) {
        hinge.rotation.y = -side * (much * 1.42 + shudder);
        // The rings hang still, tremble as the power wakes, and swing as the doors go.
        const stir = Math.sin(Math.min(1, woken) * Math.PI) * 0.05;
        ring.rotation.x =
          Math.sin(time * 7) * 0.12 * (much > 0 ? 1 - much : 0) +
          Math.sin(time * 23) * stir;
      }
    },
  };
}

function weathered(shape: BufferGeometry): BufferGeometry {
  weather(shape, 0.3, (p) => p.clone().normalize());
  return shape;
}
