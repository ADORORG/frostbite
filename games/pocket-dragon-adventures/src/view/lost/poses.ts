import {
  flying,
  type GlitchyPose,
  holding,
  limp,
  mixed,
  shielding,
  sleeping,
} from "../glitchy/poses.ts";
import { between, lostBeats as b } from "./beats.ts";

// How Glitchy holds itself all through the film: flying in, its arms full, curled up against the blast, out cold, and asleep in his hands.
export function lostPose(s: number, time: number): GlitchyPose {
  if (s < b.outside)
    return mixed(
      flying(time, 0.25 + 0.75 * between(s, b.whole, b.grabs)),
      holding(time, 0.95 * between(s, b.held + 0.1, b.goes - 0.4)),
      between(s, b.grabs - 0.05, b.held),
    );
  if (s < b.flies) return mixed(holding(time, 0), flying(time, 0.6), 0.35);
  if (s < b.blast + 0.12)
    return mixed(
      holding(time, 1.1 * between(s, b.flies + 0.3, b.curls - 0.3)),
      shielding(time),
      between(s, b.curls - 0.1, b.curls + 0.35),
    );
  if (s > b.lands - 0.6)
    return mixed(
      limp(time, 1),
      sleeping(time),
      between(s, b.lands - 0.2, b.lands + 1.3),
    );
  return mixed(
    shielding(time),
    limp(time, between(s, b.dark, b.hands + 1)),
    between(s, b.blast + 0.1, b.drifts + 1.4),
  );
}
