import {
  type Group,
  InstancedMesh,
  Matrix4,
  Object3D,
  SphereGeometry,
} from "three";

import { glow } from "../clay.ts";
import { createEnsemble, type Standing } from "../people/crowd/ensemble.ts";
import { aisleHalf, standsFrom } from "./hall.ts";

// The crowd: rows of fans on raked stands round the ring, people like the town's (`people/crowd`) in every colour, who sit and chat, clap
// along, wave, and are up on their feet cheering when it gets loud; and the flashes of their phones, which sparkle when something huge
// lands. How many there are follows the quality step.

export interface Crowd {
  // Moves the crowd on: `heat` 0 (quiet) to 1 (on their feet).
  update(time: number, heat: number): void;
  // Phones flash for a moment.
  flash(strength: number): void;
}

// What they do as it warms up: sat and talking, then clapping along, then on their feet.
const quiet = ["sit", "sit", "sit", "talkA", "standEasy", "clap"] as const;
const warm = ["clap", "waveGlad", "groove", "clap", "sit", "cheer"] as const;
const wild = ["cheer", "hop", "waveLight", "groove", "cheer", "clap"] as const;

const plainFrom = 0.4;

interface Seat {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly yaw: number;
  readonly beat: number;
}

export function createCrowd(parent: Group, amount: number): Crowd {
  const seats: Seat[] = [];
  let state = 97;
  const next = (): number => {
    state = (state * 1_103_515_245 + 12_345) % 2_147_483_648;
    return state / 2_147_483_648;
  };
  const rows = Math.max(3, Math.round(7 * amount));
  for (let row = 0; row < rows; row += 1) {
    const radius = standsFrom + row * 1.05 + 0.5;
    const y = -1 + (row + 1) * 0.55;
    const count = Math.round(
      ((radius * Math.PI * 2) / 0.72) * Math.min(1, 0.4 + amount * 0.6),
    );
    for (let at = 0; at < count; at += 1) {
      const turn = (at / count) * Math.PI * 2;
      // Leave the aisle to the stage (the far side) open.
      if (Math.abs(turn - Math.PI) < aisleHalf * 1.2) continue;
      const x = Math.sin(turn) * radius + (next() - 0.5) * 0.2;
      const z = Math.cos(turn) * radius + (next() - 0.5) * 0.2;
      seats.push({
        beat: next() * Math.PI * 2,
        x,
        y,
        yaw: Math.atan2(-x, -z),
        z,
      });
    }
  }
  // The rows by the ring in full; those further up, plainer.
  const split = seats.findIndex((seat) => seat.y > plainFrom);
  const close = split < 0 ? seats.length : split;
  const fans = createEnsemble(close + 6, 0.15);
  const back = createEnsemble(seats.length - close + 6, 0.25);
  parent.add(fans.group, back.group);
  const phones = new InstancedMesh(
    new SphereGeometry(0.05, 6, 4),
    glow("#fff6d8", 3),
    64,
  );
  phones.frustumCulled = false;
  parent.add(phones);
  const dummy = new Object3D();
  const hidden = new Matrix4().makeScale(0, 0, 0);
  let flashUntil = 0;
  let flashStrength = 0;
  let lastTime = 0;
  let lastDrawn = -1;
  return {
    flash(strength) {
      flashUntil = lastTime + 0.6;
      flashStrength = strength;
    },
    update(time, heat) {
      lastTime = time;
      // A crowd moves at a fan's pace: twenty times a second is plenty.
      if (time - lastDrawn < 1 / 20) return;
      lastDrawn = time;
      const all = seats.map((seat, index): Standing => {
        // Each takes up something else at their own time, louder things as it heats up.
        const turn = Math.floor(time / 3.6 + seat.beat);
        const loud =
          heat * 1.25 + (((index * 13 + turn * 7) % 20) / 20 - 0.5) * 0.7;
        const list = loud > 0.8 ? wild : loud > 0.4 ? warm : quiet;
        return {
          at: time * (0.9 + heat * 0.35) + seat.beat * 3,
          dance: list[(index * 5 + turn) % list.length] ?? "clap",
          id: 600 + index,
          x: seat.x,
          y: seat.y,
          yaw: seat.yaw,
          z: seat.z,
        };
      });
      fans.show(all.slice(0, close), time);
      back.show(all.slice(close), time);
      const flashing = time < flashUntil;
      for (let index = 0; index < phones.count; index += 1) {
        const seat =
          seats[
            (index * 37 + Math.floor(time * 9)) % Math.max(1, seats.length)
          ];
        const on =
          seat !== undefined &&
          (flashing
            ? index < 64 * flashStrength
            : (index + Math.floor(time * 4)) % 23 === 0);
        if (!on || seat === undefined) {
          phones.setMatrixAt(index, hidden);
          continue;
        }
        dummy.position.set(seat.x, seat.y + 1.25, seat.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        phones.setMatrixAt(index, dummy.matrix);
      }
      phones.instanceMatrix.needsUpdate = true;
    },
  };
}
