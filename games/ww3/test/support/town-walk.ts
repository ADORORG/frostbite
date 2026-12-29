import { expect } from "vitest";

import { homeOf } from "../../src/app-spots.ts";
import { studio } from "../../src/rules/road/dance.ts";
import { phase } from "../../src/rules/road/types.ts";
import { gateWords } from "../../src/ui/feed-words.ts";
import { mapScale, mapSize } from "../../src/ui/minimap.ts";
import { practiceWords } from "../../src/ui/practice-words.ts";
import { words } from "../../src/ui/words.ts";
import { doorAt, frontOf } from "../../src/world/town-map.ts";
import { aroundDoor } from "../../src/world/walker.ts";
import { driveApp, flush, type Driven } from "./app-driver.ts";

// Walking the town in the app's tests: onto a fresh Road, across town by tapping the small map to a door, and what is on screen.

export const up = 2;
export const left = 4;
export const down = 6;
export const still = 8;
export const shown = (driven: Driven, selector: string): string => {
  const found = driven.ui.querySelector<HTMLElement>(selector);
  return found === null || found.hidden ? "" : (found.textContent ?? "");
};
export const at =
  (driven: Driven, label: string): (() => boolean) =>
  () =>
    driven.prompt().startsWith(label);

// A player on the Road, with where they stand in town (kept by the test as they go).
export interface Player {
  readonly driven: Driven;
  here: readonly [number, number];
}

export async function onTheRoad(seed: number): Promise<Player> {
  const driven = driveApp(null, seed);
  driven.title();
  driven.click(words.road);
  driven.run(1);
  driven.click(gateWords.open);
  await flush();
  driven.run(1);
  // Skip fate's reveal.
  driven.app.key("enter");
  driven.run(2);
  const road = driven.road;
  expect(road?.phase).toBe(phase.story);
  const home = road === null ? 0 : homeOf(road);
  return { driven, here: aroundDoor(frontOf("home", home), -1.2) };
}

// Where the walker stands and which way the camera looks, as the small map keeps them.
export function whereAndLook(
  driven: Driven,
): readonly [number, number, number] {
  const map = driven.ui.querySelector<HTMLElement>(".explore .minimap");
  const [x = 0, z = 0] = (map?.dataset["at"] ?? "0,0").split(",").map(Number);
  return [x, z, Number(map?.dataset["look"] ?? "0")];
}

// Taps the small map where front `front` is, then waits to arrive at its door (its prompt starting `label`).
export function tapTo(player: Player, front: number, label: string): void {
  const { driven } = player;
  const [x, z] = doorAt(front);
  const [hx, hz] = player.here;
  driven.ui.querySelector(".explore .minimap")?.dispatchEvent(
    new MouseEvent("click", {
      bubbles: true,
      clientX: mapSize / 2 + (x - hx) * mapScale,
      clientY: mapSize / 2 + (z - hz) * mapScale,
    }),
  );
  expect(driven.hold(still, at(driven, label), 600)).toBe(true);
  driven.run(3);
  // The ride there put the player on the hoverboard, and it stays on: step off, to walk at a walking pace.
  driven.app.press(1);
  player.here = [x, z];
}

// Plays whatever is on now through to its end, pressing nothing, until the player is walking the town again.
export function playThrough(driven: Driven, frames = 2_000): void {
  for (let frame = 0; frame < frames && driven.mode !== "walk"; frame += 1)
    driven.run(1);
  driven.run(1);
}

// At the Dance Studio's door: the first week's practice (the runway, a class and a battle), each through to its end.
export function practiseFirst(player: Player): void {
  const { driven } = player;
  tapTo(player, frontOf("gym", studio), practiceWords.studioPrompt);
  for (const label of [
    practiceWords.runway,
    practiceWords.danceClass,
    practiceWords.battle,
  ]) {
    driven.use();
    expect(driven.click(new RegExp(`^${label}`))).toBe(true);
    driven.run(1);
    expect(driven.mode).toBe("fight");
    playThrough(driven);
  }
}
