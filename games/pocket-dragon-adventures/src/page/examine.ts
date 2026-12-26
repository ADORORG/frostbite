import { inEncore } from "../encore.ts";
import { byInput } from "@frostbite/game-sdk/touch";

import type { EffectName } from "../audio.ts";
import { inMoment } from "../rules/moments.ts";
import type { PlayState } from "../rules/types.ts";
import { type CardFace, idOf, isFace } from "../card/faces.ts";
import { cardWords, lineOf } from "../script/cards.ts";
import { examineWords, type Find, findWords } from "../script/finds.ts";
import type { CloseUp } from "../view/close-up/close-up.ts";
import { element } from "./elements.ts";
import { findsIn, newFinds } from "./finds.ts";

// Holding a find up close. Whatever the dragon picks up (a relic, a key, an egg, the first shard, the first potion, the satchel, a gift) is
// held up before the player, the run stopped behind it: a drag or the arrows turn it, a scroll, a pinch or + and - bring it nearer, and
// Stash (or E, Enter, Escape) puts it in the backpack and the run goes on. The backpack's own list opens the same view again. Never while
// the shrine is falling or the kart is on the road: then things go straight into the backpack.
export interface Examiner {
  opened(): boolean;
  // Holds one up now (from the backpack).
  open(find: Held): void;
  // A card just won: held up as soon as there is a quiet moment for it.
  deal(card: CardFace): void;
  // Each frame: what is newly found is held up as soon as the player is free to look. What to draw, or null.
  frame(state: PlayState, time: number, playing: boolean): CloseUp | null;
}

export type Held = CardFace | Find;
// The player's cards, which are held up here too: drawn when they are wanted, and shared from here.
export interface CardShelf {
  faces(): readonly CardFace[];
  draw(face: CardFace): Promise<void>;
  title(face: CardFace): string;
  share(face: CardFace): void;
}
const noCards: CardShelf = {
  draw: () => Promise.resolve(),
  faces: () => [],
  share: () => {},
  title: idOf,
};

export const stashMs = 420;
const nearest = 2.4;
const farthest = 0.75;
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
): Examiner {
  const box = element("examine", "div");
  const kind = element("examine-kind", "p");
  const name = element("examine-name", "h2");
  const does = element("examine-does", "p");
  const look = element("examine-look", "p");
  const hint = element("examine-hint", "p");
  const stash = element("examine-stash", "button");
  const previous = element("examine-previous", "button");
  const next = element("examine-next", "button");
  const share = element("examine-share", "button");
  share.textContent = cardWords.shareCard;
  const auto = element("examine-auto", "input");
  element("examine-auto-word", "span").textContent = examineWords.auto;
  previous.setAttribute("aria-label", examineWords.previous);
  next.setAttribute("aria-label", examineWords.next);
  const queue: Find[] = [];
  const dealt: CardFace[] = [];
  let finds: readonly Find[] = [];
  let shelf: readonly Held[] = [];
  let find: Held | null = null;
  let last: PlayState | null = null;
  let now = 0;
  let openedAt = 0;
  let stashedAt = Number.NaN;
  let round = 0;
  let over = 0;
  let near = 1;
  // How fast it goes on turning by itself, in radians a second; it turns slowly until it is first touched.
  let spin = 0.5;
  let touched = false;
  const held = new Map<string, number>();
  const pointers = new Map<number, { x: number; y: number }>();
  let pinched = 0;

  const wordsOf = (thing: Held): ReturnType<typeof findWords> =>
    isFace(thing)
      ? {
          does: lineOf(idOf(thing)),
          kind: cardWords.kind,
          look: `${cardWords.does}. ${cardWords.look}`,
          name: cards.title(thing),
        }
      : findWords(thing);
  const hold = (thing: Held): void => {
    find = thing;
    openedAt = now;
    stashedAt = Number.NaN;
    round = -0.5;
    over = 0.12;
    near = 1;
    // (A card does not turn its back: it is tipped to the light, one way and the other.)
    spin = isFace(thing) ? 0 : 0.5;
    touched = false;
    const words = wordsOf(thing);
    share.hidden = !isFace(thing);
    shelf = isFace(thing) ? cards.faces() : finds;
    kind.textContent = words.kind;
    name.textContent = words.name;
    does.textContent = words.does;
    look.textContent = words.look;
    hint.textContent = byInput(...examineWords.hint);
    stash.textContent = byInput(...examineWords.stash);
    const more = shelf.length > 1 && shelf.includes(thing);
    previous.hidden = !more;
    next.hidden = !more;
    if (box.hidden) {
      box.hidden = false;
      // (The platform's frame lets the page take the focus only just after a press.)
      if (navigator.userActivation?.isActive ?? true)
        stash.focus({ preventScroll: true });
    }
    sfx("examine");
  };
  const turnTo = (by: number): void => {
    if (find === null || shelf.length < 2) return;
    const at = shelf.indexOf(find);
    const other = shelf[(at + by + shelf.length) % shelf.length];
    if (other === undefined) return;
    if (isFace(other)) void cards.draw(other).then(() => hold(other));
    else hold(other);
  };
  const away = (): void => {
    if (find === null || !Number.isNaN(stashedAt)) return;
    stashedAt = now;
    sfx("stash");
  };
  const zoom = (by: number): void => {
    near = Math.max(farthest, Math.min(nearest, near * by));
  };
  const touch = (): void => {
    touched = true;
    spin = 0;
  };
  stash.addEventListener("click", away);
  share.addEventListener("click", () => {
    if (find !== null && isFace(find)) cards.share(find);
  });
  previous.addEventListener("click", () => turnTo(-1));
  next.addEventListener("click", () => turnTo(1));
  box.addEventListener("pointerdown", (event) => {
    event.stopPropagation();
    if (
      event.target instanceof Element &&
      event.target.closest("button, label")
    )
      return;
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    pinched = 0;
    touch();
  });
  box.addEventListener("pointermove", (event) => {
    const was = pointers.get(event.pointerId);
    if (was === undefined) return;
    const dx = event.clientX - was.x;
    const dy = event.clientY - was.y;
    was.x = event.clientX;
    was.y = event.clientY;
    if (pointers.size > 1) {
      const [a, b] = [...pointers.values()];
      if (a === undefined || b === undefined) return;
      const apart = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinched > 0) zoom(apart / pinched);
      pinched = apart;
      return;
    }
    round += dx * 0.011;
    over = Math.max(-1.45, Math.min(1.45, over + dy * 0.009));
    spin = dx * 0.4;
  });
  for (const type of ["pointerup", "pointercancel", "pointerleave"] as const)
    box.addEventListener(type, (event) => {
      pointers.delete(event.pointerId);
      pinched = 0;
    });
  box.addEventListener(
    "wheel",
    (event) => {
      event.preventDefault();
      zoom(Math.exp(-event.deltaY * 0.0016));
    },
    { passive: false },
  );
  const turning: Readonly<Record<string, readonly [number, number]>> = {
    ArrowDown: [0, 1],
    ArrowLeft: [-1, 0],
    ArrowRight: [1, 0],
    ArrowUp: [0, -1],
    KeyA: [-1, 0],
    KeyD: [1, 0],
    KeyS: [0, 1],
    KeyW: [0, -1],
  };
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
      if (event.code in turning) {
        held.set(event.code, 1);
        touch();
      } else if (event.key === "+" || event.key === "=") zoom(1.15);
      else if (event.key === "-") zoom(1 / 1.15);
      else if (
        !event.repeat &&
        ["Enter", "Escape", "KeyE", "NumpadEnter", "Space"].includes(event.code)
      )
        away();
    },
    true,
  );
  window.addEventListener("keyup", (event) => held.delete(event.code), true);

  return {
    frame(state, time, playing) {
      const dt = Math.max(0, Math.min(0.1, (time - now) / 1_000));
      now = time;
      if (last !== null && state !== last && playing && auto.checked)
        for (const thing of newFinds(last, state))
          if (state.phase !== "escape") queue.push(thing);
      // (The end is still this run, whatever its clock says.)
      const again = last === null || state.tick < last.tick;
      if (again && !inEncore(state)) dealt.length = 0;
      if (again || state.phase === "escape") queue.length = 0;
      last = state;
      finds = findsIn(state);
      if (find === null || !isFace(find)) shelf = finds;
      if (find === null) {
        if (!playing || !calm(state)) return null;
        const thing = queue.shift() ?? dealt.shift();
        if (thing === undefined) return null;
        hold(thing);
      }
      const stashed = Number.isNaN(stashedAt)
        ? 0
        : (time - stashedAt) / stashMs;
      if (find === null) return null;
      if (stashed >= 1 || !playing) {
        find = null;
        held.clear();
        pointers.clear();
        box.hidden = true;
        return null;
      }
      for (const code of held.keys()) {
        const way = turning[code];
        if (way === undefined) continue;
        round += way[0] * dt * 2.4;
        over = Math.max(-1.45, Math.min(1.45, over + way[1] * dt * 1.8));
      }
      if (pointers.size === 0) {
        round += spin * dt;
        if (touched) spin *= Math.exp(-dt * 2.2);
      }
      return {
        find,
        near,
        over,
        round:
          round +
          (isFace(find) && !touched
            ? 0.42 * Math.sin((time - openedAt) / 1_050)
            : 0),
        since: (time - openedAt) / 1_000,
        stashed,
      };
    },
    deal(card) {
      if (auto.checked) dealt.push(card);
    },
    open(thing) {
      if (find === null) hold(thing);
    },
    opened: () => find !== null,
  };
}
