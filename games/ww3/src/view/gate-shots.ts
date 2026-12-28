import { Vector3 } from "three";

import type { Shot } from "./camera.ts";
import { gateTimes, wakeAt } from "./gate-time.ts";
import type { Scene3 } from "./scene3.ts";
import { tunnel } from "./scenes/cave-shape.ts";
import { gateAt } from "./scenes/gate-doors.ts";
import { drop, flight, sparkAt, stand } from "./scenes/gate-path.ts";
import type { Gate } from "./scenes/gate.ts";
import type { SparkMoment } from "./scenes/spark.ts";
import type { Place } from "./solos.ts";

// The Fate Gate on screen, on the clock in `gate-time.ts`. A magical spark comes down the long crystal tunnel, weaving between the
// crystals, out into the cave and round the huge gate, and the camera flies after it all the way; it comes to hang before the closed
// doors while a small figure walks up the lines of light, and the camera holds on the whole gate, low and looking up, for the title.
// The symbols wake round the gate one after another; then the spark comes down in a loose spiral over the figure and opens out into
// the hologram of the symbol the player is on as the camera eases down to it. Once fate is asked, the symbol swells, the hologram
// bursts, the doors swing open on the light, the wrestler fate picked walks out of it, and the camera rushes into the light (the
// picture goes white: `show.ts`) before the Road flies down to their start pad.

export const rushFrom = 2.9;
const door = gateAt;

const ease = (t: number): number => {
  const f = Math.max(0, Math.min(1, t));
  return f * f * (3 - 2 * f);
};

const gateMid = new Vector3(0, 16, door);
// The whole gate, low and looking up, and the close-up of the hologram over the figure.
const gateFrom = new Vector3(0, 5, stand + 40);
const gateLook = new Vector3(0, 17, door);
const closeFrom = new Vector3(0, 3, stand + 15.8);
const closeLook = new Vector3(0, 4.9, stand - 0.2);

// The camera after the spark: a little behind and above it, looking just past it; in the cave it stands out from the gate and turns
// toward it, so the gate stays in the picture as the spark goes round; and as the spark comes in to the doors it eases back to the
// whole gate.
function following(u: number): Shot {
  const { ahead, at } = sparkAt(u);
  const inCave = ease((tunnel.mouth + 10 - at.z) / 20);
  const away = at.clone().sub(gateMid).setY(0).normalize();
  const from = at
    .clone()
    .addScaledVector(ahead, -5.5)
    .add(new Vector3(0, 1.3, 0))
    .addScaledVector(away, 6 * inCave);
  const look = at
    .clone()
    .addScaledVector(ahead, 2)
    .lerp(gateMid, 0.55 * inCave);
  const landing = ease((u - 0.82) / 0.18);
  return {
    from: from.lerp(gateFrom, landing),
    kind: "fly",
    look: look.lerp(gateLook, landing),
  };
}

// Where the spark is at `t` seconds into the way in: flying, hanging at the doors, coming down, then fading into the hologram.
function sparkOf(t: number): SparkMoment | null {
  const { drop: down, ready, title } = gateTimes;
  if (t < title)
    return {
      fade: 0,
      swell: 1,
      tail: 1 - ease((t - title + 1.2) / 1.2),
      u: ease(t / title),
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

function wayIn(t: number): Shot {
  const { drop: down, ready, title } = gateTimes;
  if (t < title) return following(ease(t / title));
  if (t < down) {
    const push = (t - title) / (down - title);
    return {
      from: gateFrom.clone().add(new Vector3(0, push, -push * 5)),
      kind: "fly",
      look: gateLook,
    };
  }
  const k = ease((t - down) / (ready - down));
  return {
    from: gateFrom
      .clone()
      .add(new Vector3(0, 1, -5))
      .lerp(closeFrom, k),
    kind: "fly",
    look: gateLook.clone().lerp(closeLook, k),
  };
}

// Standing before the hologram, choosing.
const resting: Shot = {
  // (A little low, so the hologram hangs over the panel to choose with.)
  at: new Vector3(0, 4.9, stand - 0.2),
  back: 16,
  kind: "wide",
  up: -3,
};

export function atTheGate(
  now: Extract<Scene3, { kind: "gate" }>,
  gate: Gate,
  place: Place,
  time: number,
): Shot {
  if (now.opened < 0) {
    const t = time - now.started;
    const shot = t < gateTimes.ready ? wayIn(t) : resting;
    gate.update(time, {
      eye: shot.kind === "fly" ? shot.from.z : stand + 16,
      holo: ease((t - gateTimes.drop - 1) / 1),
      hover: now.hover,
      open: 0,
      picked: -1,
      spark: sparkOf(t),
      wake: wakeAt(t),
    });
    const walked = ease(
      (t - gateTimes.title * 0.45) / (gateTimes.title * 0.55),
    );
    place(
      walked < 1
        ? { gait: 1, pose: "stand" }
        : { face: "focus", pose: "stand" },
      0,
      tunnel.mouth - 12 + (stand - tunnel.mouth + 12) * walked,
      0,
      Math.PI,
    );
    return shot;
  }
  const picked = time - now.opened;
  const open = Math.max(0, Math.min(1, (picked - 0.5) / 1.6));
  gate.update(time, {
    holo: 1,
    hover: now.hover,
    open,
    picked,
    spark: null,
    wake: 1,
  });
  const out = ease((picked - 1.2) / 1.6);
  place(
    out < 1 ? { gait: 1, pose: "stand" } : { pose: "flex" },
    0,
    door + out * (stand - door),
  );
  const rush = Math.max(0, picked - rushFrom);
  return {
    at: new Vector3(0, 6 + rush * 2, stand - 4 - rush * 6),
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
