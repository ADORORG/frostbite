import { roster, type Wrestler } from "./roster/index.ts";
import { sizes } from "./rules/exhibition.ts";
import { matchKind, type MatchKind } from "./rules/match/types.ts";
import type { Session } from "./session.ts";
import { button, card, el } from "./ui/dom.ts";
import { blingOn } from "./ui/road.ts";
import { methods, words } from "./ui/words.ts";

// The cards between the live parts: the title, the exhibition's setup and the card after a run.

export const kindsInOrder: readonly MatchKind[] = [
  matchKind.singles,
  matchKind.triple,
  matchKind.tag,
  matchKind.scramble,
  matchKind.handicap,
];

export interface TitleActions {
  readonly road: () => void;
  readonly exhibition: () => void;
}

export function titleCard(actions: TitleActions): HTMLElement {
  const made = card(
    words.title,
    [words.subtitle, words.tagline],
    [
      button(words.road, actions.road, "primary"),
      button(words.exhibition, actions.exhibition),
    ],
    "title",
  );
  made.append(el("p", "small", words.controls));
  return made;
}

export interface Setup {
  kind: MatchKind;
  stip: number;
  fighters: number[];
}

export interface SetupActions {
  readonly others: (count: number, avoid: number) => number[];
  readonly change: () => void;
  readonly fight: () => void;
  readonly back: () => void;
}

export function setupCard(setup: Setup, actions: SetupActions): HTMLElement {
  const count = Math.max(sizes[setup.kind]?.[0] ?? 2, setup.fighters.length);
  const names = setup.fighters
    .slice(0, count)
    .map(
      (index, at) =>
        `${at === 0 ? "You" : "CPU"}: ${roster[index]?.name ?? ""}`,
    );
  return card(
    words.exhibition,
    [
      `${words.kinds[setup.kind] ?? ""} · ${words.stips[setup.stip] ?? ""}`,
      ...names,
    ],
    [
      button(words.kinds[setup.kind] ?? "", () => {
        setup.kind =
          kindsInOrder[
            (kindsInOrder.indexOf(setup.kind) + 1) % kindsInOrder.length
          ] ?? matchKind.singles;
        const [least] = sizes[setup.kind] ?? [2, 2];
        setup.fighters = [
          setup.fighters[0] ?? 0,
          ...actions.others(least - 1, setup.fighters[0] ?? 0),
        ];
      }),
      button(words.stips[setup.stip] ?? "", () => {
        setup.stip = (setup.stip + 1) % 5;
      }),
      button("Change your wrestler", actions.change),
      button("New opponents", () => {
        setup.fighters = [
          setup.fighters[0] ?? 0,
          ...actions.others(setup.fighters.length - 1, setup.fighters[0] ?? 0),
        ];
      }),
      button(words.fight, actions.fight, "primary"),
      button(words.back, actions.back),
    ],
  );
}

export function overCard(
  done: Session | null,
  again: () => void,
  home: () => void,
): HTMLElement {
  const road = done?.road();
  const match = done?.match();
  const lines =
    road !== null && road !== undefined
      ? [
          `${words.legacy} ${String(road.score)}`,
          words.bling[blingOn(road)] ?? "",
        ]
      : [
          match?.winner === 0 ? words.won : words.lost,
          methods[match?.method ?? 0] ?? "",
        ];
  lines.push(...(done?.earned() ?? []).map((id) => `★ ${id}`));
  return card("Thank you, Genesis Mania!", lines, [
    button(words.again, again, "primary"),
    button(words.home, home),
  ]);
}

// Opponents for an exhibition: `count` wrestlers picked at random from the unlocked roster, never `avoid`.
export function opponents(
  count: number,
  avoid: number,
  unlocked: (wrestler: Wrestler) => boolean,
  random: () => number,
): number[] {
  const pool = roster.filter(
    (w) => w.fighter.tier !== "npc" && w.fighter.index !== avoid && unlocked(w),
  );
  const out: number[] = [];
  while (out.length < count && pool.length > 0) {
    const [taken] = pool.splice(Math.floor(random() * pool.length), 1);
    if (taken !== undefined) out.push(taken.fighter.index);
  }
  return out;
}

// A number key picks that answer on the card on screen (as in Degen Dungeon); true if it was a number.
export function answerByNumber(ui: HTMLElement, name: string): boolean {
  if (!/^[1-9]$/.test(name)) return false;
  ui.querySelectorAll<HTMLButtonElement>(".card .choices button")[
    Number(name) - 1
  ]?.click();
  return true;
}
