import {
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Quaternion,
  Vector3,
} from "three";

import { type Level, levelAt } from "../../rules/levels.ts";
import { spikeShape } from "../things/shapes.ts";
import { Crowd, type Seat } from "./crowd.ts";
import { createGround, type Ground } from "./ground.ts";
import { placeAt } from "./places.ts";
import { seeded, slabShape, splitShape } from "./shapes.ts";

// The three places a run is played, built from the rules' own map, so that what is seen is what is walked on: the slabs, the rocks and the
// spires stand where the rules have them, and round them float the ice the penguins watch from, and bergs going off into the haze.
interface Fading {
  readonly material: MeshStandardMaterial;
  readonly x: number;
  readonly z: number;
  readonly wide: number;
  solid: number;
}

const upright = new Vector3(0, 1, 0);

export class LandView {
  readonly group = new Group();
  readonly crowd: Crowd;
  // Where the lanterns stand.
  readonly shrine: readonly [x: number, z: number];
  private readonly grounds: readonly Ground[];
  private readonly spires: Fading[] = [];
  private readonly afloat: { part: Mesh; phase: number }[] = [];
  private time = 0;

  constructor(readonly round: number) {
    const level = levelAt(round);
    const slab = createGround("slab");
    const rock = createGround("rock");
    const ice = createGround("ice");
    this.grounds = [slab, rock, ice];
    const plunge = level.drop === "plunge";
    level.land.forEach(([x, y, r], k) =>
      this.slab(
        slab,
        x / 1000,
        y / 1000,
        r / 1000,
        k + round * 10,
        plunge ? 5 : 1,
      ),
    );
    const far = (level.land[0]?.[2] ?? 8000) / 1000;
    this.shrine = [0, -(far + (round === 1 ? 7.6 : 4.4))];
    this.slab(
      slab,
      this.shrine[0],
      this.shrine[1],
      3.6,
      70 + round,
      plunge ? 5 : 1,
    );
    if (round === 2) this.stand(level);
    else this.rocks(level, rock);
    this.crowd = new Crowd(this.stands(far, slab, plunge), round + 5);
    this.group.add(this.crowd.group);
    this.bergs(ice, plunge);
    const place = placeAt(round);
    for (const ground of this.grounds) ground.show(place);
    this.group.visible = false;
  }

  private slab(
    ground: Ground,
    x: number,
    z: number,
    r: number,
    seed: number,
    deep: number,
  ): Mesh {
    const slab = new Mesh(slabShape(r, seed + 3, deep), ground.material);
    slab.position.set(x, 0, z);
    slab.receiveShadow = true;
    this.group.add(slab);
    return slab;
  }

  // The rocks of the Floe, with snow on their heads.
  private rocks(level: Level, ground: Ground): void {
    level.solids.forEach(([x, y, r], k) => {
      const rock = new Mesh(splitShape(k + 31), ground.material);
      rock.position.set(x / 1000, r / 3600, y / 1000);
      rock.scale.set(r / 960, r / 1000, r / 960);
      rock.rotation.y = k * 1.7;
      rock.castShadow = rock.receiveShadow = true;
      this.group.add(rock);
    });
  }

  // The four great spires of the Crown. One that comes between the camera and the hero fades until the hero is clear of it.
  private stand(level: Level): void {
    level.solids.forEach(([x, y, r], k) => {
      const ice = createGround("ice");
      ice.show(placeAt(this.round));
      ice.material.transparent = true;
      const spire = new Mesh(spikeShape(k + 3), ice.material);
      spire.position.set(x / 1000, -0.1, y / 1000);
      spire.scale.set(r / 480, 2.6, r / 480);
      spire.rotation.y = k * 1.3;
      spire.castShadow = true;
      this.group.add(spire);
      this.spires.push({
        material: ice.material,
        solid: 1,
        wide: r / 1000,
        x: x / 1000,
        z: y / 1000,
      });
    });
  }

  // Ice for the penguins to stand on, round the back and the sides, where the camera sees it.
  private stands(far: number, ground: Ground, plunge: boolean): Seat[] {
    const roll = seeded(this.round + 9);
    const seats: Seat[] = [];
    const wide = this.round === 1 ? 15.5 : far + 3.6;
    const turns =
      this.round === 1
        ? [-1.62, -0.98, 0.98, 1.62, 2.35, -2.35]
        : [-1.75, -1.25, -0.78, 0.78, 1.25, 1.75, 2.4, -2.4];
    turns.forEach((turn, k) => {
      const r = 1.25 + roll() * 0.6;
      const x = Math.sin(turn) * wide;
      const z = -Math.cos(turn) * wide;
      const part = this.slab(
        ground,
        x,
        z,
        r,
        40 + k + this.round * 11,
        plunge ? 3 : 0.8,
      );
      if (!plunge) this.afloat.push({ part, phase: k * 1.3 });
      const many = 3 + Math.floor(roll() * 3);
      for (let bird = 0; bird < many; bird += 1) {
        const a = (bird / many) * Math.PI * 2 + roll();
        const out = r * (0.35 + 0.35 * roll());
        seats.push({
          x: x + Math.sin(a) * out,
          y: 0,
          z: z + Math.cos(a) * out,
        });
      }
    });
    return seats;
  }

  // Bergs (or, round the Crown, peaks standing out of the cloud), going off into the haze.
  private bergs(ground: Ground, plunge: boolean): void {
    const roll = seeded(this.round + 21);
    const many = 34;
    const bergs = new InstancedMesh(
      splitShape(8 + this.round),
      ground.material,
      many,
    );
    const matrix = new Matrix4();
    const at = new Vector3();
    const turn = new Quaternion();
    const size = new Vector3();
    for (let k = 0; k < many; k += 1) {
      const a = (k / many) * Math.PI * 2 + roll() * 0.16;
      const out = 25 + roll() * 42;
      const big = 1.4 + roll() * 3.4 + out * 0.03;
      at.set(Math.sin(a) * out, plunge ? -6.5 : -0.9, Math.cos(a) * out);
      turn.setFromAxisAngle(upright, roll() * 6);
      size.set(
        big,
        big * (plunge ? 1.6 + roll() * 1.7 : 0.55 + roll() * 0.9),
        big,
      );
      bergs.setMatrixAt(k, matrix.compose(at, turn, size));
    }
    bergs.frustumCulled = false;
    this.group.add(bergs);
  }

  update(dt: number, hero: Vector3, dancing: boolean): void {
    this.time += dt;
    for (const { part, phase } of this.afloat) {
      part.position.y = Math.sin(this.time * 0.8 + phase) * 0.05 - 0.03;
      part.rotation.x = Math.sin(this.time * 0.6 + phase) * 0.02;
      part.rotation.z = Math.cos(this.time * 0.5 + phase) * 0.02;
    }
    this.crowd.update(dt, hero, dancing);
  }

  // Thins out whatever stands between the camera and the hero, seen from above.
  clearView(dt: number, eye: Vector3, hero: Vector3): void {
    for (const spire of this.spires) {
      const dx = hero.x - eye.x;
      const dz = hero.z - eye.z;
      const long = Math.max(0.01, dx * dx + dz * dz);
      const along = ((spire.x - eye.x) * dx + (spire.z - eye.z) * dz) / long;
      const off = Math.hypot(
        spire.x - (eye.x + dx * along),
        spire.z - (eye.z + dz * along),
      );
      const between = along > -0.1 && along < 1.05 && off < spire.wide + 0.9;
      spire.solid +=
        ((between ? 0.16 : 1) - spire.solid) * (1 - Math.exp(-9 * dt));
      spire.material.opacity = spire.solid;
      spire.material.depthWrite = spire.solid > 0.95;
    }
  }
}
