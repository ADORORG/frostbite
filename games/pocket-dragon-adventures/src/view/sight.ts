import type { Vector3 } from "three";

import { blades, exitRubble } from "../rules/level.ts";
import type { PlayState } from "../rules/types.ts";
import type { Depths } from "./world/depths.ts";

// Keeps the way clear between the camera and the dragon: a blade or a statue it has already run past is not drawn across the lens behind it,
// and while it reads, no glyph glows but the words.
export function clearSight(
  depths: Depths,
  state: PlayState,
  eye: Vector3,
  hero: Vector3,
  reading: boolean,
): void {
  // Shut away behind the wall until the escape, the Fire Run and the land outside need not be drawn.
  const open = state.phase !== "explore";
  depths.fireRun.group.visible = open;
  depths.collapse.group.visible = open;
  depths.outside.group.visible = open;
  for (const glyphs of depths.props.glyphs) glyphs.visible = !reading;
  // The heap that shuts the way out comes down once the camera is through it too.
  if (eye.x > exitRubble.x0 / 1000 - 0.2)
    depths.fireRun.exitRubble.visible = false;
  for (const head of depths.fireRun.heads) {
    const { x } = head.position;
    head.visible = !(x > hero.x + 0.6 && Math.abs(x - eye.x) < 1.7);
  }
  depths.fireRun.blades.forEach((swing, index) => {
    const x = (blades[index] ?? 0) / 1000;
    if (swing.parent !== null)
      swing.parent.visible = !(x > hero.x + 0.4 && x < eye.x + 0.5);
  });
}
