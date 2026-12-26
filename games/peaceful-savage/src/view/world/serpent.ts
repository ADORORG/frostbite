import { Group, Matrix4, Quaternion, Vector3 } from "three";

import { smooth } from "../body/profile.ts";
import { noise } from "../palette.ts";
import { buildSnakeBody } from "./snake/body.ts";
import { buildSnakeHead } from "./snake/head.ts";
import { centre, headAt, lie, risingLasts, risingWay } from "./snake/rising.ts";
import { snakeFacts } from "./snake/shapes.ts";
import { snakeLight } from "./snake/skin.ts";
import { createSpine } from "./snake/spine.ts";
import { gather } from "./gathering.ts";

// The giant sly snake, made of every feeling the bloodline was told to put away: a great grey body with the ancestors asleep in it, one
// against another, all along it, as they were modelled in Blender (`art/serpent`). Until the family comes to the hill in their jackets it
// is under the ground (burrow.ts); then it breaks out and winds itself round the hilltop (`snake/rising.ts`), and rears up to look down at
// them with sorrowful eyes. As the family works the moment through it warms to gold from the tail up; and when the tree is lit it lets them
// go: the body fades from the tail, and each of them rises out of it as light, home (they come to the tree in the hall: see ancestors.ts).
export interface SerpentFrame {
  // The seconds since it began to rise (null while it is still under the ground), how much of it is gold (0 to 1), and the seconds since the
  // tree was lit (0 before).
  readonly risen: number | null;
  readonly gold: number;
  readonly release: number;
  readonly eye: Vector3 | null;
  // Whom it looks at.
  readonly gaze: Vector3 | null;
  readonly time: number;
  readonly vision: boolean;
}

export interface Serpent {
  readonly group: Group;
  // Where its face is, for the camera.
  readonly face: Vector3;
  update(frame: SerpentFrame): void;
}

export const letGoLasts = 4;
// How much of its body there is, in metres: more than the whole of its way, so the tail is always under the ground.
const bodyLong = 54;
const places = 170;
const perLength = 8;

export function buildSerpent(fine = true): Serpent {
  const group = new Group();
  group.name = "serpent";
  const tone = { value: 1 };
  const light = snakeLight();
  const spine = createSpine(bodyLong, places);
  const body = buildSnakeBody(spine, tone, light, fine);
  const head = buildSnakeHead(tone, light, bodyLong, fine);
  const way = risingWay();
  group.add(body.group, head.group);
  // Each of them, as light, once they are let go.
  const count = Math.floor(bodyLong / snakeFacts.long) * perLength;
  const free = gather(count, false);
  group.add(free.group);
  const random = noise(2_027);
  const ones = Array.from({ length: count }, (_, k) => ({
    far: ((k + 0.5) / count) * bodyLong,
    off: random() * 0.5,
    round: (random() - 0.5) * 3.6,
    spin: (random() - 0.5) * 2.4,
  }));
  const matrix = new Matrix4();
  const at = new Vector3();
  const out = new Vector3();
  const turn = new Quaternion();
  const own = new Quaternion();
  const size = new Vector3();
  const up = new Vector3(0, 1, 0);
  const face = new Vector3(centre.x, centre.y + 6.2, centre.z + 3.6);
  const gazed = new Vector3();
  const facing = new Quaternion();
  const level = new Quaternion();
  const toward = new Matrix4();
  const letGo = (release: number, time: number): void => {
    free.group.visible = release > 0;
    if (!free.group.visible) return;
    ones.forEach(({ far, off, round, spin }, k) => {
      spine.place(far, at);
      spine.turn(far, turn);
      out.set(Math.sin(round), Math.cos(round), 0).applyQuaternion(turn);
      at.addScaledVector(out, snakeFacts.wide * 0.8);
      // The tail first: each sits up out of it, stands, turned to the family, and goes up as light.
      const start = (far / bodyLong) * 1.7 + off * 0.5;
      const woken = smooth(start - 0.2, start + 0.7, release);
      const going = smooth(start + 0.35, start + 2.4, release);
      at.addScaledVector(out, woken * 0.35 + going * 1.1);
      at.y += going * going * 8;
      at.x += Math.sin(time * 1.4 + k) * 0.25 * going;
      own.setFromAxisAngle(up, spin * 0.5 * (1 - going) + spin * 0.2);
      free.put(
        k,
        matrix.compose(
          at,
          turn.slerp(level.identity(), Math.min(1, 0.25 + woken)).multiply(own),
          size.setScalar(0.35 + 0.6 * woken),
        ),
        woken * (1 - smooth(start + 1.7, start + 2.5, release)),
        // Free, they dance as they go up.
        {
          at: time + k * 0.37,
          dance: "greet",
          next: {
            at: Math.max(0, release - start) + (k % 5) * 0.2,
            dance:
              (["praise", "whirl", "answer", "swing"] as const)[k % 4] ??
              "praise",
            left: 0,
            much: smooth(start + 0.3, start + 0.9, release),
          },
        },
      );
    });
    free.settle();
  };
  return {
    face,
    group,
    update({ eye, gaze, gold, release, risen, time, vision }) {
      group.visible = risen !== null && release < letGoLasts;
      if (risen === null || !group.visible) return;
      const to = headAt(risen, way.long);
      const tail = to - bodyLong;
      const settled = smooth(risingLasts - 3, risingLasts, risen);
      spine.lay(
        (far, spot, above) => {
          lie(way, tail + far, to, time * (0.4 + 0.6 * settled), spot, above);
        },
        // A little finer where the neck comes to the head.
        (far) => 0.94 + 0.06 * smooth(0, 6, bodyLong - far),
      );
      body.settle(eye);
      light.gold.value = gold * 1.05;
      light.gone.value =
        release > 0 ? smooth(0, 2.6, release) * 1.12 - 0.04 : -1;
      light.seen.value = vision ? 1 : 0;
      // The head rides the end of its neck. While it goes, it looks where it is going; once it has come up, down at whoever has come.
      spine.place(bodyLong, at);
      spine.turn(bodyLong, turn);
      head.group.position.copy(at);
      gazed.copy(gaze ?? at.clone().add(new Vector3(0, -2, 6)));
      toward.lookAt(gazed, at, up);
      level.setFromRotationMatrix(toward);
      facing.copy(turn).slerp(level, settled * 0.78);
      own.setFromAxisAngle(
        new Vector3(0, 0, 1),
        0.09 * Math.sin(time * 0.43) * settled,
      );
      head.group.quaternion.copy(facing).multiply(own);
      head.group.updateMatrixWorld();
      head.update(
        gaze === null ? null : head.group.worldToLocal(gazed.copy(gaze)),
        0.9 + 0.08 * Math.sin(time * 0.31) + (gold > 0.6 ? 0.1 : 0),
        time,
      );
      head.group.visible = light.gone.value < 1;
      face.set(0, 0.1, 1.3).applyQuaternion(head.group.quaternion).add(at);
      letGo(release, time);
    },
  };
}
