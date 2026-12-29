import { InstancedMesh, Matrix4, Quaternion, type Scene, Vector3 } from "three";

import type { Level } from "../../rules/levels.ts";
import { seeded } from "../land/shapes.ts";
import { chunkShape, createMatter } from "./shapes.ts";

// What is broken stays broken: a crate or a cage comes down as pieces with a weight, which tumble, come to rest, and are shouldered aside by
// whoever runs through them; one that goes over the edge is gone, with a splash. Only to be looked at: the rules never know of it.
const most = 64;
const fallen = 9.8;

interface Piece {
  readonly at: Vector3;
  readonly go: Vector3;
  readonly spin: Vector3;
  readonly turn: Quaternion;
  size: number;
  still: number;
  alive: boolean;
}

export interface Walker {
  readonly x: number;
  readonly z: number;
  readonly vx: number;
  readonly vz: number;
  readonly height: number;
  readonly reach: number;
}

export class Rubble {
  private readonly mesh: InstancedMesh;
  private readonly pieces: Piece[];
  private readonly roll = seeded(77);
  private next = 0;
  private readonly matrix = new Matrix4();
  private readonly size = new Vector3();
  private readonly axis = new Vector3();
  private readonly step = new Quaternion();

  constructor(
    scene: Scene,
    private readonly sunk: (x: number, z: number) => void,
  ) {
    this.mesh = new InstancedMesh(
      chunkShape(),
      createMatter({ colour: "#9fdcff", glow: 0.18, rough: 0.2 }),
      most,
    );
    this.mesh.castShadow = true;
    this.mesh.frustumCulled = false;
    this.pieces = Array.from({ length: most }, () => ({
      alive: false,
      at: new Vector3(),
      go: new Vector3(),
      size: 0,
      spin: new Vector3(),
      still: 0,
      turn: new Quaternion(),
    }));
    scene.add(this.mesh);
    this.draw();
  }

  // Something as wide as `wide` comes apart at (x, z), struck from where the hero stands.
  shatter(
    x: number,
    z: number,
    wide: number,
    many: number,
    from: Vector3,
  ): void {
    const { roll } = this;
    const away = Math.atan2(x - from.x, z - from.z);
    for (let k = 0; k < many; k += 1) {
      const piece = this.pieces[this.next % most];
      this.next += 1;
      if (piece === undefined) return;
      const a = roll() * Math.PI * 2;
      const out = Math.sqrt(roll()) * wide;
      piece.at.set(
        x + Math.sin(a) * out,
        0.15 + roll() * 0.9,
        z + Math.cos(a) * out,
      );
      const push = 0.6 + roll() * 2.4;
      piece.go.set(
        Math.sin(away) * push + Math.sin(a) * 1.3,
        1.2 + roll() * 2.6,
        Math.cos(away) * push + Math.cos(a) * 1.3,
      );
      piece.spin
        .set(roll() - 0.5, roll() - 0.5, roll() - 0.5)
        .multiplyScalar(14);
      piece.size = 0.09 + roll() * roll() * 0.24;
      piece.still = 0;
      piece.alive = true;
    }
  }

  clear(): void {
    for (const piece of this.pieces) piece.alive = false;
    this.draw();
  }

  // Answers how hard something was knocked, 0 to 1.
  update(dt: number, level: Level, walker: Walker | null): number {
    let knock = 0;
    let moved = false;
    const t = Math.min(1 / 30, dt);
    for (const piece of this.pieces) {
      if (!piece.alive) continue;
      knock = Math.max(knock, this.shoulder(piece, walker));
      if (piece.still > 0.4) continue;
      moved = true;
      this.fall(piece, t, level);
    }
    if (moved) this.draw();
    return knock;
  }

  // Out of the way, the way the hero goes and out to the side it was caught on.
  private shoulder(piece: Piece, walker: Walker | null): number {
    if (walker === null || walker.height > 0.4) return 0;
    const dx = piece.at.x - walker.x;
    const dz = piece.at.z - walker.z;
    const far = Math.max(0.01, Math.hypot(dx, dz));
    const into = walker.reach + piece.size - far;
    if (into <= 0) return 0;
    piece.at.x += (dx / far) * into;
    piece.at.z += (dz / far) * into;
    piece.still = 0;
    const speed = Math.hypot(walker.vx, walker.vz);
    const push = Math.min(5, speed * 0.9) * Math.min(1.4, 0.16 / piece.size);
    if ((piece.go.x * dx + piece.go.z * dz) / far > push * 0.6) return 0;
    piece.go.x += (dx / far) * push * 0.6 + walker.vx * 0.35;
    piece.go.z += (dz / far) * push * 0.6 + walker.vz * 0.35;
    piece.go.y += push * 0.3;
    return Math.min(1, push / 3);
  }

  private fall(piece: Piece, t: number, level: Level): void {
    const { at, go, spin } = piece;
    go.y -= fallen * t;
    at.addScaledVector(go, t);
    const ashore = level.land.some(
      ([x, y, r]) =>
        Math.hypot(at.x - x / 1000, at.z - y / 1000) < r / 1000 + 0.25,
    );
    const floor = piece.size * 0.6;
    if (ashore && at.y <= floor && at.y > -0.4) {
      at.y = floor;
      go.y = go.y < -0.9 ? -go.y * 0.26 : 0;
      const rub = Math.exp(-3.4 * t);
      go.x *= rub;
      go.z *= rub;
      spin.set(go.z / piece.size, spin.y * rub, -go.x / piece.size);
      piece.still = go.lengthSq() < 0.02 ? piece.still + t : 0;
    }
    if (at.y < -0.6) {
      this.sunk(at.x, at.z);
      piece.alive = false;
    }
    const fast = spin.length();
    if (fast > 0.01)
      piece.turn.premultiply(
        this.step.setFromAxisAngle(
          this.axis.copy(spin).divideScalar(fast),
          fast * t,
        ),
      );
  }

  private draw(): void {
    this.pieces.forEach((piece, k) => {
      this.size.setScalar(piece.alive ? piece.size : 0);
      this.mesh.setMatrixAt(
        k,
        this.matrix.compose(piece.at, piece.turn, this.size),
      );
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
