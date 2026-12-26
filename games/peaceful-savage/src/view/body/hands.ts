import { type BufferGeometry, Object3D, Quaternion, Vector3 } from "three";

import { type Handful, handful } from "../table/handful.ts";
import { heldBy, type Holding, ways } from "../table/eating.ts";
import type { Eating, Face } from "./face.ts";
import { type Grasp, grasp } from "./grasp.ts";
import { bindingsOf, type PackedPerson } from "./people.ts";
import { reach } from "./reach.ts";
import type { Rig, Side } from "./rig.ts";

// What a person's hands can be asked to do once their body is posed: come to a point, bring what they hold the right way up to somewhere (their
// own lips, say), and hold something to eat or drink.
export interface Hands {
  // What they hold to eat or drink, if anything, and what their mouth is doing about it.
  eat(holding: Holding | null, mouth?: Eating): void;
  // Brings what is in a hand to a place in the world, the right way up (see grasp.ts).
  grasp(side: Side, how: Grasp): void;
  // The middle of their lips in the world, and the way they face.
  lips(): { readonly ahead: Vector3; readonly at: Vector3 };
  // How long their hand is.
  readonly palm: number;
  // Brings a hand to a point in the world after the pose, the elbow bending toward `pole` (see reach.ts).
  reach(side: Side, target: Vector3, pole: Vector3): void;
}

export function handsOf(
  rig: Rig,
  person: PackedPerson,
  teeth: BufferGeometry | undefined,
  face: Face,
): Hands {
  const head = rig.joint("head");
  // Where their lips are on their head: a little before the teeth.
  const lips = new Object3D();
  teeth?.computeBoundingBox();
  const jaws = teeth?.boundingBox;
  const toHead = bindingsOf(person).get("head");
  if (jaws != null && toHead !== undefined)
    lips.position
      .set(0, (jaws.min.y + jaws.max.y) / 2, jaws.max.z + 0.012)
      .applyMatrix4(toHead);
  head.add(lips);
  const armOf = (side: Side) => ({
    elbow: rig.joint(`elbow${side}`),
    shoulder: rig.joint(`shoulder${side}`),
    wrist: rig.joint(`wrist${side}`),
  });
  let hold: Handful | null = null;
  return {
    eat(holding, mouth) {
      face.eat(mouth);
      if (hold === null) {
        if (holding === null) return;
        hold = handful();
        rig.joint("wristR").add(hold.group);
      }
      if (holding !== null)
        hold.group.position.copy(heldBy(ways[holding.what], person.build.hand));
      hold.show(holding);
    },
    grasp(side, how) {
      grasp(
        {
          ...armOf(side),
          fore: rig.joint(`fore${side}`),
          side: side === "L" ? 1 : -1,
        },
        how,
      );
    },
    lips: () => ({
      ahead: new Vector3(0, 0, 1).applyQuaternion(
        head.getWorldQuaternion(new Quaternion()),
      ),
      at: lips.getWorldPosition(new Vector3()),
    }),
    palm: person.build.hand,
    reach(side, target, pole) {
      const { elbow, shoulder, wrist } = armOf(side);
      reach(shoulder, elbow, wrist, target, pole);
    },
  };
}
