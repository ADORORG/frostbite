import type { Item, RunState } from "../rules/types.ts";
import { caps, type Hand, type Move } from "./speech.ts";

// What is drawn over the picture to help: a button on a thing in reach that wants one; a mark at the edge for each snowball coming from
// where the camera does not look; and an arrow to the next treasure, for somebody who has lost it. Each has a shape of its own, so none is
// told by colour alone.
export interface Spot {
  readonly x: number;
  readonly y: number;
  readonly ahead: boolean;
}
// Where a place (metres) is on the picture, as shares of it; null where the screen is drawn flat and everything is in sight.
export type Where = (x: number, y: number, z: number) => Spot | null;

const reach = { cage: 3400, crate: 4200, ghost: 5200 } as const;
// How soon a snowball must be here to be worth a warning, in ticks.
const soon = 95;
const marks = 3;

export interface Offer {
  readonly move: Move;
  readonly word: string;
  readonly at: readonly [x: number, y: number, z: number];
}

// The nearest thing in reach that a move would do something to, when that move is ready.
export function offerOf(state: RunState): Offer | null {
  const { cages, crates, items, player, round, tick } = state;
  if (state.phase !== "play") return null;
  let best: Offer | null = null;
  let least = Number.POSITIVE_INFINITY;
  const offer = (
    x: number,
    y: number,
    most: number,
    high: number,
    move: Move,
    word: string,
  ): void => {
    const away = Math.hypot(x - player.x, y - player.y);
    if (away > most || away >= least) return;
    least = away;
    best = { at: [x / 1000, high, y / 1000], move, word };
  };
  if (round === 1)
    for (const { brokenAt, x, y } of crates)
      if (brokenAt < 0) offer(x, y, reach.crate, 1.5, "shoot", "Break it");
  if (round < 2) return best;
  const grown = tick < player.growUntil;
  if (!grown && tick >= player.growReady)
    for (const { brokenAt, x, y } of cages)
      if (brokenAt < 0) offer(x, y, reach.cage, 2.1, "grow", "Grow");
  if (tick >= player.visionReady && tick >= player.visionUntil)
    for (const { ghost, takenAt, x, y } of items)
      if (ghost && takenAt < 0) offer(x, y, reach.ghost, 1.5, "vision", "Look");
  return best;
}

export interface Threat {
  readonly x: number;
  readonly y: number;
  readonly ticks: number;
}
// The snowballs that will pass close by soon, the soonest first.
export function threatsOf({ player, snowballs }: RunState): readonly Threat[] {
  return snowballs
    .flatMap(({ r, vx, vy, x, y }) => {
      const pace = Math.hypot(vx, vy);
      if (pace === 0) return [];
      const [dx, dy] = [player.x - x, player.y - y];
      const ticks = (dx * vx + dy * vy) / (pace * pace);
      const miss = Math.abs(dx * vy - dy * vx) / pace;
      return ticks > 0 && ticks < soon && miss < r + 1100
        ? [{ ticks, x, y }]
        : [];
    })
    .sort((a, b) => a.ticks - b.ticks)
    .slice(0, marks);
}

// Where a mark for something out of the picture goes: on the edge, the way the thing lies; or null when it is in sight.
export function edgeOf({ ahead, x, y }: Spot): {
  readonly x: number;
  readonly y: number;
  readonly turn: number;
} | null {
  if (ahead && x > 0.03 && x < 0.97 && y > 0.06 && y < 0.96) return null;
  // Behind the camera everything is the other way about, and low.
  const dx = (ahead ? x : 1 - x) - 0.5;
  const dy = ahead ? y - 0.5 : Math.max(0.5, Math.abs(y - 0.5));
  const k = Math.min(
    0.44 / Math.max(0.001, Math.abs(dx)),
    0.36 / Math.max(0.001, Math.abs(dy)),
  );
  return {
    turn: (Math.atan2(dx, -dy) * 180) / Math.PI,
    x: 0.5 + dx * k,
    y: 0.52 + dy * k,
  };
}

export function createSigns(
  layer: HTMLElement,
  hand: () => Hand,
): {
  readonly update: (state: RunState, where: Where, goal: Item | null) => void;
  readonly clear: () => void;
} {
  const page = layer.ownerDocument;
  const make = (name: string, inside = ""): HTMLElement => {
    const made = page.createElement("div");
    made.className = name;
    made.innerHTML = inside;
    made.hidden = true;
    layer.append(made);
    return made;
  };
  const prompt = make("sign-prompt", "<kbd></kbd><span></span>");
  const key = prompt.querySelector("kbd");
  const word = prompt.querySelector("span");
  const dangers = Array.from({ length: marks }, () =>
    make("sign-danger", "<i></i><b></b>"),
  );
  const way = make("sign-way", "<i></i><b></b>");
  const put = (sign: HTMLElement, x: number, y: number): void => {
    sign.style.left = `${(x * 100).toFixed(1)}%`;
    sign.style.top = `${(y * 100).toFixed(1)}%`;
    sign.hidden = false;
  };
  const edge = (
    sign: HTMLElement,
    spot: ReturnType<typeof edgeOf> | null,
  ): void => {
    if (spot === null) {
      sign.hidden = true;
      return;
    }
    put(sign, spot.x, spot.y);
    sign.style.setProperty("--turn", `${spot.turn.toFixed(0)}deg`);
  };
  return {
    clear() {
      for (const sign of [prompt, way, ...dangers]) sign.hidden = true;
    },
    update(state, where, goal) {
      const offer = offerOf(state);
      const spot = offer === null ? null : where(...offer.at);
      prompt.hidden = spot === null || !spot.ahead;
      if (offer !== null && spot !== null && spot.ahead) {
        if (key !== null) key.textContent = caps[hand()][offer.move];
        if (word !== null) word.textContent = offer.word;
        put(
          prompt,
          Math.max(0.12, Math.min(0.88, spot.x)),
          Math.max(0.2, Math.min(0.66, spot.y)),
        );
      }
      const threats = state.phase === "play" ? threatsOf(state) : [];
      dangers.forEach((sign, k) => {
        const threat = threats[k];
        const at =
          threat === undefined
            ? null
            : where(threat.x / 1000, 0.5, threat.y / 1000);
        edge(sign, at === null ? null : edgeOf(at));
      });
      const at =
        goal === null ? null : where(goal.x / 1000, 0.6, goal.y / 1000);
      edge(way, at === null ? null : edgeOf(at));
      if (goal !== null) way.dataset.kind = goal.kind;
    },
  };
}
