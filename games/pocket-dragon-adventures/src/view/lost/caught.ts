import { Vector3 } from "three";

import { sprays } from "../fx/particles.ts";
import type { LairDraw } from "../lair/lair.ts";
import { between, lostAt, lostBeats as b } from "./beats.ts";
import type { Hands } from "./hands.ts";
import { cyan, filmLamp, warm } from "./light.ts";

// His hands coming up out of the dark under them, taking their weight, and closing round them; the suit coming down over his skin all the
// while. Gives the glows after its own.
const push = new Vector3();
const spot = new Vector3();
const spark = filmLamp(cyan);
const rim = filmLamp(warm);

export function caught(
  { dt, fire, glows, lamps, time }: LairDraw,
  s: number,
  hands: Hands,
  from: number,
): number {
  // They come up to meet it, give a little under it, and close.
  const rise = between(s, b.hands, b.lands - 0.4);
  const give =
    -0.05 * Math.exp(-Math.max(0, s - b.lands) * 2.2) * (s > b.lands ? 1 : 0);
  const close = between(s, b.holds, b.holds + 3.2);
  hands.group.position
    .set(0, -1.9 * (1 - rise) - 0.2 + give + 0.03 * Math.sin(time * 0.9), -0.5)
    .add(lostAt);
  hands.update(
    {
      closed: 0.15 + 0.75 * close,
      fingers: 0.24 + 0.1 * rise + 0.44 * close,
      thumbs: 0.05 + 0.75 * close,
    },
    0.42 + 0.34 * between(s, b.hands + 0.4, b.close2 + 1.5),
    time,
  );
  // The light of his suit, from underneath and behind; and a warmer one as he has them.
  spark.at.set(1.7, 0.4, -1.4).add(lostAt);
  spark.power = 4.5 * rise;
  rim.at.set(-1.9, 0.9, -1.2).add(lostAt);
  rim.power = 2.5 + 3.5 * close;
  lamps.unshift(spark, rim);
  glows.set(
    from,
    spot.set(0, 0.45, 0.5).add(lostAt),
    2.6,
    warm,
    0.1 * close * (0.8 + 0.2 * Math.sin(time * 1.4)),
    0,
  );
  // The last of the squares, going up like sparks.
  if (Math.floor(time * 7) !== Math.floor((time - dt) * 7))
    fire.emit(
      spot.set(0.35 * Math.sin(time * 9), 0.5, 0.5).add(lostAt),
      push.set(0, 0.5, 0),
      sprays.pixel,
      0.5,
    );
  return from + 1;
}
