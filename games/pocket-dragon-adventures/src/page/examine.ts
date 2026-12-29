import { inEncore } from "../encore.ts";
import { byInput } from "@frostbite/game-sdk/touch";

import type { EffectName } from "../audio.ts";
import { inMoment } from "../rules/moments.ts";
import type { PlayState } from "../rules/types.ts";
import { type CardFace, idOf, isFace } from "../card/faces.ts";
import { cardWords, lineOf } from "../script/cards.ts";
import { examineWords, type Find, findWords } from "../script/finds.ts";
import { keepsStill } from "../still.ts";
import type { CloseUp } from "../view/close-up/close-up.ts";
import { createDealing } from "./dealing.ts";
import { element } from "./elements.ts";
import { findsIn, newFinds } from "./finds.ts";
import { createTurner } from "./turning.ts";

// Holding a find up close. Whatever the dragon picks up (a relic, a key, an egg, the first shard, the first potion, the satchel, a gift) is
// held up before the player, the run stopped behind it, to be turned and looked at closer (`turning.ts`); Stash (or E, Enter, Escape) puts
// it in the backpack and the run goes on. The backpack's own list opens the same view again. Never while the shrine is falling or the kart
// is on the road: then things go straight into the backpack.
// Every card comes up in the same way as it is won, with Share and Save beside it, and waits for the road or the fall to be over if it must.
export interface Examiner {
  opened(): boolean;
  // Holds one up now (from the backpack).
  open(find: Held): void;
  // A card just won: held up as soon as there is a quiet moment for it, `after` milliseconds from now at the soonest.
  deal(card: CardFace, after?: number): void;
  // Each frame: what is newly found is held up as soon as the player is free to look, and a card when nothing is being played as well
  // (`resting`: after a run, or at the carousel). What to draw, or null.
  frame(
    state: PlayState,
    time: number,
    playing: boolean,
    resting?: boolean,
  ): CloseUp | null;
}

export type Held = CardFace | Find;
// The player's cards, which are held up here too: drawn when they are wanted, and shared and saved from here.
export interface CardShelf {
  // Whether each is held up as it is won; and the player's word on it.
  auto(): boolean;
  setAuto(on: boolean): void;
  faces(): readonly CardFace[];
  // As it has just been won (`fresh`), or as it is kept; false where it cannot be drawn.
  draw(face: CardFace, fresh: boolean): Promise<boolean>;
  title(face: CardFace): string;
  give(face: CardFace, how: "save" | "share"): void;
}
const noCards: CardShelf = {
  auto: () => true,
  draw: () => Promise.resolve(true),
  faces: () => [],
  give: () => {},
  setAuto: () => {},
  title: idOf,
};

export const stashMs = 420;
// A card comes up while the player is busy with something else, so a key or a thumb already on its way does not put it down again; and
// Space, which hops, not for a good while.
export const armedMs = 900;
export const hopMs = 2_000;
const whirlMs = 900;
const calm = (state: PlayState): boolean =>
  !state.ended &&
  !inMoment(state) &&
  (inEncore(state) ||
    state.phase === "explore" ||
    state.phase === "out" ||
    (state.phase === "lair" && state.lair?.stage !== 3));

export function createExaminer(
  sfx: (effect: EffectName) => void,
  cards: CardShelf = noCards,
  still = keepsStill(),
): Examiner {
  const box = element("examine", "div");
  const kind = element("examine-kind", "p");
  const name = element("examine-name", "h2");
  const does = element("examine-does", "p");
  const look = element("examine-look", "p");
  const hint = element("examine-hint", "p");
  const stash = element("examine-stash", "button");
  const done = element("examine-done", "button");
  const previous = element("examine-previous", "button");
  const next = element("examine-next", "button");
  const share = element("examine-share", "button");
  const save = element("examine-save", "button");
  const auto = element("examine-auto", "input");
  const autoWord = element("examine-auto-word", "span");
  share.textContent = cardWords.shareCard;
  save.textContent = cardWords.save;
  done.textContent = cardWords.onward[1];
  previous.setAttribute("aria-label", examineWords.previous);
  next.setAttribute("aria-label", examineWords.next);
  const turner = createTurner(box);
  const queue: Find[] = [];
  const dealing = createDealing((card) => cards.draw(card, true));
  let autoFinds = true;
  let finds: readonly Find[] = [];
  let shelf: readonly Held[] = [];
  let find: Held | null = null;
  // Whether it is a card that has just been won.
  let fresh = false;
  let last: PlayState | null = null;
  let now = 0;
  let openedAt = 0;
  let stashedAt = Number.NaN;

  const wordsOf = (thing: Held): ReturnType<typeof findWords> =>
    isFace(thing)
      ? {
          does: lineOf(idOf(thing)),
          kind: fresh ? cardWords.fresh : cardWords.kind,
          look: cardWords.look,
          name: cards.title(thing),
        }
      : findWords(thing);
  // What the ways on say: there may be another card behind this one.
  const label = (): void => {
    const behind = fresh ? dealing.waiting() : 0;
    const [keys, touch] = fresh
      ? cardWords.onward
      : find !== null && isFace(find)
        ? cardWords.back
        : examineWords.stash;
    done.hidden = behind === 0;
    stash.textContent =
      behind > 0
        ? `${cardWords.following} (${String(behind)})`
        : byInput(keys, touch);
  };
  const hold = (thing: Held, won = false): void => {
    const card = isFace(thing);
    find = thing;
    fresh = won && card;
    openedAt = now;
    stashedAt = Number.NaN;
    // (A card does not turn its back: it is tipped to the light, one way and the other.)
    turner.reset(card ? 0 : 0.5);
    const words = wordsOf(thing);
    share.hidden = save.hidden = !card;
    shelf = card ? cards.faces() : finds;
    kind.textContent = words.kind;
    name.textContent = words.name;
    does.textContent = words.does;
    look.textContent = words.look;
    hint.textContent = byInput(...examineWords.hint);
    auto.checked = card ? cards.auto() : autoFinds;
    autoWord.textContent = card ? cardWords.auto : examineWords.auto;
    const more = !fresh && shelf.length > 1 && shelf.includes(thing);
    previous.hidden = !more;
    next.hidden = !more;
    box.dataset.fresh = String(fresh);
    label();
    if (fresh) dealing.prepare();
    if (box.hidden) {
      box.hidden = false;
      // (The platform's frame lets the page take the focus only just after a press.)
      if (navigator.userActivation?.isActive ?? true)
        stash.focus({ preventScroll: true });
    }
    sfx("examine");
  };
  const down = (): void => {
    find = null;
    fresh = false;
    turner.drop();
    box.hidden = true;
  };
  const turnTo = (by: number): void => {
    if (find === null || shelf.length < 2) return;
    const other =
      shelf[(shelf.indexOf(find) + by + shelf.length) % shelf.length];
    if (other === undefined) return;
    if (isFace(other)) void cards.draw(other, false).then(() => hold(other));
    else hold(other);
  };
  const armed = (after = armedMs): boolean => !fresh || now - openedAt >= after;
  const away = (): void => {
    if (find === null || !Number.isNaN(stashedAt) || !armed()) return;
    stashedAt = now;
    sfx("stash");
  };
  // Back to the game, whatever other cards were waiting: they are in the backpack.
  const onward = (): void => {
    if (!armed()) return;
    dealing.clear();
    away();
  };
  const give = (how: "save" | "share"): void => {
    if (find !== null && isFace(find) && armed()) cards.give(find, how);
  };
  stash.addEventListener("click", away);
  done.addEventListener("click", onward);
  share.addEventListener("click", () => give("share"));
  save.addEventListener("click", () => give("save"));
  previous.addEventListener("click", () => turnTo(-1));
  next.addEventListener("click", () => turnTo(1));
  auto.addEventListener("change", () => {
    if (find === null || !isFace(find)) {
      autoFinds = auto.checked;
      return;
    }
    cards.setAuto(auto.checked);
    if (!auto.checked) dealing.clear();
    label();
  });
  // Heard before the game's own keys: while something is held up, they turn it and put it away, and nothing reaches the run.
  window.addEventListener(
    "keydown",
    (event) => {
      if (find === null || event.code === "Tab") return;
      event.stopImmediatePropagation();
      const onButton =
        event.target instanceof HTMLElement &&
        event.target !== stash &&
        box.contains(event.target);
      if (onButton && (event.code === "Enter" || event.code === "Space"))
        return;
      event.preventDefault();
      if (turner.key(event) || event.repeat) return;
      if (event.code === "Escape") onward();
      else if (event.code === "Space" && armed(hopMs)) away();
      else if (["Enter", "KeyE", "NumpadEnter"].includes(event.code)) away();
    },
    true,
  );
  // As it comes up a card whirls round once, its back and then its face; and then it sways, until it is touched.
  const swayOf = (since: number): number => {
    if (find === null || !isFace(find) || turner.touched()) return 0;
    const left = fresh && !still ? Math.max(0, 1 - since / whirlMs) : 0;
    return 0.42 * Math.sin(since / 1_050) - Math.PI * 2 * left ** 3;
  };

  return {
    frame(state, time, playing, resting = false) {
      const dt = Math.max(0, Math.min(0.1, (time - now) / 1_000));
      now = time;
      if (last !== null && state !== last && playing && autoFinds)
        for (const thing of newFinds(last, state))
          if (state.phase !== "escape") queue.push(thing);
      if (last === null || state.tick < last.tick || state.phase === "escape")
        queue.length = 0;
      last = state;
      finds = findsIn(state);
      if (find === null || !isFace(find)) shelf = finds;
      if (find !== null) {
        const stashed = time - stashedAt >= stashMs;
        if (stashed || !(playing || resting)) down();
      }
      if (find === null) {
        if (!(playing ? calm(state) : resting)) return null;
        const thing =
          (playing ? queue.shift() : undefined) ??
          dealing.next(now, playing && state.airborne > 0);
        if (thing === null) return null;
        hold(thing, true);
      }
      if (find === null) return null;
      turner.update(dt);
      const { near, over, round } = turner.at();
      const since = time - openedAt;
      return {
        find,
        near,
        over,
        round: round + swayOf(since),
        since: since / 1_000,
        stashed: Number.isNaN(stashedAt) ? 0 : (time - stashedAt) / stashMs,
      };
    },
    deal(card, after = 0) {
      if (!cards.auto()) return;
      dealing.deal(card, now + after);
      label();
    },
    open(thing) {
      if (find === null) hold(thing);
    },
    opened: () => find !== null,
  };
}
