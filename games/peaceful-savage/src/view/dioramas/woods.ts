import { CatmullRomCurve3, Group, TubeGeometry } from "three";

import { smooth } from "../body/profile.ts";
import {
  ball,
  block,
  circle,
  type Diorama,
  drum,
  enamel,
  lit,
  metal,
  point,
  put,
  wooden,
} from "./kit.ts";
import { engine, rails } from "./train.ts";

// Woods's telegraph: the engine, still running, sends its message up into the wire beside the line; short, long, short, it runs from pole to
// pole to the station, whose lamp answers; and the train knows to slow down and stop.
const poles = 11;
// The message, as marks of light: how long each is, and how far apart.
const message = [1, 2.4, 1, 1, 2.4] as const;

export function woods(): Diorama {
  const group = new Group();
  const train = engine("#1f4f8f", 2);
  group.add(rails(), train.group);
  const wood = wooden();
  const glassy = lit("#8fe0ff", 0.9);
  for (let k = 0; k < poles; k += 1) {
    const at = circle(1.06, (k / poles) * Math.PI * 2);
    group.add(
      drum(0.008, 0.42, wood, [at.x, 0.21, at.z], 10),
      ball(0.012, glassy, [at.x, 0.43, at.z]),
    );
  }
  const wire = new CatmullRomCurve3(
    Array.from({ length: poles * 2 }, (_, k) =>
      circle(1.06, (k / (poles * 2)) * Math.PI * 2, k % 2 === 0 ? 0.43 : 0.4),
    ),
    true,
  );
  group.add(
    put(new TubeGeometry(wire, 160, 0.0024, 5, true), metal("#d08a4a")),
  );
  // The station, in the middle, its own wire coming in to it.
  const station = new Group();
  station.add(
    block([0.4, 0.16, 0.22], wooden("#e0c4a0"), [0, 0.1, 0]),
    block([0.5, 0.02, 0.4], wooden("#a56a4a"), [0, 0.2, 0.04]),
    block([0.52, 0.018, 0.5], wooden("#8a7a86"), [0, 0.01, 0.06]),
    block([0.07, 0.11, 0.012], enamel("#174a5a"), [0, 0.075, 0.112]),
  );
  for (const x of [-0.13, 0.13])
    station.add(
      block([0.07, 0.06, 0.008], lit("#ffd98a", 1.6), [x, 0.11, 0.113]),
    );
  const bell = ball(0.02, lit("#ff6a3a", 3), [0.21, 0.27, 0.12]);
  const answer = ball(0.02, lit("#6affa0", 3), [0.21, 0.27, 0.12]);
  station.add(drum(0.007, 0.26, metal(), [0.21, 0.13, 0.12]), bell, answer);
  group.add(station);
  const inward = new CatmullRomCurve3([
    circle(1.06, 0, 0.43),
    point(0.05, 0.5, 0.6),
    point(0, 0.22, 0.06),
  ]);
  group.add(put(new TubeGeometry(inward, 40, 0.0024, 5), metal("#d08a4a")));
  const marks = message.map((long) => {
    const mark = ball(0.011, lit("#8ff0ff", 3.4));
    mark.scale.set(1, 1, long);
    group.add(mark);
    return mark;
  });
  const [begins, there] = [1.1, 4.3];
  let round = 0;
  let last = 0;
  return {
    day: 1,
    glow: "#7fd8ff",
    group,
    sky: "#1c2a6e",
    update(since, time) {
      const dt = Math.max(0, Math.min(0.1, since - last));
      last = since;
      if (since < 0.05) round = 2.1;
      round += dt * 0.62 * (1 - smooth(4.9, 6.6, since));
      train.update(round, 1 - 0.7 * smooth(4.9, 6.6, since), time);
      marks.forEach((mark, k) => {
        const gone = (since - begins - k * 0.2) / (there - begins);
        mark.visible = gone > 0 && gone < 1.18;
        if (!mark.visible) return;
        // Up out of the engine into the wire, along it to the first pole, and in to the station.
        const from = (2.35 / (Math.PI * 2)) % 1;
        if (gone < 1) {
          const along = from + gone * (1 - from);
          const place = wire.getPointAt(along % 1);
          const up = smooth(0, 0.1, gone);
          mark.position.copy(train.cup).lerp(place, up);
          mark.lookAt(wire.getPointAt((along + 0.01) % 1));
        } else {
          const t = Math.min(1, (gone - 1) / 0.18);
          mark.position.copy(inward.getPointAt(t));
          mark.lookAt(inward.getPointAt(Math.min(1, t + 0.02)));
        }
      });
      const heard = since > there + 0.35;
      bell.visible = !heard && Math.sin(time * 6) > -0.2;
      answer.visible = heard && Math.sin(time * 11) > -0.4;
      const out = smooth(1.6, 3.2, since);
      const home = smooth(3.9, 5, since);
      const near = circle(1.5, round + 0.2, 0.36);
      const far = circle(2.3, 1.7 - since * 0.2, 0.95);
      const at = near.lerp(far, out).lerp(point(0.72, 0.62, 1.95), home);
      return {
        at,
        fov: 38 - home * 5,
        to: train.cup
          .clone()
          .lerp(point(0, 0.18, 0), Math.min(1, out * 0.75 + home)),
      };
    },
  };
}
