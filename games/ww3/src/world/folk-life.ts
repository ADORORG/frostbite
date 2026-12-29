import { at, runs, show, walks } from "./folk-body.ts";
import { choose, strollTo, want } from "./folk-choices.ts";
import { createCompanyKeeper } from "./folk-company.ts";
import { createManners } from "./folk-manners.ts";
import type { Folk, Seen } from "./folk-types.ts";
import { heightAt } from "./land.ts";
import { wayTo } from "./nav.ts";
import type { Point } from "./nav.ts";
import { type Place, places } from "./pastimes.ts";
import { posts } from "./folk-posts.ts";
import { pick } from "./pick.ts";
import { scatter } from "./scatter.ts";
import { settle } from "./solids.ts";
import { turnTo } from "./street.ts";

// The townsfolk, living: each has wants that grow, places they like, a pace and a way of moving, and goes about the island meeting them.
// They find their own way round what is in it, keep out of each other's and the player's way, stop to talk (one speaking, then the other,
// eye to eye), sit, dance, drink coffee, watch the riders; and they notice the player: a wave, a jump out of the way of the board, a ring
// round their dancing, and, once they are famous, people coming after them. The first four are Nova, Cedric, Augusta and Dex, each with a
// place of their own. None of it is in the rules, and nothing here decides anything.

export interface Life {
  readonly folk: readonly Folk[];
  step(dt: number, player: Seen, night: number): void;
  now(): number;
}

export function createLife(many: number, seed = 1): Life {
  let now = 0;
  let asked = seed * 7_919;
  const chance = (): number => {
    asked += 1;
    return scatter(asked, seed);
  };
  const taken = new Set<Place>();
  const own4 = posts();
  const folk: Folk[] = Array.from({ length: many }, (_, id): Folk => {
    const own = (salt: number): number => scatter(id * 31 + salt, seed + 101);
    const stood = { from: 0, name: "standEasy" };
    return {
      before: stood,
      brisk: 1.05 + own(1) * 0.5,
      came: -9,
      changed: -9,
      doing: stood,
      errand: { kind: "idle" },
      eyes: -1,
      gone: own(3) * 9,
      greeted: -99,
      high: 0,
      id,
      needs: {
        company: own(4),
        food: own(5),
        fun: own(6),
        peace: own(7),
        rest: own(8),
      },
      own,
      post: own4[id] ?? null,
      speaking: false,
      speed: 0,
      thinks: own(9),
      until: 0,
      x: 0,
      yaw: own(10) * 6.28,
      z: 0,
    };
  });
  const letGo = (one: Folk): void => {
    if (one.errand.kind === "stay") taken.delete(one.errand.at);
    if (one.errand.kind === "go" && one.errand.to !== null)
      taken.delete(one.errand.to);
    one.high = 0;
    one.speaking = false;
    one.eyes = -1;
  };
  const stayAt = (one: Folk, place: Place): void => {
    const [least, most] = place.lasts;
    one.errand = { at: place, kind: "stay" };
    one.until = now + least + (most - least) * chance();
    one.high = place.high;
    one.x = place.x;
    one.z = place.z;
    show(one, at(one, place.kind, chance()), now);
  };
  const goTo = (one: Folk, place: Place | null, to: Point): void => {
    const points = wayTo([one.x, one.z], to);
    if (points.length === 0) {
      one.errand = { kind: "idle" };
      one.until = now + 2 + chance() * 3;
      return;
    }
    if (place !== null) taken.add(place);
    one.errand = { kind: "go", points, to: place };
    one.until = now + 150;
  };
  // Somebody near enough and free enough to talk to.
  const companyFor = (one: Folk): Folk | null => {
    let best: Folk | null = null;
    let near = 26;
    for (const other of folk) {
      const kind = other.errand.kind;
      if (other === one || other.high > 0) continue;
      if (kind !== "go" && kind !== "stay" && kind !== "idle") continue;
      const far = Math.hypot(other.x - one.x, other.z - one.z);
      if (far < near && other.needs.company > 0.3) {
        near = far;
        best = other;
      }
    }
    return best;
  };
  const think = (one: Folk, night: number): void => {
    letGo(one);
    if (one.needs.company > 0.55 && chance() < 0.75) {
      const other = companyFor(one);
      if (other !== null) {
        const dx = one.x - other.x;
        const dz = one.z - other.z;
        const far = Math.max(0.1, Math.hypot(dx, dz));
        const points = wayTo(
          [one.x, one.z],
          [other.x + (dx / far) * 1.05, other.z + (dz / far) * 1.05],
        );
        if (points.length > 0) {
          letGo(other);
          one.errand = { kind: "meet", points, with: other.id };
          one.until = now + 40;
          other.errand = { for: one.id, kind: "wait" };
          other.until = now + 40;
          return;
        }
      }
    }
    const place = choose(one, taken, night, chance);
    if (place !== null) goTo(one, place, [place.x, place.z]);
    else goTo(one, null, strollTo(one, chance));
  };
  const face = (one: Folk, x: number, z: number, dt: number): void => {
    one.yaw +=
      turnTo(one.yaw, Math.atan2(x - one.x, z - one.z)) *
      (1 - Math.exp(-dt * 6));
  };
  // Steps along a way, round whoever is in it; true once there.
  const along = (
    one: Folk,
    points: Point[],
    player: Seen,
    dt: number,
    run: boolean,
  ): boolean => {
    const next = points[0];
    if (next === undefined) return true;
    let dx = next[0] - one.x;
    let dz = next[1] - one.z;
    const left = Math.hypot(dx, dz);
    if (left < (points.length > 1 ? 0.6 : 0.16)) {
      points.shift();
      return points.length === 0;
    }
    dx /= left;
    dz /= left;
    const mind = (x: number, z: number, wide: number): void => {
      const ax = one.x - x;
      const az = one.z - z;
      const far = Math.hypot(ax, az);
      if (far > wide || far < 1e-4) return;
      const push = ((wide - far) / wide) ** 1.2 * 1.5;
      // Aside as well as away, so two who meet go round each other.
      dx += (ax / far) * push + (-az / far) * push * 0.7;
      dz += (az / far) * push + (ax / far) * push * 0.7;
    };
    if (left > 1.4)
      for (const other of folk)
        if (other !== one && other.high === 0) mind(other.x, other.z, 1);
    if (player.here) mind(player.x, player.z, 1.25);
    const length = Math.max(0.001, Math.hypot(dx, dz));
    const uphill = Math.max(
      0.6,
      1 -
        Math.max(0, heightAt(one.x + dx, one.z + dz) - heightAt(one.x, one.z)),
    );
    const pace = Math.min(
      (run ? 2.9 : one.brisk) * uphill,
      left / Math.max(dt, 0.001),
    );
    one.speed += (pace - one.speed) * (1 - Math.exp(-dt * 5));
    const [x, z] = settle(
      one.x + (dx / length) * one.speed * dt,
      one.z + (dz / length) * one.speed * dt,
      0.3,
    );
    // (Somebody getting up off a bench steps out of it, rather than being outside it at once.)
    const moved = Math.hypot(x - one.x, z - one.z);
    const share = Math.min(1, ((one.speed + 0.9) * dt) / Math.max(moved, 1e-6));
    one.gone += moved * share;
    one.x += (x - one.x) * share;
    one.z += (z - one.z) * share;
    face(one, one.x + dx, one.z + dz, dt);
    show(one, run ? runs(one) : walks(one), now);
    return false;
  };
  const keepCompany = createCompanyKeeper(folk, {
    bring(one, x, z, place) {
      letGo(one);
      Object.assign(one, { came: now, speed: 0, x, z });
      if (place === null) {
        one.errand = { kind: "idle" };
        one.until = now + chance() * 2;
        return;
      }
      taken.add(place);
      stayAt(one, place);
      one.yaw = place.yaw;
    },
    chance,
    taken,
  });
  const live = createManners(folk, {
    along,
    chance,
    face,
    letGo,
    now: () => now,
    stayAt,
  });
  // Everybody somewhere to begin with: most at something already, the rest on their way.
  for (const one of folk) {
    const place =
      one.post ??
      (one.own(12) < 0.62
        ? pick(places, Math.floor(one.own(13) * places.length))
        : null);
    if (
      place !== null &&
      !taken.has(place) &&
      (place.kind !== "sell" || one.id === 0)
    ) {
      taken.add(place);
      stayAt(one, place);
      one.until = now + one.own(14) * 40;
      one.yaw = place.yaw;
      continue;
    }
    const [x, z] = strollTo(one, chance);
    one.x = x;
    one.z = z;
    one.errand = { kind: "idle" };
    one.until = one.own(14) * 3;
  }
  return {
    folk,
    now: () => now,
    step(dt, player, night) {
      now += dt;
      keepCompany(now, player);
      // One new route a frame at most, so nobody's thinking is ever felt.
      let thought = false;
      for (const one of folk) {
        want(one, dt);
        if (
          one.errand.kind !== "go" &&
          one.errand.kind !== "meet" &&
          one.errand.kind !== "follow"
        )
          one.speed = 0;
        live(one, player, dt);
        if (now < one.until || thought || now < one.thinks) continue;
        const { kind } = one.errand;
        if (kind === "talk" || kind === "greet") {
          letGo(one);
          one.errand = { kind: "idle" };
          one.until = now + 0.4 + chance();
          continue;
        }
        one.thinks = now + 0.5;
        thought = true;
        think(one, night);
      }
    },
  };
}
