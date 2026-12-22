import { PerspectiveCamera, Vector3 } from "three";

import { runeStones } from "../rules/level.ts";
import { readMoment } from "../rules/moments.ts";
import type { PlayState } from "../rules/types.ts";
import { ease } from "./beast/stance.ts";
import type { Page } from "./fx/page.ts";
import { eyeOn, type Reading, readingNow, wordsRead } from "./reading.ts";

// Reading, seen through the dragon's own eyes: the camera goes to where its eyes are and bows its head to the page before its paws, while
// everything else goes dark; it follows the words along each line as they light, leaning in a little, then draws back to take in the whole
// of it.
const eyeHeight = 0.76;
const up = new Vector3(0, 1, 0);
const eye = new Vector3();
const at = new Vector3();
const along = new Vector3();
const right = new Vector3();
const rise = new Vector3();
const look = new Vector3();

// How wide the page is, and how far off it hangs: nearer on a phone held upright, so it fills the width.
const width = 1.5;
const farOf = (upright: boolean, flute = false): number =>
  flute ? (upright ? 1.2 : 1.3) : upright ? 0.88 : 1.12;
// How far down it looks (radians).
const bowed = 0.62;

// Where the dragon's eyes and the page are, for a dragon at `hero` facing `yaw`.
function placed(
  state: PlayState,
  reading: Reading,
  hero: Vector3,
  yaw: number,
  upright: boolean,
): void {
  eye.set(hero.x, hero.y + eyeHeight, hero.z);
  const stone = runeStones[state.moment - readMoment];
  if (reading.on === "stone" && stone !== undefined)
    along.set(stone.x / 1000 - hero.x, 0, stone.z / 1000 - hero.z);
  else along.set(Math.sin(yaw), 0, -Math.cos(yaw));
  if (along.lengthSq() < 1e-6) along.set(0, 0, -1);
  along.normalize();
  const far = farOf(upright, reading.on === "flute");
  at.copy(eye).addScaledVector(along, far * Math.cos(bowed));
  at.y -= far * Math.sin(bowed);
}

export function readThroughEyes(
  camera: PerspectiveCamera,
  page: Page,
  state: PlayState,
  alpha: number,
  hero: Vector3,
  yaw: number,
  time: number,
): boolean {
  const upright = camera.aspect < 1;
  page.update(state, alpha, upright, (reading) => {
    placed(state, reading, hero, yaw, upright);
    return { at, eye, width };
  });
  const now = readingNow(state, alpha);
  const layout = page.layout();
  if (now === null || layout === null) return false;
  const { reading, s } = now;
  // Its gaze settles on the first word, runs along the lines, and at the end lets go of them.
  const read = wordsRead(reading, s);
  const done = reading.lead + reading.pace * reading.words.length;
  const held = ease((s - 0.3) / 0.6) * (1 - ease((s - done) / 0.7));
  const spot = eyeOn(layout, read);
  along.subVectors(at, eye).normalize();
  // From looking ahead, its head goes down to the page as its eyes open.
  const down = ease((s + 0.05) / 0.6);
  right.crossVectors(along, up).normalize();
  rise.crossVectors(right, along);
  // It goes along the page and not round it, so the lines stay straight: across only where the page is wider than the picture.
  // The flute itself hangs over the words, so for its writing the head hardly moves and looks a little higher.
  const flute = reading.on === "flute";
  const follow = flute ? 0.2 : 1;
  const acrossPage = spot.x * width * (upright ? 0.06 : 0.3) * held * follow;
  const downPage =
    spot.y * width * (upright ? 0.62 : 0.5) * held * follow +
    (flute ? 0.12 : 0);
  look
    .copy(at)
    .addScaledVector(right, acrossPage)
    .addScaledVector(rise, downPage);
  eye.addScaledVector(right, acrossPage).addScaledVector(rise, downPage);
  look.y += (1 - down) * 0.6;
  // It leans in to read, breathing.
  eye.addScaledVector(along, (upright ? 0.02 : 0.1) * held);
  eye.y += 0.006 * Math.sin(time * 1.9);
  camera.position.copy(eye);
  camera.up.copy(up);
  camera.lookAt(look);
  camera.rotateZ(-0.018 * spot.x * held + 0.005 * Math.sin(time * 1.1));
  return true;
}
