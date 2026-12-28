import {
  type BufferGeometry,
  Color,
  Group,
  InstancedMesh,
  Matrix4,
  MeshBasicMaterial,
  Quaternion,
  SphereGeometry,
  Vector3,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

import { at, eyesOf, shapeOf } from "../body/shape.ts";
import { createSkin } from "../body/skin.ts";
import { hump, settle, shortest } from "../move/springs.ts";
import { seeded } from "./shapes.ts";

// The penguins, who have come to watch. They stand about on the ice round the edge, follow the hero with their whole bodies, hop and flap in a
// wave that runs out from wherever something good was done, lean back when it goes wrong, and dance at the end.
export interface Seat {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}
interface Bird extends Seat {
  readonly size: number;
  readonly beat: number;
  yaw: number;
  // When the wave gets to it.
  cheers: number;
}

const wool = ["#ffffff", "#ffd9e4", "#d6fff0", "#fff0c9", "#dfe0ff"] as const;
const tilted = new Vector3(0, 0, 1);
const nodding = new Vector3(1, 0, 0);
const upright = new Vector3(0, 1, 0);

function eyes(): BufferGeometry {
  const both = eyesOf("penguin").flatMap((eye) =>
    [1, -1].map((side) =>
      new SphereGeometry(eye.size, 8, 6)
        .scale(1, 1.15, 0.5)
        .rotateY((eye.out * side * Math.PI) / 180)
        .translate(at(eye.at, 0) * side, at(eye.at, 1), at(eye.at, 2)),
    ),
  );
  return mergeGeometries(both) ?? new SphereGeometry(0.02);
}

export class Crowd {
  readonly group = new Group();
  private readonly birds: Bird[];
  private readonly bodies: InstancedMesh;
  private readonly sight: InstancedMesh;
  private readonly matrix = new Matrix4();
  private readonly place = new Vector3();
  private readonly turn = new Quaternion();
  private readonly more = new Quaternion();
  private readonly size = new Vector3();
  private gasp = 0;
  private time = 0;

  constructor(seats: readonly Seat[], seed: number) {
    const roll = seeded(seed);
    this.birds = seats.map((seat) => ({
      ...seat,
      beat: roll() * 6,
      cheers: Number.NEGATIVE_INFINITY,
      size: 1.15 + roll() * 0.75,
      yaw: roll() * 6,
    }));
    const many = Math.max(1, seats.length);
    this.bodies = new InstancedMesh(
      shapeOf("penguin"),
      createSkin({ edge: "#bfe0ff", fuzz: 0.25 }, false).material,
      many,
    );
    this.sight = new InstancedMesh(
      eyes(),
      new MeshBasicMaterial({ color: "#120d1c" }),
      many,
    );
    const tint = new Color();
    this.birds.forEach((_bird, k) =>
      this.bodies.setColorAt(k, tint.set(wool[k % wool.length] ?? "#ffffff")),
    );
    this.bodies.frustumCulled = this.sight.frustumCulled = false;
    this.group.add(this.bodies, this.sight);
  }

  // Something good, at (x, z): the wave runs out from there.
  cheer(x: number, z: number, hard = 1): void {
    this.birds.forEach((bird, k) => {
      if (hard < 1 && (k * 7) % 5 > hard * 5) return;
      bird.cheers = this.time + Math.hypot(bird.x - x, bird.z - z) * 0.035;
    });
  }
  // Something bad: they all lean back at once.
  wince(): void {
    this.gasp = 1;
  }

  update(dt: number, hero: Vector3, dancing: boolean): void {
    this.time += dt;
    this.gasp *= Math.exp(-2.2 * dt);
    this.birds.forEach((bird, k) => {
      const to = Math.atan2(hero.x - bird.x, hero.z - bird.z);
      bird.yaw += shortest(bird.yaw, to) * settle(2.6, dt);
      const t = this.time - bird.cheers;
      const joy = t < 0 || t > 1.5 ? 0 : 1 - t / 1.5;
      const beat = this.time * 7.5 + (dancing ? 0 : bird.beat);
      const leap = dancing
        ? Math.abs(Math.sin(beat)) * 0.2
        : Math.abs(Math.sin(t * 10)) * joy * 0.3;
      const waddle = dancing
        ? Math.sin(beat) * 0.24
        : Math.sin(this.time * 1.6 + bird.beat) * 0.05 +
          Math.sin(t * 20) * joy * 0.16;
      const nod = hump((this.time + bird.beat) % 5, 0, 0.9) * 0.18;
      this.place.set(bird.x, bird.y + leap * bird.size, bird.z);
      this.turn
        .setFromAxisAngle(upright, bird.yaw + (dancing ? waddle * 1.5 : 0))
        .multiply(this.more.setFromAxisAngle(tilted, waddle))
        .multiply(this.more.setFromAxisAngle(nodding, nod - this.gasp * 0.4));
      const puff = 1 + joy * 0.1;
      this.size.set(bird.size * puff, bird.size * (2 - puff), bird.size * puff);
      this.matrix.compose(this.place, this.turn, this.size);
      this.bodies.setMatrixAt(k, this.matrix);
      this.sight.setMatrixAt(k, this.matrix);
    });
    this.bodies.instanceMatrix.needsUpdate = true;
    this.sight.instanceMatrix.needsUpdate = true;
  }
}
