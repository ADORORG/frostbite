import type { Faces } from "./cards.ts";
import { element } from "./elements.ts";

// A card dealt as it is won: it flies up at the side of the screen, turns over, is held a moment and slips away to the Cards button
// (`cards.css` moves it). It takes no touch and stops nothing. A card won while another is still up takes its place.
export const dealtMs = 4_600;

export function createDealer(): (faces: Faces) => void {
  const place = element("card-deal", "div");
  const card = element("card-dealt", "div");
  let going: ReturnType<typeof setTimeout> | undefined;
  return (faces) => {
    clearTimeout(going);
    // Taken off the page and put back, so it starts again from the beginning.
    place.hidden = true;
    card.replaceChildren(faces.back, faces.front);
    void place.offsetWidth;
    place.hidden = false;
    going = setTimeout(() => {
      place.hidden = true;
      card.replaceChildren();
    }, dealtMs);
  };
}
