import {
  Euler,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  Quaternion,
  RingGeometry,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  Vector3,
} from "three";

import { places } from "../../rules/layout.ts";
import { noise, painted, softGlow, type Tone } from "../palette.ts";
import { groundAt } from "./meadow.ts";
import { shapesOf } from "./modelled.ts";
import { metres } from "./rooms.ts";
import { buildSnakeBody } from "./snake/body.ts";
import { snakeLight } from "./snake/skin.ts";
import { createSpine } from "./snake/spine.ts";

// The giant snake, before anyone has seen it: it moves under the meadow. A ridge of turned earth runs along over it wherever it goes,
// settling behind it; from time to time a loop of its body rolls up out of the grass, the sleepers in it going by, and slides under again;
// never its head.
// The hill it rests under is plain grass like the rest. It is seen whole only at the end, when the family comes to the hill in their
// jackets: then the ground breaks open, clods of earth are thrown out all round, and it rises out of the torn earth (see
// serpent.ts). All of this is only seen: the rules know the hill, and nothing else of the snake.
export interface Burrow {
  readonly group: Group;
  // `under` is whether the snake is still under the ground, `up` how far it has risen out of the hill (0 to 1), `vision` whether
  // Savage Vision is open (which shows a light where it is), and `healed` how far the torn earth has grown over again once the tree is
  // lit (0 to 1).
  update(
    under: boolean,
    up: number,
    time: number,
    vision: boolean,
    healed?: number,
    eye?: Vector3 | null,
  ): void;
}

const hill = { x: metres(places.hill.x), z: metres(places.hill.z) };
// The earth it breaks open as it rises: how far the torn ground reaches, and how many clods are thrown.
export const torn = { deep: 5, wide: 4.6, z: hill.z + 0.1 };
const thrown = 56;
// How far the torn earth has grown over (0 to 1), `since` seconds after the tree is lit: it closes while the family hugs at the tree,
// and is whole before they come out for the show (`farewell.ts`), which is watched from the hillside.
export const healedAt = (since: number): number =>
  Math.min(1, Math.max(0, (since - 3) / 6));

// Where it is on its way round the meadow, `along` in radians: a wide figure of eight that passes under the hill.
export function burrowAt(along: number): Vector3 {
  const x = hill.x + 12 * Math.sin(along);
  const z = -13.5 - 7.65 * Math.sin(2 * along + 0.5);
  return new Vector3(x, groundAt(x, z), z);
}
// How fast it goes round, in radians a second (about a walking pace), and how often and for how long its back shows.
export const pace = 0.12;
export const breach = { every: 13, lasts: 4.2 };
// How far out of the ground its back is (0 to 1) at a time.
export function breachAt(time: number): number {
  const since = ((time % breach.every) + breach.every) % breach.every;
  return since < breach.lasts
    ? Math.sin((Math.PI * since) / breach.lasts) ** 0.8
    : 0;
}

// The loop of it that shows: how much of its body is laid out for it, how deep it goes and how high it comes, in metres.
const loop = { deep: -1.6, high: 0.7, long: 13.2, wide: 2.7 } as const;
// How many metres it goes for each radian of its way round, there.
const strideAt = (round: number): number =>
  burrowAt(round + 0.01).distanceTo(burrowAt(round - 0.01)) / 0.02;

const clods = 44;
const over = new Vector3(0.6, 0.2, 0.77).normalize();
const up_ = new Vector3(0, 1, 0);

export function buildBurrow(tone: Tone, fine = true): Burrow {
  const group = new Group();
  group.name = "burrow";
  const earth = painted(tone, { color: "#6b4a32", stuff: "soil" });
  // Lumps of split earth (modelled a metre across), each lying its own way.
  const lump = shapesOf("clod").get("soil") ?? new SphereGeometry(0.5, 10, 8);
  const ridge = new InstancedMesh(lump, earth, clods);
  ridge.frustumCulled = false;
  ridge.receiveShadow = true;
  // The loop of its body, on a spine of its own.
  const spine = createSpine(loop.long, 54);
  const glow = snakeLight();
  const body = buildSnakeBody(spine, tone, glow, fine);
  const back = body.group;
  // The torn ground where it comes up, and the clods thrown out of it. The torn ground lies on the hill, following its curve: a disc of
  // rings whose points are laid on the ground wherever it reaches (a flat plate would stand out over the hill's slopes like a table).
  const disc = new RingGeometry(0.02, 1, 36, 8).rotateX(-Math.PI / 2);
  const spot = disc.getAttribute("position");
  const unit = Array.from({ length: spot.count }, (_, index) => [
    spot.getX(index),
    spot.getZ(index),
  ]);
  const scar = new Mesh(disc, earth);
  scar.receiveShadow = true;
  let spread = -1;
  // Lays the torn ground over the hill, `reach` of its full size.
  const lay = (reach: number): void => {
    if (Math.abs(reach - spread) < 0.004) return;
    spread = reach;
    unit.forEach(([across = 0, along = 0], index) => {
      const x = hill.x + across * torn.wide * reach;
      const z = torn.z + along * torn.deep * reach;
      spot.setXYZ(index, x, groundAt(x, z) + 0.1, z);
    });
    spot.needsUpdate = true;
    disc.computeVertexNormals();
    disc.computeBoundingBox();
    disc.computeBoundingSphere();
  };
  const burst = new InstancedMesh(lump, earth, thrown);
  burst.frustumCulled = false;
  burst.castShadow = true;
  const random = noise(53);
  const flung = Array.from({ length: thrown }, () => ({
    far: 0.75 + random() * 0.6,
    high: 1.5 + random() * 3.5,
    size: 0.14 + random() * 0.3,
    way: random() * Math.PI * 2,
    when: random() * 0.35,
  }));
  const light = new Sprite(
    new SpriteMaterial({
      color: "#cfc8ff",
      depthTest: false,
      map: softGlow(),
      opacity: 0,
      transparent: true,
    }),
  );
  light.scale.setScalar(3);
  group.add(ridge, back, scar, burst, light);
  const matrix = new Matrix4();
  const lying = Array.from({ length: clods + thrown }, () =>
    new Quaternion().setFromEuler(
      new Euler(random() * 6, random() * 6, random() * 6),
    ),
  );
  const tumbled = new Quaternion();
  const size = new Vector3();
  return {
    group,
    update(under, up, time, vision, healed = 0, eye = null) {
      // As it rises the ground tears open under it, and the clods fly out, fall and lie where they land. Once the tree is lit the earth
      // grows over again: the tear closes and the clods sink into the grass, so the hill is whole for the family's show.
      const open = up * (1 - healed);
      scar.visible = open > 0.01;
      if (scar.visible) lay(open);
      burst.visible = open > 0.01;
      if (burst.visible) {
        flung.forEach((clod, index) => {
          const t = Math.max(0, Math.min(1, (up - clod.when) / 0.6));
          const out = clod.far * t;
          const x = hill.x + Math.cos(clod.way) * torn.wide * out;
          const z = torn.z + Math.sin(clod.way) * torn.deep * out;
          size.setScalar(t > 0 ? clod.size * 2 * (1 - healed) : 0);
          // Turning over as it flies, and lying as it falls.
          tumbled
            .setFromAxisAngle(over, (1 - t) * (6 + clod.high * 2))
            .multiply(lying[clods + index] ?? tumbled);
          matrix.compose(
            new Vector3(
              x,
              groundAt(x, z) + clod.size * 0.5 + 4 * t * (1 - t) * clod.high,
              z,
            ),
            tumbled,
            size,
          );
          burst.setMatrixAt(index, matrix);
        });
        burst.instanceMatrix.needsUpdate = true;
      }
      ridge.visible = under;
      back.visible = false;
      light.material.opacity = 0;
      if (!under) return;
      const along = time * pace;
      for (let clod = 0; clod < clods; clod += 1) {
        const at = burrowAt(along - clod * 0.014);
        const age = clod / clods;
        // Thrown up at its nose, highest just behind it, settling flat along the tail of the ridge.
        const swell =
          Math.sin(Math.PI * Math.min(1, (clod + 1) / 5) * 0.5) *
          (1 - age) ** 1.3;
        size.set(1.2, 0.16 + 0.95 * swell, 1.2);
        // They turn slowly as they are pushed up and over.
        tumbled.setFromAxisAngle(up_, along * 2 + clod * 2.4);
        matrix.compose(at.setY(at.y - 0.03), tumbled, size);
        ridge.setMatrixAt(clod, matrix);
      }
      ridge.instanceMatrix.needsUpdate = true;
      const ahead = burrowAt(along - 0.05);
      const out = breachAt(time);
      back.visible = out > 0.01;
      if (back.visible) {
        // It comes up at one place, and the body goes by through it, up out of the grass and under again.
        const began = Math.floor(time / breach.every) * breach.every;
        const middle = (began + breach.lasts / 2) * pace - 0.1;
        const stride = strideAt(middle);
        spine.lay(
          (far, at, way) => {
            const off = far - loop.long / 2;
            at.copy(burrowAt(middle + off / stride));
            at.y +=
              loop.deep +
              (loop.high - loop.deep) *
                out *
                Math.exp(-((off / loop.wide) ** 2));
            way.copy(up_);
          },
          () => 0.86,
        );
        body.settle(eye, -time * pace * stride);
        glow.seen.value = vision ? 1 : 0;
      }
      if (vision) {
        light.material.opacity = 0.5 + Math.sin(time * 2.2) * 0.12;
        light.position.set(ahead.x, ahead.y + 0.4, ahead.z);
      }
    },
  };
}
