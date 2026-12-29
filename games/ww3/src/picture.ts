import { createFlatShow } from "./view/flat/show.ts";
import {
  createLadder,
  drawnInSoftware,
  qualityAt,
  startingQuality,
} from "./view/quality.ts";
import { sparkleTime } from "./view/clay.ts";
import type { Picture } from "./view/scene3.ts";
import { createShow } from "./view/show.ts";
import { createStage } from "./view/stage.ts";

// The picture on the page's screen, made whichever way this machine can play at: the show in three dimensions, its quality stepping with how
// long frames take; or, where the browser has no WebGL or draws it without a graphics card, the flat one. (Without a card the first is a
// frame or two a second, and the page hears no key while each is made.)

export interface Drawn {
  // True for the flat picture.
  readonly flat: boolean;
  // What the app tells what to show (null where nothing at all can be drawn).
  readonly show: Picture | null;
  // Finishes the frame the app has just moved on.
  finish(dt: number, time: number): void;
  resize(width: number, height: number): void;
  face(fighter: number, into: HTMLCanvasElement): void;
}

// The longer side of the flat picture, at most.
const mostDots = 1_100;

// `crack` is the sheet of broken glass over the picture, for a wrestler who grabs the camera.
export function createPicture(
  canvas: HTMLCanvasElement,
  crack: HTMLElement,
  touch: boolean,
): Drawn {
  const ladder = createLadder(startingQuality(touch));
  const quality = qualityAt(ladder.step());
  const stage = drawnInSoftware(canvas.ownerDocument)
    ? null
    : createStage(canvas, quality);
  if (stage === null) {
    const show = createFlatShow(canvas);
    return {
      face: (fighter, into) => show?.face(fighter, into),
      finish: () => undefined,
      flat: true,
      resize(width, height) {
        // Every one of the display's dots, up to so many across: the processor draws them all.
        const share = Math.min(
          globalThis.devicePixelRatio || 1,
          mostDots / Math.max(width, height),
        );
        canvas.width = Math.round(width * share);
        canvas.height = Math.round(height * share);
      },
      show,
    };
  }
  const show = createShow(stage.scene, stage.camera, quality);
  return {
    face: (fighter, into) => show.face(stage.renderer, fighter, into),
    finish(dt, time) {
      const step = ladder.step();
      if (ladder.frame(dt * 1_000) !== step)
        stage.apply(qualityAt(ladder.step()));
      sparkleTime.value = time;
      const [flash, colour] = show.flash();
      show.warm(stage.renderer);
      show.prerender(stage.renderer);
      stage.render(time, flash, colour);
      // The fourth wall, cracked by a wrestler who grabbed the camera.
      const cracked = show.crack();
      crack.hidden = cracked <= 0;
      crack.style.opacity = cracked.toFixed(2);
    },
    flat: false,
    resize: stage.resize,
    show,
  };
}
