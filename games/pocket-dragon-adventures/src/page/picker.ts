import { inHand, whenInHand } from "../in-hand.ts";

// A controller points at nothing, so a highlight goes from button to button for it, over whatever lies open (the leaderboard, the album, a
// find or a card held up), or over the page itself when nothing does; and the hopping button presses the one it is on. In a run the
// backpack's things are picked the same way while it is open, and otherwise nothing is.
export interface Picker {
  // Whether the backpack is open in the middle of a run, so that there is something to pick there.
  packed(): boolean;
  // On to the next button (1), or back to the last (-1).
  step(by: number): void;
  // Presses the one picked; false when none is.
  press(): boolean;
  drop(): void;
  // The stick has gone to something else: on the page (choosing a dragon) what was picked is left, and over a card held up, which it turns, it is kept.
  leave(): void;
}

const byId = (id: string): HTMLElement | null => document.getElementById(id);
const openOver = (): HTMLElement | undefined =>
  ["board", "album", "examine"]
    .map(byId)
    .find((box): box is HTMLElement => box !== null && !box.hidden);
const packOpen = (): boolean => byId("pack")?.dataset.open === "true";

// Only what a player can see: nothing hidden from the eye or from a screen reader (`guard.ts`).
const seen = (one: HTMLElement): boolean =>
  one.closest('[hidden], [aria-hidden="true"]') === null &&
  (!("checkVisibility" in one) ||
    one.checkVisibility({ visibilityProperty: true }));

export function createPicker(playing: () => boolean): Picker {
  let picked: HTMLElement | null = null;
  const packed = (): boolean =>
    playing() && packOpen() && openOver() === undefined;
  const buttons = (): readonly HTMLElement[] => {
    const within = playing()
      ? packed()
        ? byId("pack-panel")
        : null
      : (openOver() ?? byId("main"));
    return within === null
      ? []
      : [
          ...within.querySelectorAll<HTMLElement>(
            "button:not(:disabled), input[type=checkbox]",
          ),
        ].filter(seen);
  };
  const drop = (): void => {
    picked?.removeAttribute("data-picked");
    picked = null;
  };
  whenInHand(() => {
    if (inHand() === null) drop();
  });
  return {
    drop,
    leave() {
      if (openOver() === undefined) drop();
    },
    packed,
    press() {
      const one = picked;
      if (one === null || !buttons().includes(one)) return false;
      one.click();
      return true;
    },
    step(by) {
      const all = buttons();
      const at = picked === null ? -1 : all.indexOf(picked);
      const next = all[at < 0 ? (by > 0 ? 0 : all.length - 1) : at + by];
      drop();
      picked = next ?? all[by > 0 ? 0 : all.length - 1] ?? null;
      if (picked === null) return;
      picked.dataset.picked = "true";
      if ("scrollIntoView" in picked)
        picked.scrollIntoView({ block: "nearest" });
      picked.dispatchEvent(new CustomEvent("picked", { bubbles: true }));
    },
  };
}
