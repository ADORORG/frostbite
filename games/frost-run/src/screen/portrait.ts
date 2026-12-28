import { PerspectiveCamera, Vector3 } from "three";

import type { Stage } from "./stage.ts";
import type { Turntable } from "./turntable.ts";

// A hero's portrait, painted by the game's own stage: the hero on its lit stone, close, with the sky of the floe behind. It is drawn once into
// the screen's own canvas, between two frames, and copied out before anybody sees it.
export const portraitSize = { high: 760, wide: 860 } as const;
// Where the hero's face is on it, as shares: the speaking box cuts it out.
export const faceOn = { size: 0.5, x: 0.5, y: 0.34 } as const;

export function paintPortrait(
  stage: Stage,
  turntable: Turntable,
  lead: number,
): HTMLCanvasElement | null {
  const picture = document.createElement("canvas");
  picture.width = portraitSize.wide;
  picture.height = portraitSize.high;
  const pen = picture.getContext("2d");
  if (pen === null) return null;
  const { renderer, scene } = stage;
  const front = turntable.sit(lead);
  const tall = front.tall;
  const camera = new PerspectiveCamera(
    30,
    portraitSize.wide / portraitSize.high,
    0.1,
    220,
  );
  camera.position.set(
    front.at.x + tall * 0.55,
    front.at.y + tall * 0.62,
    front.at.z + tall * 2.35,
  );
  camera.lookAt(new Vector3(front.at.x, front.at.y + tall * 0.56, front.at.z));
  stage.aim(front.at);
  renderer.setPixelRatio(1);
  renderer.setSize(portraitSize.wide, portraitSize.high, false);
  renderer.render(scene, camera);
  pen.drawImage(renderer.domElement, 0, 0);
  stage.resize();
  turntable.rise();
  return picture;
}
