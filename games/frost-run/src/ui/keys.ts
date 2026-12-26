import { player as body, powers } from "../rules/constants.ts";
import { canGrowSee, canRollShootHover } from "../rules/player.ts";
import type { RunState } from "../rules/types.ts";
import { keyWords, type KeyWords } from "../words.ts";

// The strip along the top of the screen that says what to press, so nobody has to stop and wonder: each move with the keys that make it,
// or on a touch screen the moves the thumb buttons do not spell out (a drag to move, a held hop to hover, a duck on the move to roll). On a
// keyboard the whole set is there from the start, a move the run has not taught yet dimmed until its round comes and then lit with a
// glow; a touch screen has less room, so it lists a move only once it is taught. A power darkens while it recharges and glows while it
// lasts. The moves are taught when the rules allow them, so the strip can never offer one the run would refuse.
type Power = "grow" | "roll" | "shoot" | "vision";
type KeyId = keyof typeof keyWords;

interface Plan {
  readonly id: KeyId;
  readonly taught: (round: number) => boolean;
  readonly power?: Power;
}

const always = (): boolean => true;
const plan: readonly Plan[] = [
  { id: "move", taught: always },
  { id: "hop", taught: always },
  { id: "hover", taught: canRollShootHover },
  { id: "duck", taught: always },
  { id: "roll", power: "roll", taught: canRollShootHover },
  { id: "shoot", power: "shoot", taught: canRollShootHover },
  { id: "grow", power: "grow", taught: canGrowSee },
  { id: "vision", power: "vision", taught: canGrowSee },
];

// When a power can be used again, until when it lasts, and how long its whole wait is (so its shade empties as it recharges).
function timing(
  state: RunState,
  power: Power,
): readonly [number, number, number] {
  const p = state.player;
  if (power === "roll")
    return [p.rollReady, p.rollUntil, body.rollTicks + body.rollCooldown];
  if (power === "shoot") return [p.boltReady, 0, powers.boltCooldown];
  if (power === "grow") return [p.growReady, p.growUntil, powers.growCooldown];
  return [p.visionReady, p.visionUntil, powers.visionCooldown];
}

export interface Keys {
  // A new run: the strip starts again from the first round's moves, with no glow.
  readonly reset: () => void;
  readonly update: (state: RunState) => void;
}

export function createKeys(strip: HTMLElement, touch: boolean): Keys {
  const page = strip.ownerDocument;
  const chips = plan.flatMap((key) => {
    const words: KeyWords = keyWords[key.id];
    const caps = touch ? words.thumbs : words.keys;
    if (caps === null) return [];
    const chip = page.createElement("li");
    chip.className = "key";
    chip.dataset.key = key.id;
    for (const cap of caps) {
      const kbd = page.createElement("kbd");
      kbd.textContent = cap;
      chip.append(kbd);
    }
    chip.append(words.does);
    strip.append(chip);
    return [{ chip, key, wait: "" }];
  });
  strip.classList.toggle("thumbs", touch);
  let round = -1;
  return {
    reset() {
      round = -1;
    },
    update(state) {
      if (state.round !== round) {
        for (const { chip, key } of chips) {
          const taught = key.taught(state.round);
          chip.classList.toggle("taught", taught);
          // A glow for a move its round has just taught; at the start of a run the first moves are simply there.
          chip.classList.toggle(
            "fresh",
            taught && round >= 0 && !key.taught(round),
          );
        }
        round = state.round;
      }
      for (const shown of chips) {
        const { chip, key } = shown;
        if (key.power === undefined) continue;
        const [ready, until, full] = timing(state, key.power);
        const active = state.tick < until;
        const left = active ? 0 : Math.max(0, ready - state.tick);
        chip.classList.toggle("active", active);
        chip.classList.toggle("wait", left > 0);
        const wait = Math.min(1, left / full).toFixed(2);
        if (wait !== shown.wait) {
          shown.wait = wait;
          chip.style.setProperty("--wait", wait);
        }
      }
    },
  };
}
