import { show, stands, waves } from "./folk-body.ts";
import type { Folk, Seen } from "./folk-types.ts";
import type { Point } from "./nav.ts";
import type { Place } from "./pastimes.ts";
import { pick } from "./pick.ts";
import { turnTo } from "./street.ts";

// What somebody does from moment to moment with the errand they are on, and how they behave to those round them: walking up to a friend and
// talking by turns, eye to eye; and noticing the player.

export interface Means {
  along(
    one: Folk,
    points: Point[],
    player: Seen,
    dt: number,
    run: boolean,
  ): boolean;
  chance(): number;
  face(one: Folk, x: number, z: number, dt: number): void;
  letGo(one: Folk): void;
  now(): number;
  stayAt(one: Folk, place: Place): void;
}

const apart = (one: Folk, x: number, z: number): number =>
  Math.hypot(one.x - x, one.z - z);
// Whose turn it is to speak: each has a few seconds, never the same twice running.
const speaks = (since: number, first: boolean): boolean =>
  Math.floor((since + Math.sin(since * 0.31) * 1.1) / 3.7) % 2 ===
  (first ? 0 : 1);

export function createManners(
  folk: readonly Folk[],
  { along, chance, face, letGo, now, stayAt }: Means,
): (one: Folk, player: Seen, dt: number) => void {
  // Leaves off what they are doing for the player, for a while.
  const turnToPlayer = (one: Folk, name: string, lasts: number): void => {
    letGo(one);
    one.errand = { kind: "greet" };
    one.until = now() + lasts;
    one.greeted = now();
    one.eyes = -2;
    show(one, name, now());
  };
  const notice = (one: Folk, player: Seen): boolean => {
    if (!player.here) return false;
    const { kind } = one.errand;
    if (kind === "greet" || kind === "follow") return false;
    const far = apart(one, player.x, player.z);
    if (far > 11) return false;
    const lately = now() - one.greeted;
    // The board coming straight through: a jump out of the way.
    if (
      player.board &&
      player.speed > 6 &&
      far < 1.7 &&
      lately > 6 &&
      one.high === 0
    ) {
      turnToPlayer(one, "hop", 1.3);
      return true;
    }
    // Dancing in the street gathers a ring, on their feet.
    if (player.dancing && lately > 9 && one.high === 0 && chance() < 0.06) {
      turnToPlayer(one, chance() < 0.55 ? "groove" : "cheer", 7 + chance() * 5);
      return true;
    }
    if (far > 6.5 || lately < 38 || player.speed > 5 || kind === "talk")
      return false;
    if (chance() > 0.006 + player.fame * 0.03) return false;
    if (one.high > 0) {
      one.greeted = now();
      one.eyes = -2;
      return false;
    }
    if (player.fame > 0.45 && chance() < 0.4) {
      letGo(one);
      one.errand = { kind: "follow" };
      one.until = now() + 9 + chance() * 9;
      one.greeted = now();
      one.eyes = -2;
      return true;
    }
    turnToPlayer(
      one,
      player.fame > 0.7 && chance() < 0.5 ? "cheer" : waves(one),
      2.4 + chance(),
    );
    return true;
  };
  const talking = (one: Folk, other: Folk, since: number): void => {
    const speaking = speaks(since, one.id < other.id);
    one.speaking = speaking;
    one.eyes = other.id;
    // The one speaking has a hand up now and then; the other stands and nods along.
    const beat = Math.floor(since / 1.15 + one.id * 0.7) % 4;
    show(
      one,
      speaking && beat !== 3
        ? beat % 2 === 0
          ? "talkA"
          : "talkB"
        : stands(one),
      now(),
    );
  };
  return (one, player, dt) => {
    if (notice(one, player)) return;
    const { errand } = one;
    switch (errand.kind) {
      case "go": {
        const run = errand.to?.kind === "stretch";
        if (!along(one, errand.points, player, dt, run)) return;
        if (errand.to !== null) stayAt(one, errand.to);
        else {
          one.errand = { kind: "idle" };
          one.until = now() + 1.5 + chance() * 6;
        }
        return;
      }
      case "stay":
        one.yaw += turnTo(one.yaw, errand.at.yaw) * (1 - Math.exp(-dt * 5));
        if (one.eyes === -2 && apart(one, player.x, player.z) > 8)
          one.eyes = -1;
        return;
      case "idle":
        show(one, stands(one), now());
        return;
      case "meet": {
        const other = pick(folk, errand.with);
        const there = along(one, errand.points, player, dt, false);
        if (!there && apart(one, other.x, other.z) > 1.15) return;
        const lasts = now() + 13 + chance() * 24;
        for (const [a, b] of [
          [one, other],
          [other, one],
        ] as const) {
          a.errand = { from: now(), kind: "talk", with: b.id };
          a.until = lasts;
        }
        return;
      }
      case "wait": {
        const other = pick(folk, errand.for);
        face(one, other.x, other.z, dt);
        one.eyes = other.id;
        show(
          one,
          apart(one, other.x, other.z) < 7 && one.own(15) < 0.5
            ? waves(one)
            : stands(one),
          now(),
        );
        // Whoever was coming has gone somewhere else.
        if (other.errand.kind !== "meet" || other.errand.with !== one.id)
          one.until = now();
        return;
      }
      case "talk": {
        const other = pick(folk, errand.with);
        face(one, other.x, other.z, dt);
        if (other.errand.kind !== "talk" || other.errand.with !== one.id) {
          one.until = now();
          return;
        }
        // Parting, half of them wave and a few hug.
        const left = one.until - now();
        if (left < 2.2) {
          one.speaking = false;
          show(one, (one.id + other.id) % 3 === 0 ? "hug" : waves(one), now());
        } else talking(one, other, now() - errand.from);
        return;
      }
      case "greet":
        face(one, player.x, player.z, dt);
        return;
      case "follow": {
        const far = apart(one, player.x, player.z);
        if (far > 16 || !player.here) {
          one.until = now();
          return;
        }
        if (far > 2.6)
          along(
            one,
            [[player.x, player.z]],
            { ...player, here: false },
            dt,
            far > 5,
          );
        else {
          one.speed = 0;
          face(one, player.x, player.z, dt);
          show(one, one.own(16) < 0.5 ? waves(one) : "cheer", now());
        }
        return;
      }
    }
  };
}
