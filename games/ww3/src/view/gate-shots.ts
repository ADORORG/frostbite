import { Vector3 } from "three";

import type { Shot } from "./camera.ts";
import { cameraAt, openingLength, pace } from "./credits-path.ts";
import { gateTimes, powerAt, wakeAt } from "./gate-time.ts";
import type { Scene3 } from "./scene3.ts";
import { floorOf, tunnel } from "./scenes/cave-shape.ts";
import { drop, flight, flown, lands, stand } from "./scenes/gate-path.ts";
import { gateAt } from "./scenes/gate-size.ts";
import type { SparkMoment } from "./scenes/spark.ts";
import type { Place, Sets } from "./solos.ts";

// The Fate Gate on screen, on the clock in `gate-time.ts`. The camera comes on down the old way (from where the opening left it) and falls in
// behind a small figure walking out of it with the colossal doors before them, while the spark races on round the gate. It cuts to the
// whole gate for the title; then close and low by the figure as they hold up the device and its light strikes the doors; back out as the
// power climbs and the symbols wake; and down again as the light comes back and opens into the hologram over them, where it rests while
// the player chooses. Once fate is asked, the symbol swells, the hologram bursts, the doors swing open on the light, the wrestler fate
// picked walks out of it, and the camera rushes into the light (the picture goes white: `show.ts`) before the Road flies down to their
// start pad.

export const rushFrom = 2.9;
const door = gateAt;

const ease = (t: number): number => {
  const f = Math.max(0, Math.min(1, t));
  return f * f * (3 - 2 * f);
};
const at = (x: number, y: number, z: number): Vector3 => new Vector3(x, y, z);
const { drop: down, raise, ready, strike, title, wake } = gateTimes;

// Down the way the figure is at `t`: walking out of it; then, as the picture cuts to the whole gate, most of the way to the doors.
const stride = 2.1;
const out = tunnel.mouth + 5;
const near = stand + 7;
export function walkerAt(t: number): number {
  if (t < title) return out - stride * t;
  return Math.max(
    stand,
    near - ((near - stand) * (t - title)) / (raise - title - 0.5),
  );
}

// The camera behind them: in from the opening's flight as fast as that was going, slowing to their walk.
const settles = 2.5;
const begins = cameraAt(openingLength);
const behind = 4.6;
function walkingOut(t: number): Shot {
  const k = Math.min(1, t / settles);
  const [far, last] = [begins.z, walkerAt(settles) + behind];
  const z =
    t < settles
      ? far * (2 * k ** 3 - 3 * k * k + 1) -
        pace * settles * (k ** 3 - 2 * k * k + k) +
        last * (3 * k * k - 2 * k ** 3) -
        stride * settles * (k ** 3 - k * k)
      : walkerAt(t) + behind;
  const by = ease(k);
  return {
    fov: 46 + 8 * by,
    from: at(1.35 * by, begins.y + (1.7 - begins.y) * by, z),
    kind: "fly",
    look: at(0, begins.y - 1.3, z - 7.5).lerp(at(-0.6, 9.4, door), by * 0.9),
  };
}

// The whole gate, low and looking up, going slowly in.
const whole = (push: number): Shot => ({
  fov: 47,
  from: at(0, 4 + push, stand + 33 - push * 4),
  kind: "fly",
  look: at(0, 13.6, door),
});

// Close by the figure, low, looking up past the arm that holds the device; and on up with its light to the doors.
function raising(t: number): Shot {
  const drift = (t - raise) * 0.18;
  const follow = ease((t - strike) / 0.7);
  return {
    fov: 44 + 10 * follow,
    from: at(-1.15 + drift, 1.25, stand + 2.5),
    kind: "fly",
    look: at(0.1, 2.3, stand).lerp(at(0, 10.5, door), follow * 0.55),
  };
}

// Before the hologram, choosing: it stands to one side of the picture, its panel on the other.
const restFrom = at(1.6, 2.2, stand + 21.5);
const restLook = at(2.3, 6, stand);
const resting: Shot = {
  at: restLook,
  back: restFrom.z - restLook.z,
  kind: "wide",
  up: restFrom.y - restLook.y,
};

function wayIn(t: number): Shot {
  if (t < title) return walkingOut(t);
  if (t < raise) return whole((t - title) / (raise - title));
  if (t < wake) return raising(t);
  const from = whole(1 + (t - wake) / (down - wake));
  if (t < down) return from;
  if (from.kind !== "fly") return from;
  const k = ease((t - down) / (ready - down));
  return {
    fov: 47 - 7 * k,
    from: from.from.clone().lerp(restFrom, k),
    kind: "fly",
    look: from.look.clone().lerp(restLook, k),
  };
}

// Where the spark is at `t` seconds into the way in: flying, hanging at the doors, coming down, then fading into the hologram.
function sparkOf(t: number): SparkMoment | null {
  if (t < lands)
    return {
      fade: 0,
      swell: 1,
      tail: 1 - ease((t - lands + 1.2) / 1.2),
      u: flown(t),
      way: flight,
    };
  if (t < down) return { fade: 0, swell: 1.25, tail: 0, u: 1, way: flight };
  if (t >= ready) return null;
  const fade = ease((t - down - 1.1) / 0.5);
  return {
    fade,
    swell: 1.25 + 0.55 * ease((t - down) / 1.2) + 2 * fade,
    tail: ease((t - down) / 0.3),
    u: ease((t - down) / 1.2),
    way: drop,
  };
}

export function atTheGate(
  now: Extract<Scene3, { kind: "gate" }>,
  { gate, hand }: Pick<Sets, "gate" | "hand">,
  place: Place,
  time: number,
): Shot {
  if (now.opened < 0) {
    const t = time - now.started;
    const shot = t < ready ? wayIn(t) : resting;
    const z = walkerAt(t);
    const lifts = ease((t - raise - 0.1) / 0.8);
    place(
      {
        ground: floorOf(0, z),
        ...(z > stand
          ? { gait: 1, pose: "stand" }
          : { mix: lifts, next: "raise", pose: "stand" }),
      },
      0,
      z,
      0,
      Math.PI,
    );
    const holding = hand();
    gate.update(time, {
      device:
        holding === null || t < raise - 0.2
          ? null
          : {
              at: holding,
              lit: ease((t - raise - 0.7) / 0.5),
              struck: (t - strike) / (down - strike),
            },
      eye: shot.kind === "fly" ? shot.from.z : stand + 16,
      holo: ease((t - down - 1) / 1),
      hover: now.hover,
      open: 0,
      picked: -1,
      power: powerAt(t),
      spark: sparkOf(t),
      wake: wakeAt(t),
    });
    return shot;
  }
  const picked = time - now.opened;
  const open = Math.max(0, Math.min(1, (picked - 0.5) / 1.6));
  gate.update(time, {
    device: null,
    holo: 1,
    hover: now.hover,
    open,
    picked,
    power: 1,
    spark: null,
    wake: 1,
  });
  const comes = ease((picked - 1.2) / 1.6);
  place(
    comes < 1 ? { gait: 1, pose: "stand" } : { pose: "flex" },
    0,
    door + comes * (stand - door),
  );
  const rush = Math.max(0, picked - rushFrom);
  return {
    at: at(0, 6 + rush * 2, stand - 4 - rush * 6),
    back: Math.max(2, 18 - rush * 14),
    kind: "wide",
    up: -1,
  };
}

// Fate's light: how white the picture goes as the camera rushes into the open gate (0 to 2, past 1 blinding; the flash fades once the
// town is on screen).
export const gateWhite = (now: Scene3, time: number): number =>
  now.kind === "gate" && now.opened >= 0
    ? Math.max(0, Math.min(2, (time - now.opened - rushFrom) / 0.65))
    : 0;
