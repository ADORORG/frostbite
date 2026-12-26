import { byInput } from "@frostbite/game-sdk/touch";

import type { EffectName } from "../../audio.ts";
import { deckWords, promptCards } from "../../script/deck.ts";
import {
  examineWords,
  type Find,
  findWords,
  isPhoto,
  isRelic,
  photoFinds,
  promptOf,
  type RelicFind,
} from "../../script/finds.ts";
import type { CloseUp } from "../../view/close-up/close-up.ts";
import { element } from "../elements.ts";
import { writeWithCaps } from "../keycaps.ts";
import { createTurner } from "./turner.ts";

// Holding a thing up close: turned by a drag or the arrows, looked at nearer, and put away again (into the backpack, or back where it was).
// Beside it are its name, what it is, and what else can be done with it: a relic shows what it did, the family's deck deals a card, a card
// is answered together. The arrows at its sides go to the next thing on the same shelf.
export interface Examiner {
  // Draws it a frame later, or null once it has been put away.
  frame(time: number): CloseUp | null;
  open(find: Find, shelf: readonly Find[], fresh: boolean, time: number): void;
  readonly opened: () => boolean;
}

export interface Doing {
  // It has been put away; `fresh` things were only just found.
  readonly away: (find: Find, fresh: boolean) => void;
  readonly sfx: (effect: EffectName) => void;
  // The family answers a card of the deck together.
  readonly together: (prompt: number) => void;
  readonly watch: (relic: RelicFind) => void;
}

export const stashMs = 420;
const putting: ReadonlySet<string> = new Set([
  "Enter",
  "Escape",
  "KeyE",
  "NumpadEnter",
  "Space",
]);

// Another card from the deck, never the one just drawn.
export const drawn = (last: number | null, chance: number): Find => {
  const others = promptCards.map((_, k) => k).filter((k) => k !== last);
  return `prompt${others[Math.floor(chance * others.length)] ?? 0}`;
};

export function createExaminer(
  doing: Doing,
  chance: () => number = Math.random,
): Examiner {
  const box = element("examine", "div");
  const stash = element("examine-stash", "button");
  const more = element("examine-more", "button");
  const also = element("examine-also", "button");
  const previous = element("examine-previous", "button");
  const next = element("examine-next", "button");
  const words = {
    does: element("examine-does", "p"),
    kind: element("examine-kind", "p"),
    look: element("examine-look", "p"),
    name: element("examine-name", "h2"),
  };
  const hint = element("examine-hint", "p");
  previous.setAttribute("aria-label", examineWords.previous);
  next.setAttribute("aria-label", examineWords.next);
  const turner = createTurner(box);
  let find: Find | null = null;
  let shelf: readonly Find[] = [];
  let fresh = false;
  let openedAt = 0;
  let now = 0;
  let stashedAt: number | null = null;

  const hold = (thing: Find): void => {
    find = thing;
    openedAt = now;
    stashedAt = null;
    const prompt = promptOf(thing);
    // A photograph or a card is for reading: it does not turn its back by itself.
    turner.reset(
      isPhoto(thing) || prompt !== null
        ? "still"
        : thing === "deck"
          ? "sways"
          : "turns",
    );
    const said = findWords(thing);
    words.kind.textContent = said.kind;
    words.name.textContent = said.name;
    words.does.textContent = said.does;
    words.look.textContent = said.look;
    hint.textContent = byInput(...examineWords.hint);
    writeWithCaps(
      stash,
      prompt !== null
        ? byInput(deckWords.pass, deckWords.tapPass)
        : isPhoto(thing)
          ? examineWords.back
          : byInput(...examineWords.stash),
    );
    more.hidden = true;
    also.hidden = true;
    const offer = (button: HTMLButtonElement, name: string): void => {
      button.hidden = false;
      button.textContent = name;
    };
    if (isRelic(thing) && !fresh) offer(more, examineWords.watch);
    else if (thing === "deck") offer(more, deckWords.draw);
    else if (prompt !== null) {
      offer(more, deckWords.move);
      offer(also, deckWords.another);
    }
    const several = shelf.length > 1 && shelf.includes(thing);
    previous.hidden = !several;
    next.hidden = !several;
    if (box.hidden) {
      box.hidden = false;
      if (navigator.userActivation?.isActive ?? true)
        stash.focus({ preventScroll: true });
    }
    doing.sfx("examine");
  };
  const deal = (): void => {
    if (find === null) return;
    shelf = [];
    fresh = false;
    hold(drawn(promptOf(find), chance()));
  };
  const turnTo = (by: number): void => {
    const at = find === null ? -1 : shelf.indexOf(find);
    const other = shelf[(at + by + shelf.length) % shelf.length];
    if (at >= 0 && other !== undefined) hold(other);
  };
  const away = (): void => {
    if (find === null || stashedAt !== null) return;
    stashedAt = now;
    doing.sfx("stash");
  };
  const shut = (): void => {
    find = null;
    box.hidden = true;
  };
  stash.addEventListener("click", away);
  previous.addEventListener("click", () => turnTo(-1));
  next.addEventListener("click", () => turnTo(1));
  also.addEventListener("click", deal);
  more.addEventListener("click", () => {
    if (find === null) return;
    const prompt = promptOf(find);
    if (find === "deck") deal();
    else if (prompt !== null) {
      shut();
      doing.together(prompt);
    } else if (isRelic(find)) {
      const relic = find;
      shut();
      doing.watch(relic);
    }
  });
  // Heard before the game's own keys: while something is held up they turn it and put it away, and nothing reaches the run.
  window.addEventListener(
    "keydown",
    (event) => {
      if (find === null || event.code === "Tab") return;
      event.stopImmediatePropagation();
      const onOther =
        event.target instanceof HTMLElement &&
        event.target !== stash &&
        box.contains(event.target);
      if (onOther && (event.code === "Enter" || event.code === "Space")) return;
      event.preventDefault();
      if (turner.key(event.code, event.key) || event.repeat) return;
      if (putting.has(event.code)) away();
    },
    true,
  );
  return {
    frame(time) {
      const dt = Math.max(0, Math.min(0.1, (time - now) / 1_000));
      now = time;
      if (find === null) return null;
      turner.frame(dt);
      const stashed = stashedAt === null ? 0 : (time - stashedAt) / stashMs;
      if (stashed >= 1) {
        const [gone, was] = [find, fresh];
        shut();
        doing.away(gone, was);
        return null;
      }
      return {
        find,
        near: turner.near,
        over: turner.over,
        round: turner.round,
        since: (time - openedAt) / 1_000,
        stashed,
      };
    },
    open(thing, on, isFresh, time) {
      now = time;
      fresh = isFresh;
      shelf = isPhoto(thing) ? photoFinds : on;
      hold(thing);
    },
    opened: () => find !== null,
  };
}
