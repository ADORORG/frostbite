import {
  AdditiveBlending,
  CircleGeometry,
  Color,
  ConeGeometry,
  DoubleSide,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  PointLight,
  Quaternion,
  ShaderMaterial,
  Vector3,
} from "three";

import { heightAt, onPier, pier } from "../../world/land.ts";
import {
  type Thing,
  type ThingKind,
  things,
} from "../../world/street-things.ts";
import { railPosts } from "../../world/town-map.ts";
import { outside } from "../daylight.ts";
import { thinning, thinningHead } from "../noise-glsl.ts";
import { herdOf, type Herd } from "./herd.ts";
import { sails, thingShape } from "./thing-shapes.ts";

// Everything that stands about the island (`world/street-things.ts`), a kind at a time; the pools of light under the lamps once it is
// dark, and real light from the lamps nearest the player, so they are lit as they walk under one; the windmills turning and the
// lighthouse's beam going round.

const paints: Readonly<Partial<Record<ThingKind, readonly string[]>>> = {
  boulder: ["#ffffff", "#d8d0c4", "#c8c4bc"],
  container: ["#c0452e", "#2a6a8a", "#d08a2a", "#3a7a4a", "#8a3a5a"],
  parasol: ["#ffffff", "#ffe0a0", "#b0e8ff"],
  stall: ["#ffffff", "#ffd8d0", "#d8f0ff"],
};

export interface StreetSet {
  readonly group: Group;
  readonly herds: readonly Herd[];
  // The light of the two lamps nearest the player, which stands in the scene by itself: `offset` is where the town has been moved to.
  readonly lamps: readonly PointLight[];
  update(time: number, x: number, z: number, offset: Vector3): void;
}

function litPaint(): MeshStandardMaterial {
  const made = new MeshStandardMaterial({
    metalness: 0,
    roughness: 0.78,
    side: DoubleSide,
  });
  made.onBeforeCompile = (shader) => {
    shader.uniforms["uNight"] = outside.uNight;
    shader.uniforms["uPlayer"] = outside.uPlayer;
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nattribute vec4 tint; varying vec4 vTint;",
      )
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvTint = tint;",
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>\nvarying vec4 vTint; uniform float uNight; ${thinningHead}`,
      )
      .replace("void main() {", `void main() {${thinning}`)
      .replace(
        "#include <color_fragment>",
        "#include <color_fragment>\ndiffuseColor.rgb *= vTint.rgb;",
      )
      .replace(
        "#include <emissivemap_fragment>",
        "totalEmissiveRadiance += vTint.rgb * vTint.a * (0.12 + uNight);",
      );
  };
  made.customProgramCacheKey = () => "street-set";
  return made;
}

const standing = (kind: ThingKind): readonly Thing[] =>
  things.filter((one) => one.kind === kind);
const up = new Vector3(0, 1, 0);
const heightOf = (one: Thing): number =>
  onPier(one.x, one.z) ? pier.high : heightAt(one.x, one.z);

export function createStreetSet(): StreetSet {
  const group = new Group();
  group.name = "street";
  const herds: Herd[] = [];
  const paint = litPaint();
  const matrix = new Matrix4();
  const turn = new Quaternion();
  const kinds = [...new Set(things.map((one) => one.kind))];
  for (const kind of kinds) {
    const all = standing(kind);
    const mesh = new InstancedMesh(thingShape(kind), paint, all.length);
    mesh.instanceColor = new InstancedBufferAttribute(
      new Float32Array(all.length * 3),
      3,
    );
    const tints = paints[kind] ?? ["#ffffff"];
    all.forEach((one, at) => {
      matrix.compose(
        new Vector3(one.x, heightOf(one), one.z),
        turn.setFromAxisAngle(up, one.turn),
        new Vector3(one.size, one.size, one.size),
      );
      mesh.setMatrixAt(at, matrix);
      mesh.setColorAt(
        at,
        new Color(tints[Math.floor(one.own * tints.length)] ?? "#ffffff"),
      );
    });
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    group.add(mesh);
    herds.push(herdOf(mesh));
  }
  // The posts of the sky tram's rail.
  const posts = new InstancedMesh(thingShape("post"), paint, railPosts.length);
  railPosts.forEach(([x, z], at) => {
    posts.setMatrixAt(at, matrix.makeTranslation(x, 0, z));
  });
  posts.castShadow = true;
  posts.frustumCulled = false;
  group.add(posts);
  herds.push(herdOf(posts));
  // The pools of light: soft discs laid on the ground, only there after dark.
  const lamps = standing("lamp");
  const pools = new InstancedMesh(
    new CircleGeometry(3.6, 24).rotateX(-Math.PI / 2),
    new ShaderMaterial({
      blending: AdditiveBlending,
      depthWrite: false,
      fragmentShader: `uniform float uNight; varying vec2 vAt;
        void main() {
          float much = pow(max(0.0, 1.0 - length(vAt) / 3.6), 1.8);
          gl_FragColor = vec4(vec3(1.0, 0.66, 0.32) * much * 0.5 * uNight, 1.0);
        }`,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -4,
      transparent: true,
      uniforms: { uNight: outside.uNight },
      vertexShader: `varying vec2 vAt;
        void main() {
          vAt = position.xz;
          gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
        }`,
    }),
    lamps.length,
  );
  const heads = lamps.map(
    (one) =>
      new Vector3(
        one.x + Math.sin(one.turn) * 0.64,
        heightOf(one) + 3.9,
        one.z + Math.cos(one.turn) * 0.64,
      ),
  );
  heads.forEach((head, at) => {
    matrix.makeTranslation(head.x, head.y - 3.86, head.z);
    pools.setMatrixAt(at, matrix);
  });
  pools.frustumCulled = false;
  pools.renderOrder = 2;
  group.add(pools);
  const near = [0, 1].map(() => {
    return new PointLight("#ffb878", 0, 13, 1.6);
  });
  const mills = standing("windmill").map((one) => {
    const mill = new Mesh(sails(), paint);
    mill.position.set(one.x, heightOf(one) + 18.2, one.z);
    mill.rotation.order = "YXZ";
    mill.rotation.y = one.turn;
    mill.translateZ(1.3);
    mill.castShadow = true;
    group.add(mill);
    return mill;
  });
  const beam = new Mesh(
    new ConeGeometry(4.5, 60, 20, 1, true)
      .translate(0, -30, 0)
      .rotateX(-Math.PI / 2),
    new ShaderMaterial({
      blending: AdditiveBlending,
      depthWrite: false,
      fragmentShader: `uniform float uNight; varying float vFar;
        void main() { gl_FragColor = vec4(vec3(1.0, 0.92, 0.7) * pow(1.0 - vFar, 2.0) * 0.32 * uNight, 1.0); }`,
      side: DoubleSide,
      transparent: true,
      uniforms: { uNight: outside.uNight },
      vertexShader: `varying float vFar;
        void main() { vFar = clamp(length(position) / 60.0, 0.0, 1.0); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    }),
  );
  const [house] = standing("lighthouse");
  if (house !== undefined)
    beam.position.set(house.x, heightOf(house) + 19.1, house.z);
  group.add(beam);
  return {
    group,
    herds,
    lamps: near,
    update(time, x, z, offset) {
      const lit = outside.uNight.value;
      const order = heads
        .map((head) => ({ far: Math.hypot(head.x - x, head.z - z), head }))
        .sort((a, b) => a.far - b.far);
      near.forEach((light, at) => {
        const one = order[at];
        if (one === undefined) return;
        // (Out rather than gone, by day and between lamps: were there ever more or fewer lights, every surface in sight would have to be
        // made ready again, and the picture would stop for it.)
        light.position.copy(one.head).add(offset);
        // (Fading out before it changes lamps, so no light ever jumps.)
        light.intensity = 26 * lit * Math.max(0, 1 - one.far / 12);
      });
      mills.forEach((mill, at) => {
        mill.rotation.z = -time * (0.9 + at * 0.13);
      });
      beam.rotation.y = time * 0.5;
      beam.visible = lit > 0.2;
    },
  };
}
