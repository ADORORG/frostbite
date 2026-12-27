import { inHand, whenInHand } from "../in-hand.ts";
import type { Chooser } from "./chooser.ts";
import { attachController } from "./controller.ts";
import { attachKeyboard, type Hands } from "./controls.ts";
import { tappedHands } from "./hands.ts";
import { attachLiquid } from "./liquid.ts";
import { createPicker } from "./picker.ts";
import { attachTouch } from "./thumb.ts";

// Every way there is to play, joined to the page at once: a keyboard, a finger, and a controller or a joystick (and the way its buttons
// answer to being pressed). The page is told which is in
// hand (`data-hand`), so the thumb's ring and buttons leave the picture while a controller is. Returns what to call each frame.
export function attachHands(
  main: HTMLElement,
  hands: Hands,
  about: {
    readonly after: () => boolean;
    readonly chooser: Pick<Chooser, "turn">;
    readonly offeredFor: () => number;
    readonly playing: () => boolean;
  },
): (time: number) => void {
  attachLiquid(document);
  attachKeyboard(hands);
  attachTouch(main, tappedHands(hands, about.chooser, about.offeredFor));
  whenInHand(() => {
    main.dataset.hand = inHand() === null ? "" : "controller";
  });
  return attachController(main, {
    ...about,
    hands,
    picker: createPicker(about.playing),
  });
}
