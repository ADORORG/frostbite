import type { Mesh } from "three";

import type { Eyes } from "../people/eyes.ts";
import type { Face } from "../body/poses.ts";

// What a fight does to a face: each of the game's faces as shares of the looks sculpted on the athletes, eased into; lids that blink; a jaw
// that works while they shout; and eyes that are never quite still.
type Looks = Readonly<Record<string, number>>;
const faces: Readonly<Record<Face, Looks>> = {
  calm: { smile: 0.12 },
  fierce: { frown: 0.95, teeth: 0.3 },
  focus: { frown: 0.6 },
  hurt: { blink: 0.45, teeth: 0.55, worry: 0.9 },
  proud: { brows: 0.25, smile: 0.8 },
  strain: { blink: 0.3, frown: 0.9, teeth: 1 },
  yell: { brows: 0.2, frown: 0.4, yell: 1 },
};

export interface Working {
  // How shut the lids are (0 to 1) besides what the face itself does with them.
  update(dt: number, face: Face, shut: number, time: number): void;
}

export function workOf(
  meshes: readonly Mesh[],
  looks: readonly string[],
  eyes: Eyes,
  seed: number,
): Working {
  const now = new Map<string, number>();
  let begun = false;
  return {
    update(dt, face, shut, time) {
      const asked = faces[face];
      const rate = begun ? 1 - Math.exp(-dt * 14) : 1;
      begun = true;
      looks.forEach((name, at) => {
        let want = asked[name] ?? 0;
        if (name === "yell" && want > 0)
          want *= 0.8 + 0.2 * Math.sin(time * 17);
        if (name === "blink") want = Math.max(want, shut);
        const before = now.get(name) ?? 0;
        // A blink is as quick as it is asked for.
        const value = before + (want - before) * (name === "blink" ? 1 : rate);
        now.set(name, value);
        for (const mesh of meshes)
          if (mesh.morphTargetInfluences !== undefined)
            mesh.morphTargetInfluences[at] = value;
      });
      const step = Math.floor(time * 0.9 + seed * 0.37);
      const dart = Math.sin(step * 12.9898 + seed) * 43758.5453;
      const own = dart - Math.floor(dart) - 0.5;
      eyes.look(own * 0.16, Math.abs(own) * 0.06);
    },
  };
}
