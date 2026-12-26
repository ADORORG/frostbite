import { type Camera, Vector3 } from "three";

// Where the dragon is on the screen (0 to 1 across from the left and down from the top), as the view last drew it, so the page can fly
// what the dragon picks up from it to the backpack. Like heard.ts, it is a side channel from the view to the page; nothing here reaches
// the run.
const spot = { x: 0.5, y: 0.62 };
const at = new Vector3();

export function spotHero(camera: Camera, hero: Vector3): void {
  camera.updateMatrixWorld();
  at.set(hero.x, hero.y + 0.5, hero.z).project(camera);
  if (!Number.isFinite(at.x) || at.z > 1) return;
  spot.x = Math.min(1, Math.max(0, (at.x + 1) / 2));
  spot.y = Math.min(1, Math.max(0, (1 - at.y) / 2));
}

export const heroSpot = (): { readonly x: number; readonly y: number } => ({
  ...spot,
});
