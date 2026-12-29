import type { Bone, Group, SkinnedMesh } from "three";

import type { Wrestler } from "../../roster/index.ts";
import type { Working } from "../real/expression.ts";
import type { Frame } from "./frame.ts";
import type { Build, Dress } from "./palette.ts";
import type { Stature } from "./stature.ts";

// A wrestler, built (`real/body.ts`): a skeleton of 66 joints, an athlete's body grown to their build, a head of their own, clothes that hang,
// and everything they wear and hold, all on the same joints.
export interface Body {
  readonly bones: readonly Bone[];
  // What they carry to the ring, shown on the way in and when they celebrate (null if nothing).
  readonly held: SkinnedMesh | null;
  readonly build: Build;
  readonly dress: Dress;
  readonly frame: Frame;
  readonly group: Group;
  // Everything hard they wear, in one.
  readonly pieces: SkinnedMesh;
  // How tall they stand and how big their head is.
  readonly stature: Stature;
  // A person's face, worked by its looks (anybody else's lids, brows and jaw are joints).
  readonly working: Working | null;
  readonly wrestler: Wrestler;
  dispose(): void;
}

export interface BodyOptions {
  // Smaller is finer: about 1.1 for a close-up, 1.6 in the ring, 2.4 far off.
  readonly detail: number;
  // How blinged out, 0 to 5.
  readonly bling: number;
  // How much hair to grow, 0.2 to 1.
  readonly amount: number;
}
