import { Quaternion, Vector3 } from "three";
import { vi } from "vitest";

import type { HeroId } from "../../src/rules/constants.ts";
import type { Face } from "../../src/view/body/face.ts";
import { bindingsOf, people } from "../../src/view/body/people.ts";
import { buildRig, type Rig } from "../../src/view/body/rig.ts";

// The family's own bones, with nothing on them, to be measured in degrees and metres.
export const degrees = (radians: number): number => (radians * 180) / Math.PI;
export const bodyOf = (hero: HeroId): Rig => {
  const person = people[hero];
  return buildRig(person.build, {
    bindings: bindingsOf(person),
    legs: person.legs,
    offsets: person.offsets,
  });
};
export const at = (rig: Rig, joint: string): Vector3 =>
  rig.joint(joint).getWorldPosition(new Vector3());
export const turnOf = (rig: Rig, joint: string): Quaternion =>
  rig.joint(joint).getWorldQuaternion(new Quaternion());
export const ahead = (rig: Rig, joint: string): Vector3 =>
  new Vector3(0, 0, 1).applyQuaternion(turnOf(rig, joint));

// A face that does nothing.
export const stillFace = (): Face => ({
  blink: vi.fn(),
  brows: vi.fn(),
  eat: vi.fn(),
  look: vi.fn(),
  settle: vi.fn(),
  show: vi.fn(),
  talk: vi.fn(),
});
