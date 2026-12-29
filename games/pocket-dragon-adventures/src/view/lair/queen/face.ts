import type { SkinnedMesh } from "three";

import { type FaceName, faceNames, type Mood } from "./poses.ts";

// Her face, moved by the shapes she was given: each mood's look eased into, her mouth shaping what she says, and her lids. She blinks
// seldom and slowly; the rest of the time she looks at you.
export interface Face {
  update(
    want: Readonly<Partial<Record<FaceName, number>>>,
    speaking: boolean,
    mood: Mood,
    time: number,
    dt: number,
  ): void;
}

const beat = (time: number, seed: number): number =>
  0.5 +
  0.5 *
    Math.sin(time * (11.3 + seed) + seed * 7) *
    Math.sin(time * (5.1 + seed * 0.7) + seed);

export function createFace(meshes: readonly SkinnedMesh[]): Face {
  const now = new Map<FaceName, number>(faceNames.map((name) => [name, 0]));
  let started = false;
  let nextBlink = 2.5;
  let blinking = 9;
  const set = (name: string, value: number): void => {
    for (const mesh of meshes) {
      const at = mesh.morphTargetDictionary?.[name];
      if (at !== undefined && mesh.morphTargetInfluences !== undefined)
        mesh.morphTargetInfluences[at] = value;
    }
  };
  return {
    update(want, speaking, mood, time, dt) {
      const quick = started ? 1 - Math.exp(-dt * 7) : 1;
      const lips = started ? 1 - Math.exp(-dt * 26) : 1;
      started = true;
      const talk = speaking ? 1 : 0;
      const said: Readonly<Partial<Record<FaceName, number>>> = {
        ee: 0.55 * talk * beat(time, 1.9),
        oo: 0.5 * talk * beat(time, 3.3) ** 2,
        open: talk * 0.34 * beat(time, 0.4),
        part: 0.25 * talk,
      };
      for (const name of faceNames) {
        const spoken = name in said;
        // Talking, what the mouth was doing gives way to the words.
        const held =
          (want[name] ?? 0) *
          (spoken || name === "smile" || name === "grin" ? 1 - 0.45 * talk : 1);
        const to =
          held +
          (said[name] ?? 0) +
          (name === "open" && mood === "laughing"
            ? 0.05 + 0.05 * Math.sin(time * 13)
            : 0);
        const before = now.get(name) ?? 0;
        const value = before + (to - before) * (spoken ? lips : quick);
        now.set(name, value);
        set(name, Math.max(0, value));
      }
      blinking += dt;
      if (time > nextBlink || time < nextBlink - 12) {
        nextBlink = time + 4.5 + 4 * Math.abs(Math.sin(time * 3.7));
        blinking = 0;
      }
      const shut =
        blinking < 0.34 ? Math.sin((blinking / 0.34) * Math.PI) ** 0.8 : 0;
      // Lids always a little lowered, but when she is taken aback.
      const heavy =
        mood === "reading"
          ? 0.42
          : mood === "shocked" || mood === "fleeing"
            ? 0
            : 0.1;
      const lids = Math.min(1, heavy + shut);
      set("blinkL", lids);
      set("blinkR", lids);
    },
  };
}
