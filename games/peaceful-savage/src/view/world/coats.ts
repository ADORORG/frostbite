import { Group } from "three";

import { painted } from "../palette.ts";
import { stuffsFor } from "./larder.ts";
import { modelled } from "./modelled.ts";
import type { Builder } from "./props-make.ts";

// The family's coats in the hall, cut, sewn and hung in Blender (`art/things/coats.py`): Daddy's long one, Mama's with its woven border, and a small one
// with toggles that whoever wore it last hung up any old how. Each swings on its own peg as somebody brushes by, or as they are hung up.
const hung = [
  { name: "coat-long", out: 0, x: 0.4 },
  { name: "coat-wrap", out: 0.1, x: 0.04 },
  { name: "coat-small", out: 0, x: -0.42 },
] as const;
const rail = 1.74;
// From the peg down to the back of the neck.
const hook = 0.083;
// How crooked the small one hangs before it is put straight.
const askew = 0.42;

export const coats: Builder = ({ tone }) => {
  const stuffs = stuffsFor(tone, { value: 0.06 });
  const wood = painted(tone, { color: "#ffffff", side: 2, stuff: "mahogany" });
  const all = {
    ...stuffs,
    fleece: stuffs.wool,
    horn: stuffs.lacquer,
    lining: stuffs.fruit,
    thread: stuffs.cloth,
    wood,
  };
  const board = modelled("coat-rail", all, wood);
  board.position.y = rail;
  const pegs = hung.map(({ name, out, x }) => {
    const peg = new Group();
    peg.position.set(x, rail, out);
    const coat = modelled(name, all, wood);
    coat.position.y = -hook;
    peg.add(coat);
    return { peg, swing: 0, x };
  });
  let was = 0;
  let last = 0;
  return {
    opens(much, time, people) {
      const dt = Math.min(0.1, Math.max(0, time - last));
      last = time;
      const hanging = Math.abs(much - was);
      was = much;
      pegs.forEach((one, k) => {
        const brushed = people.some(
          ({ across, out }) => out < 0.75 && Math.abs(across - one.x) < 0.4,
        );
        one.swing =
          Math.min(1, one.swing + hanging * 3 + (brushed ? dt * 1.5 : 0)) *
          Math.exp(-0.9 * dt);
        one.peg.rotation.z =
          Math.sin(time * 3.4 + k * 1.3) * (0.004 + one.swing * 0.07) +
          (k === 2 ? (1 - much) * askew : 0);
      });
    },
    parts: [board, ...pegs.map(({ peg }) => peg)],
  };
};
