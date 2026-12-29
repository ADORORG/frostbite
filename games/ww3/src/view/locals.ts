import { roster } from "../roster/index.ts";
import { homes } from "../rules/fighter-types.ts";
import { billed } from "./credits-path.ts";
import { billedKey } from "./opening.ts";
import { challengerAt, neighbourSpots } from "../world/street.ts";
import type { Act } from "./body/animate.ts";
import { danceAt } from "./dances.ts";
import type { Scene3 } from "./scene3.ts";

// The locals in the scenes away from the matches: three neighbours from the player's own hometown standing about in town (who turn to
// face the player and wave when they come near), in a store its keeper behind the counter and a regular browsing, and in the Dance
// Studio the teacher dancing each step alongside the player.

export type Solo = Exclude<Scene3, { kind: "empty" | "entrance" | "match" }>;

// Puts a local (by their key in `localsOf`) somewhere with an act, facing `yaw`.
export type Local = (
  key: string,
  fighter: number,
  act: Act,
  x: number,
  z: number,
  yaw: number,
) => void;

const pickable = roster.filter((w) => w.fighter.tier !== "npc");

// The locals in a scene, each a key and a wrestler: three from the player's own hometown on its street; a keeper and a regular in a
// store.
export function localsOf(now: Solo): readonly (readonly [string, number])[] {
  if (now.kind === "opening")
    return billed.flatMap((fighters, at) =>
      fighters.map((who) => [billedKey(at, who), who] as const),
    );
  if (now.kind === "town") {
    const home = homes[now.home];
    const neighbours = pickable.filter(
      (w) => w.fighter.home === home && w.fighter.index !== now.fighter,
    );
    return neighbours
      .slice(0, neighbourSpots.length)
      .map(
        (w, at) =>
          [
            `local:town:${String(at)}:${String(w.fighter.index)}`,
            w.fighter.index,
          ] as const,
      );
  }
  if (now.kind === "studio") {
    // Each dance has its own teacher; a battle, its dancer.
    const teacher = pickable.filter((w) => w.fighter.index !== now.fighter)[
      (now.dance * 53 + 17) % (pickable.length - 1)
    ];
    const index = now.rival ?? teacher?.fighter.index ?? 0;
    return [[`local:studio:${String(index)}`, index]];
  }
  if (now.kind === "bowl") return [[riderKey(now.rider), now.rider]];
  const challenger =
    (now.kind === "under" || now.kind === "store") &&
    now.challenger !== undefined
      ? [
          [
            `local:brawl:${now.kind}:${String(now.challenger)}`,
            now.challenger,
          ] as const,
        ]
      : [];
  if (now.kind === "under") return now.ride === undefined ? challenger : [];
  if (now.kind === "gym")
    // A coach at the pads, someone lifting and someone on the far bag.
    return ["coach", "lifter", "boxer"].map((role, at) => {
      const index =
        pickable[(now.which * 61 + at * 89 + 7) % pickable.length]?.fighter
          .index ?? 0;
      return [`local:gym:${role}:${String(index)}`, index] as const;
    });
  if (now.kind !== "store") return [];
  const folk = [0, 1].map((at) => {
    const index =
      pickable[(now.store * 37 + at * 101 + 11) % pickable.length]?.fighter
        .index ?? 0;
    return [
      `local:store:${String(now.store)}:${String(at)}:${String(index)}`,
      index,
    ] as const;
  });
  return [...folk, ...challenger];
}

// The local who squares up: bouncing on their toes, fists up, turned to the player once they come near.
function squaringUp(
  now: Solo,
  key: string,
  fighter: number,
  local: Local,
  time: number,
): void {
  const [x, z] = challengerAt[now.kind === "under" ? "under" : "store"];
  const walker =
    now.kind === "under" || now.kind === "store" ? now.walker : undefined;
  const near =
    walker !== undefined && Math.hypot(walker.x - x, walker.z - z) < noticeAt;
  local(
    key,
    fighter,
    near
      ? {
          face: "fierce",
          lift: Math.abs(Math.sin(time * 6)) * 0.05,
          pose: "stance",
        }
      : { mix: (Math.sin(time * 1.4) + 1) / 2, next: "flex", pose: "stand" },
    x,
    z,
    near ? Math.atan2(walker.x - x, walker.z - z) : 0.6,
  );
}

// The Hover Park rider in a game of H.O.V.E.R. (placed by `bowl-ride.ts`).
export const riderKey = (rider: number): string =>
  `local:bowl:${String(rider)}`;

// How near the player comes before a neighbour turns to them.
const noticeAt = 3.2;

export function placeLocals(now: Solo, local: Local, time: number): void {
  if (now.kind === "opening") return;
  localsOf(now).forEach(([key, fighter], at) => {
    if (key.startsWith("local:brawl:"))
      squaringUp(now, key, fighter, local, time);
    else if (now.kind === "studio" && now.rival !== undefined) {
      // The battle dancer: dancing the call, then watching the answer, arms folded.
      const step = danceAt(now.dance, time - now.started);
      local(
        key,
        fighter,
        now.calling === true
          ? step.act
          : { face: "focus", mix: 0.4, next: "flex", pose: "stand" },
        1.4,
        -0.4,
        -Math.PI / 2,
      );
    } else if (now.kind === "studio") {
      const step = danceAt(now.dance, time - now.started);
      local(key, fighter, step.act, step.shift + 1.3, -0.9, 0);
    } else if (now.kind === "gym") {
      const beat = Math.sin(time * 2.2 + at) > 0;
      const [x, z, yaw, act] = gymLocals(at, beat);
      local(key, fighter, act, x, z, yaw);
    } else if (now.kind === "town") {
      const [x, z] = neighbourSpots[at] ?? [0, -4.4];
      const walker = now.walker;
      const near =
        walker !== undefined &&
        Math.hypot(walker.x - x, walker.z - z) < noticeAt;
      const breathe = (Math.sin(time * (1.1 + at * 0.3) + at) + 1) / 2;
      local(
        key,
        fighter,
        near
          ? { mix: breathe, next: "danceWaveA", pose: "stand" }
          : {
              mix: breathe * 0.6,
              next: at === 1 ? "point" : "flex",
              pose: "stand",
            },
        x,
        z,
        near
          ? Math.atan2(walker.x - x, walker.z - z)
          : Math.atan2(-x, -z) + 0.5 - at * 0.5,
      );
    } else if (at === 0)
      local(
        key,
        fighter,
        { mix: (Math.sin(time * 1.3) + 1) / 2, next: "point", pose: "stand" },
        2.6,
        -3.3,
        0,
      );
    else {
      const swing = Math.cos(time * 0.35);
      local(
        key,
        fighter,
        { gait: Math.abs(swing) > 0.2 ? 1 : 0, pose: "stand" },
        Math.sin(time * 0.35) * 3,
        0.2,
        swing > 0 ? Math.PI / 2 : -Math.PI / 2,
      );
    }
  });
}

// Where the gym's three locals stand and what they are doing: the coach holding the pads up on the mats, a lifter by the dumbbells, a
// boxer at the far bag.
function gymLocals(
  at: number,
  beat: boolean,
): readonly [number, number, number, Act] {
  if (at === 0) return [1.3, 0.6, Math.atan2(-1.3, -1.1), { pose: "stance" }];
  if (at === 1)
    return [-7.4, -2.2, 0.5, { pose: beat ? "liftHigh" : "lift", snap: 0.3 }];
  return [7, -1.4, Math.PI, { pose: beat ? "punchHit" : "stance", snap: 0.3 }];
}
