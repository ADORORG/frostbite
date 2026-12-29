import type { Vector3 } from "three";

import type { Put } from "../body/kit.ts";
import { ball, ring } from "../shapes.ts";
import { behind, type Round, v } from "./hat-parts.ts";
import type { HeadForm } from "./headform.ts";
import { rope } from "./sheeting.ts";

// Gold leaves round the head, and thin gold where they grow.
export function laurel(put: Put, form: HeadForm): void {
  const gold = "#d8a93f";
  const y: Round = (round) => form.eye.y + 0.056 - 0.022 * behind(round);
  for (const side of [1, -1]) {
    const at = (t: number): Vector3 => {
      const round = side * (0.2 + t * 2.7);
      return form.level(y(round), round, 0.009);
    };
    put(rope(at, 0.0016, 20, 5), { colour: gold, metal: 1 });
    for (let leaf = 0; leaf < 26; leaf += 1) {
      const t = 1 - Math.floor(leaf / 2) / 13;
      const round = side * (0.2 + t * 2.7);
      const upper = leaf % 2 === 0 ? 1 : -1;
      const here = form
        .level(y(round), round, 0.0125)
        .add(v(0, upper * 0.0055, 0));
      put(
        ball(1),
        { colour: gold, metal: 1 },
        {
          at: here.toArray(),
          size: [0.012, 0.0052, 0.0014],
          turn: [0.1 * upper, round, side * (0.18 + upper * 0.42)],
        },
      );
    }
  }
  put(
    ring(),
    { colour: gold, metal: 1 },
    {
      at: form.level(y(Math.PI), Math.PI, 0.01).toArray(),
      size: [0.006, 0.006, 0.006],
    },
  );
}
