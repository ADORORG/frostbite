import { Color, Vector3 } from "three";

import type { Scene } from "../../encore.ts";
import { ease } from "../beast/stance.ts";
import type { LostAir } from "../lost/light.ts";
import { moonWay } from "./dawn.ts";
import {
  createFlown,
  flightBeats,
  flightSeconds,
  flown,
  inFlight,
} from "./path.ts";
import { flightShot, morningAt } from "./shots.ts";

// The light of the last flight once it is out of the hall, and its lens: the moon behind them, and then the morning ahead. Null otherwise.
const night = new Color("#6a6ad0");
const day = new Color("#ffb48a");
const moonlight = new Color("#c4ccff");
const sunlight = new Color("#ff9a52");
const sky = new Color();
const key = {
  colour: new Color(),
  from: new Vector3(),
  power: 0,
};
const now = createFlown();
const focus = new Vector3();
const low = new Vector3(1.6, 2.4, -9);
const none = new Color("#000000");

export function flightAir(scene: Scene | null, alpha: number): LostAir | null {
  if (!inFlight(scene)) return null;
  const s = flightSeconds(scene, alpha);
  if (s < flightBeats.out) return null;
  const morning = morningAt(s);
  sky.copy(night).lerp(day, morning * 0.8);
  key.colour.copy(moonlight).lerp(sunlight, ease(morning * 1.6));
  key.from
    .copy(moonWay)
    .multiplyScalar(9)
    .lerp(low, ease(morning * 1.6));
  key.power = 2.4 + 0.7 * morning;
  focus.copy(flown(s, now).at);
  return {
    air: none,
    bright: 1.25 + 0.15 * morning,
    focus,
    key,
    lens: flightShot(s),
    sky,
    thick: 0,
    withHero: true,
  };
}
