import { opponents, setupCard, type Setup } from "./app-cards.ts";
import type { AppOptions, Shared } from "./app-live.ts";
import { roster, type Wrestler } from "./roster/index.ts";
import { sizes } from "./rules/exhibition.ts";
import { matchKind } from "./rules/match/types.ts";
import { createPicker, type Picker } from "./ui/select.ts";
import { words } from "./ui/words.ts";

// Setting up an exhibition: who is in it, what kind of match and with what stipulation, on its card; and choosing one's own wrestler,
// which only an exhibition offers (or asking fate at the gate).

export interface Exhibition {
  readonly setup: Setup;
  // The wrestler last looked at.
  browsed(): number;
  // To the card, with the wrestler last looked at.
  open(): void;
  // The player's wrestler, with new opponents round them.
  take(fighter: number): void;
  // Draws the card or the select screen, whichever is up.
  frame(): void;
  key(name: string): void;
}

export function createExhibition(
  { bling, legends, random, sfx, show }: AppOptions,
  shared: Shared,
  onFate: () => void,
  onFight: () => void,
): Exhibition {
  const setup: Setup = { fighters: [0, 1], kind: matchKind.singles, stip: 0 };
  let picker: Picker | null = null;
  let browsed = 0;
  const unlocked = (w: Wrestler): boolean =>
    w.fighter.tier !== "legend" || legends();
  const others = (count: number, avoid: number): number[] =>
    opponents(count, avoid, unlocked, random);
  const take = (fighter: number): void => {
    setup.fighters = [
      fighter,
      ...others((sizes[setup.kind]?.[0] ?? 2) - 1, fighter),
    ];
  };
  const back = (): void => {
    picker = null;
    shared.screen = "setup";
  };
  const openPicker = (): void => {
    shared.screen = "pick";
    picker = createPicker({
      bling,
      onBack: back,
      onBrowse: (index) => {
        browsed = index;
      },
      onFate: () => {
        picker = null;
        onFate();
      },
      onPick: (index) => {
        sfx("pick");
        take(index);
        back();
      },
      start: setup.fighters[0],
      title: words.exhibition,
      unlocked,
    });
  };
  const stand = (fighter: number): void =>
    show?.set({ bling: bling(fighter), fighter, kind: "select" });
  return {
    browsed: () => browsed,
    frame() {
      if (picker !== null) {
        const shown = picker;
        shared.draw("pick", () => shown.root);
        return stand(browsed);
      }
      shared.draw(
        `setup-${String(setup.kind)}-${String(setup.stip)}-${setup.fighters.join(",")}`,
        () =>
          setupCard(setup, {
            back: () => {
              shared.screen = "title";
            },
            change: openPicker,
            fight: onFight,
            others,
          }),
      );
      stand(setup.fighters[0] ?? 0);
    },
    key: (name) => picker?.key(name),
    open() {
      setup.fighters = [browsed, ...others(1, browsed)];
      shared.screen = "setup";
    },
    setup,
    take,
  };
}

export const nameOf = (at: number): string => roster[at]?.name ?? "";
