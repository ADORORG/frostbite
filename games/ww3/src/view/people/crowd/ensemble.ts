import { scatter } from "../matter.ts";
import { type Group, Matrix4, Quaternion, Vector3 } from "three";

import { kindsOf } from "../everyone.ts";
import { readySteps } from "./steps.ts";
import { type Colours, type Company, createCompany } from "./company.ts";

// A small company of people a scene puts where it likes: who they are goes by a number, always the same person for the same number, and
// what they do by a name from the crowd's vocabulary.

export interface Standing {
  readonly id: number;
  readonly dance: string;
  readonly x: number;
  readonly y?: number;
  readonly z: number;
  readonly yaw: number;
  // How far into it they are (seconds), if it is not to go by the clock; or how far they have walked (metres), for a walk.
  readonly at?: number;
  readonly gone?: number;
  // Leaning to the side, as a rider does.
  readonly lean?: number;
}

export interface Ensemble {
  readonly group: Group;
  show(people: readonly Standing[], time: number): void;
}

// prettier-ignore
const palette = {
  bottom: ["#2a2f4a", "#3a2a22", "#1c1c24", "#4a5a7a", "#5a3a5a", "#6a6048", "#c8b89a"],
  hair: ["#1a120c", "#2a1a10", "#120d0a", "#4a3020", "#a8a29c", "#7a3a20", "#c8a060"],
  skin: ["#5a3825", "#7a4a2e", "#a0673f", "#8a5636", "#3e2618", "#c68a5a", "#6a4028", "#e2b48c"],
  top: ["#d8483e", "#f0c24a", "#3f9ed0", "#7a5ad8", "#3fae68", "#f08ab0", "#efe3c8", "#ef8a3a", "#35b8ac", "#2f3a5a", "#8a3a5a", "#f4f0ea"],
} as const;
const known = new Map<number, Colours>();
// What somebody has on, and their skin and hair, by their number.
export function coloursOf(id: number): Colours {
  const kept = known.get(id);
  if (kept !== undefined) return kept;
  const of = (list: readonly string[], salt: number): string =>
    list[Math.floor(scatter(id, salt) * list.length)] ?? "#888888";
  const made = {
    bottom: of(palette.bottom, 24),
    hair: of(palette.hair, 22),
    skin: of(palette.skin, 21),
    top: of(palette.top, 23),
  };
  known.set(id, made);
  return made;
}

// Whether there are steps still to work out: a little of it is done each time anybody is shown.
let working = true;
const up = new Vector3(0, 1, 0);
const ahead = new Vector3(0, 0, 1);
const matrix = new Matrix4();
const place = new Vector3();
const turn = new Quaternion();
const lean = new Quaternion();
const size = new Vector3();

export function createEnsemble(
  most: number,
  cell: number,
  shadows = false,
): Ensemble {
  const company: Company = createCompany(most, kindsOf(cell), shadows);
  return {
    group: company.group,
    show(people, time) {
      if (working) working = readySteps(3, () => performance.now());
      for (const one of people) {
        const steps = company.stepsFor(one.id);
        const stride = steps.strideOf(one.dance);
        const at =
          one.at ??
          (stride > 0 && one.gone !== undefined
            ? (one.gone / stride) * steps.secondsOf(one.dance)
            : time + scatter(one.id, 26) * 9);
        turn.setFromAxisAngle(up, one.yaw);
        if (one.lean !== undefined)
          turn.multiply(lean.setFromAxisAngle(ahead, one.lean));
        matrix.compose(
          place.set(one.x, one.y ?? 0, one.z),
          turn,
          size.setScalar(0.92 + scatter(one.id, 25) * 0.14),
        );
        company.put(one.id, coloursOf(one.id), matrix, 1, {
          at,
          dance: one.dance,
        });
      }
      company.settle();
    },
  };
}
