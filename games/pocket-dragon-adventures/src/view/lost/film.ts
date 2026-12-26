import { Euler, Group, Quaternion, Vector3 } from "three";

import { sprays } from "../fx/particles.ts";
import { createGlitchy } from "../glitchy/glitchy.ts";
import type { LairDraw } from "../lair/lair.ts";
import type { Rocket } from "../lair/rocket.ts";
import {
  between,
  glitchyAt,
  lostAt,
  lostBeats as b,
  lostSet,
  sunSize,
  sunSpot,
} from "./beats.ts";
import { caught } from "./caught.ts";
import { dive } from "./dive.ts";
import { createHands } from "./hands.ts";
import { buildHold } from "./hold.ts";
import { cyan, filmLamp, pink, warm } from "./light.ts";
import { createLittle } from "./little.ts";
import { lostPose } from "./poses.ts";
import { createLostSky } from "./sky.ts";

// What becomes of the last rocket when nobody stops it. It goes up into the sun with every egg in it; in its belly three of them hatch; and
// Glitchy comes out of nowhere, gathers them up and gets them out as it burns. The blast knocks it cold. It drifts, with the three of them
// hanging on to it, down into the two hands of a man in a suit of tiny plates, who holds them all, very gently.
export interface Lost {
  readonly group: Group;
  prepare(): void;
  // Puts it away, and the rocket back as it was.
  hide(rocket: Rocket): void;
  update(
    draw: LairDraw,
    s: number,
    rocket: Rocket,
  ): { readonly glows: number; readonly shake: number };
}

const eye = new Vector3();
const push = new Vector3();
const spot = new Vector3();

export function createLost(detail: number): Lost {
  const group = new Group();
  group.name = "lost";
  group.visible = false;
  const sky = createLostSky();
  const hold = buildHold();
  hold.group.position.copy(lostAt);
  const glitchy = createGlitchy();
  const little = createLittle(detail);
  const hands = createHands();
  hands.group.scale.setScalar(7.6);
  group.add(sky.group, hold.group, glitchy.group, little.group, hands.group);
  const turn = new Euler(0, 0, 0, "YXZ");
  const lying = new Quaternion();
  const spark = filmLamp(cyan);
  const rim = filmLamp(warm);

  return {
    group,
    hide(rocket) {
      if (!group.visible) return;
      group.visible = false;
      rocket.group.quaternion.identity();
      rocket.group.scale.setScalar(1);
    },
    prepare() {
      glitchy.prepare();
      little.prepare();
      hands.prepare();
    },
    update(draw, s, rocket) {
      const { camera, dt, fire, from, lamps, time } = draw;
      const set = lostSet(s);
      group.visible = true;
      hold.group.visible = set === "inside";
      hands.group.visible = set === "hands" && hands.ready();
      rocket.group.visible = set === "outside" && s < b.dives;
      let glow = from;
      let shake = 0;
      eye.copy(camera.position);
      const ring = between(s, b.dives + 0.2, b.blast + 1.6);
      sky.update(
        time,
        sunSpot,
        set === "hands" ? 0 : sunSize(s),
        s < b.dives + 0.2 ? 0 : ring,
        eye,
      );

      // Glitchy, wherever it is.
      const now = glitchyAt(s, time);
      const { group: body } = glitchy;
      body.position.copy(now.at);
      turn.set(...now.turn);
      body.quaternion.setFromEuler(turn);
      body.scale.setScalar(1);
      body.visible = now.here > 0.01 && glitchy.ready();
      glitchy.clock.glitch.value = now.glitch;
      glitchy.clock.here.value = now.here;
      if (set === "hands") {
        // Down out of the dark, turning a little still, on to its side across his palms.
        const t = between(s, b.hands - 0.2, b.lands);
        const drop = 2.5 * (1 - t) ** 1.6;
        spot.set(0.36, 0.3 + drop, 0.52).add(lostAt);
        turn.set(
          -0.5 - 0.5 * (1 - t),
          0.1 + 0.9 * (1 - t),
          1.42 + 0.35 * (1 - t),
        );
        body.position.copy(spot);
        body.quaternion.copy(lying.setFromEuler(turn));
        body.scale.setScalar(0.82);
        body.visible = glitchy.ready();
        glitchy.clock.here.value = 1;
        glitchy.clock.glitch.value =
          Math.sin(s * 3.1) > 0.96
            ? 0.35 * (1 - between(s, b.lands, b.holds + 2))
            : 0;
      }
      glitchy.pose(lostPose(s, time), time);
      body.updateMatrixWorld(true);
      little.update(s, time, dt, body, hold);
      little.group.visible = set !== "outside" || body.visible;

      if (set === "inside") {
        hold.update(s, time, lamps, lostAt);
        shake += 0.012 + 0.02 * between(s, b.others, b.goes);
        // The squares it comes out of, gathering; and going.
        const comes =
          between(s, b.comes - 0.5, b.comes + 0.2) *
          (1 - between(s, b.whole - 0.1, b.whole + 0.3));
        const goes =
          between(s, b.goes - 0.4, b.goes) * (s < b.goes + 0.1 ? 1 : 0);
        for (let k = 0; k < Math.round(5 * Math.max(comes, goes)); k += 1) {
          const a = (time * 61 + k * 2.4) % 6.28;
          spot.set(
            now.at.x + Math.cos(a) * 0.9,
            now.at.y + 0.5 + Math.sin(a * 1.7) * 0.7,
            now.at.z + Math.sin(a) * 0.5,
          );
          push
            .copy(now.at)
            .setY(now.at.y + 0.5)
            .sub(spot)
            .multiplyScalar(goes > 0 ? -2.2 : 2.4);
          fire.emit(spot, push, sprays.pixel, 0.05);
        }
        spark.at.copy(now.at).setY(now.at.y + 0.6);
        spark.at.z += 0.9;
        spark.colour.copy(cyan).lerp(pink, 0.5 + 0.5 * Math.sin(time * 19));
        spark.power = 2.6 * Math.max(comes, goes) + 0.6 * now.here;
        // A warm light from this side, so faces are seen.
        rim.at.set(-0.6, 1.7, 2.6).add(lostAt);
        rim.power = 5.5;
        lamps.unshift(spark, rim);
      } else if (set === "outside") {
        const dived = dive(draw, s, rocket, now, glow);
        glow = dived.glows;
        shake += dived.shake;
      } else if (set === "hands") glow = caught(draw, s, hands, glow);
      return { glows: glow, shake };
    },
  };
}
