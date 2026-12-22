import { Vector3 } from "three";

import { type Particles, sprays } from "../fx/particles.ts";
import {
  boughs,
  boulderAt,
  boulders,
  landings,
  onTree,
  topples,
} from "./hazards.ts";
import { haloColour, hotColour, type Painter } from "./painter.ts";
import { vinesBurstAt, vinesZ } from "./plan.ts";

// Everything that lands or bursts in the opening, as moments in story time: each throws up sparks and dust once, flashes, and jolts the
// camera, which settles after.
export interface Impact {
  readonly story: number;
  // Where it hits: one place, or along a fallen trunk.
  readonly at: readonly Vector3[];
  readonly jolt: number;
  // How big its flash is, and how it throws its sparks (up and out, metres a second).
  readonly flash: number;
  readonly throwUp: number;
  readonly throwOut: number;
  readonly dust: number;
}

export const impacts: readonly Impact[] = [
  // Each tree cracks at its foot, then lands along its length.
  ...topples.flatMap((tree): Impact[] => [
    {
      at: [tree.foot.clone().setY(0.45)],
      dust: 1,
      flash: 1.6,
      jolt: 0.012,
      story: tree.from + 0.02,
      throwOut: 1.6,
      throwUp: 2.6,
    },
    {
      at: [1.6, 2.5, 3.4, 4.2, 5, 5.7].map((along) =>
        onTree(tree, tree.land, along).setY(0.12),
      ),
      dust: 2,
      flash: 0.9,
      jolt: 0.1,
      story: tree.land,
      throwOut: 2.6,
      throwUp: 3,
    },
  ]),
  ...boughs.map((bough): Impact => ({
    at: [bough.at.clone().setY(0.15)],
    dust: 2,
    flash: 2,
    jolt: 0.05,
    story: bough.land,
    throwOut: 2.8,
    throwUp: 3.2,
  })),
  ...boulders.flatMap((boulder) =>
    landings(boulder, boulder.burst ?? boulder.at + 1.4).map(
      (story): Impact => ({
        at: [boulderAt(boulder, story).setY(0.1)],
        dust: 2,
        flash: 1.8,
        jolt: boulder.radius > 1 ? 0.09 : 0.045,
        story,
        throwOut: 2.6,
        throwUp: 2.8,
      }),
    ),
  ),
  // The thicket bursting, and the boulders blown apart.
  {
    at: [-1.4, -0.7, 0, 0.7, 1.4].map((x) => new Vector3(x, 1.25, vinesZ)),
    dust: 1,
    flash: 1.3,
    jolt: 0.09,
    story: vinesBurstAt,
    throwOut: 4.4,
    throwUp: 2.4,
  },
  ...boulders.flatMap((boulder) =>
    boulder.burst === undefined
      ? []
      : [
          {
            at: [boulderAt(boulder, boulder.burst)],
            dust: boulder.radius > 1 ? 16 : 6,
            flash: boulder.radius > 1 ? 7 : 3.2,
            jolt: boulder.radius > 1 ? 0.2 : 0.12,
            story: boulder.burst,
            throwOut: boulder.radius > 1 ? 9 : 6,
            throwUp: boulder.radius > 1 ? 5 : 2,
          },
        ],
  ),
].sort((a, b) => a.story - b.story);

const spot = new Vector3();
const push = new Vector3();

export interface ImpactPlayer {
  // Throws the sparks of whatever landed since the last call, draws the flashes, and returns how hard the camera is jolted.
  play(
    story: number,
    base: Vector3,
    painter: Painter,
    fire: Particles,
    dust: Particles,
  ): number;
}

export function createImpacts(): ImpactPlayer {
  let last = 0;
  return {
    play(story, base, painter, fire, dust) {
      let jolt = 0;
      for (const impact of impacts) {
        const since = story - impact.story;
        if (since < 0) break;
        if (impact.story > last) {
          const sparks = Math.max(
            4,
            Math.round((impact.flash > 5 ? 60 : 22) / impact.at.length),
          );
          for (const at of impact.at) {
            for (let k = 0; k < sparks; k += 1) {
              const round = k * 2.399;
              const out = impact.throwOut * (0.5 + 0.5 * ((k * 0.618) % 1));
              push.set(
                Math.cos(round) * out,
                impact.throwUp * (0.4 + 0.8 * ((k * 0.37) % 1)),
                Math.sin(round) * out,
              );
              fire.emit(
                spot.copy(at).add(base),
                push,
                k % 3 === 0 ? sprays.ember : sprays.cinder,
                0.25,
              );
            }
            for (let k = 0; k < impact.dust; k += 1)
              dust.emit(
                // Clear of the ground, which would cut the smoke off flat.
                spot
                  .copy(at)
                  .setY(at.y + 0.55)
                  .add(base),
                push.set(Math.sin(k * 2.6) * 1.3, 0.7, Math.cos(k * 2.6) * 1.3),
                sprays.smoke,
                0.5,
              );
          }
        }
        jolt += impact.jolt * Math.exp(-6.5 * since);
        if (since > 0.4) continue;
        const flare = Math.pow(1 - since / 0.4, 2);
        for (const at of impact.at) {
          painter.put(
            at,
            impact.flash * (0.6 + since * 1.6),
            hotColour,
            0.34 * flare,
            0,
          );
          painter.put(
            at,
            impact.flash * 1.7 * (0.6 + since * 1.6),
            haloColour,
            0.2 * flare,
            0,
          );
        }
      }
      last = story;
      return jolt;
    },
  };
}
