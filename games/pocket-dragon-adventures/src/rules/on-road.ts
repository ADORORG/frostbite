import { full } from "./constants.ts";
import { hit } from "./harm.ts";
import { acrossAt, burns, isGood, type Item, type Placed } from "./road.ts";
import type { Chase, PlayState } from "./types.ts";

// What the go-kart meets on the road: what it runs over, what the dragon's fire clears out of its way, and the hail that comes down on it.
export const crawl = 230;
export const fuelFull = 100_000;
const fuelCan = 38_000;
const boostTicks = 45;
const shieldTicks = 210;
const spinTicks = 30;
const slipTicks = 26;
const across = 1_150;
const crashHurt = 110;
const acidHurt = 70;
const snareHurt = 60;
const boxCoins = 5;
const hailHurt = 35;
const heartHeals = 250;
const kartFire = 17_000;
const hailEvery = 26;
export const hailWarning = 22;
const hailReach = 900;

function met(
  state: PlayState,
  chase: Chase,
  { holds, kind }: Placed,
): PlayState {
  const on = (more: Partial<Chase>): PlayState => ({
    ...state,
    chase: { ...chase, ...more },
  });
  switch (kind) {
    case "diesel":
      return on({ fuel: Math.min(fuelFull, chase.fuel + fuelCan) });
    case "boost":
      return on({ boost: boostTicks });
    case "coin":
      return on({ coins: chase.coins + 1 });
    case "shield":
      return on({ shield: shieldTicks });
    case "heart": {
      const well = on({});
      return { ...well, health: Math.min(full, state.health + heartHeals) };
    }
    case "puddle":
      return chase.shield > 0 ? state : on({ slip: slipTicks });
    case "ice":
      return chase.shield > 0 ? state : on({ slip: slipTicks * 2 });
    case "box": {
      // Whatever was in it, there and then; coins come by the handful.
      const inside = holds ?? "boost";
      return inside === "coin"
        ? on({ coins: chase.coins + boxCoins })
        : met(state, chase, { kind: inside, s: chase.s, x: chase.x });
    }
    case "snare":
      return chase.shield > 0
        ? state
        : hit(on({ boost: 0, spin: 14, speed: crawl }), snareHurt);
    case "banana":
    case "peeler":
      return chase.shield > 0
        ? state
        : on({ spin: spinTicks, spins: chase.spins + 1 });
    case "acid":
      return chase.shield > 0 ? state : hit(on({ slip: slipTicks }), acidHurt);
    case "rock":
      return chase.shield > 0
        ? on({ speed: Math.trunc((chase.speed * 7) / 10) })
        : hit(on({ boost: 0, speed: crawl }), crashHurt);
  }
}
const flat = (kind: Item): boolean =>
  kind === "puddle" || kind === "ice" || kind === "acid" || kind === "boost";

// Everything between where the kart was and where it is that it ran over; in the air it clears whatever lies on the ground.
export function runOver(state: PlayState, was: number): PlayState {
  let next = state;
  const { chase } = state;
  if (chase === null) return state;
  chase.course.items.forEach((item, k) => {
    const now = next.chase;
    if (now === null || now.gone[k] !== 0) return;
    if (item.s <= was || item.s > now.s) return;
    if (Math.abs(acrossAt(item, next.tick) - now.x) > across) return;
    const good =
      item.kind === "box" || (isGood(item.kind) && item.kind !== "boost");
    if (next.airborne > 0 && !good) return;
    const gone = [...now.gone];
    if (!flat(item.kind)) gone[k] = next.tick;
    next = met(next, { ...now, gone }, item);
  });
  return next;
}

// Its breath goes a long way down the road, and takes a good width of it.
export function burnAhead(state: PlayState, chase: Chase): Chase {
  let gone: number[] | null = null;
  let burnt = chase.burnt;
  const caught = (item: Placed): boolean =>
    burns(item.kind) &&
    item.s > chase.s &&
    item.s < chase.s + kartFire &&
    Math.abs(acrossAt(item, state.tick) - chase.x) < across + 350;
  chase.course.items.forEach((item, k) => {
    if (chase.gone[k] !== 0 || !caught(item)) return;
    gone ??= [...chase.gone];
    gone[k] = -state.tick;
    burnt += 1;
  });
  return gone === null ? chase : { ...chase, burnt, gone };
}

export function hailstones(
  state: PlayState,
  chase: Chase,
  stormy: boolean,
): PlayState {
  // They come down ahead of the kart, where their shadows have grown.
  const falling = chase.hail.filter((stone) => stone.lands > state.tick);
  const landed = chase.hail.some(
    (stone) =>
      stone.lands === state.tick &&
      Math.abs(stone.z - chase.s) < hailReach * 1.6 &&
      Math.abs(stone.x - chase.x) < hailReach,
  );
  if (stormy && state.tick % hailEvery === 0)
    falling.push({
      lands: state.tick + hailWarning,
      x: chase.x + (((state.tick / hailEvery) % 3) - 1) * 1_300,
      z: chase.s + chase.speed * hailWarning,
    });
  const next = { ...state, chase: { ...chase, hail: falling } };
  return landed && chase.shield === 0 ? hit(next, hailHurt) : next;
}
