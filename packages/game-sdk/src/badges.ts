import { plainMark, type Emblem, type Mark } from "./emblems.ts";

// A game's badges (its milestones) as the player sees them, with `badges.css`: a tray that counts the badges collected, and the reveal
// when one is earned. A medallion lands big over the middle of the game's picture, struck in its metal with its emblem, and spins in 3D, a
// glint sweeping across it and glitter twinkling, while light flares behind it and confetti bursts; the badge's name shows under it. Then
// it shrinks and flies into the tray, which bumps and counts it. Badges earned together are revealed one after another. A badge already
// collected is not revealed again. While the game says a run is going (`playing`), the reveal is small and high on the picture, clear of
// the play and of the counts along its top (`badges-small.css`).
//
// The game names its picture (the stage around its canvas, or the canvas itself): the reveal is centred over it, floating above the page
// without taking a touch, so play goes on under it. The tray sits in a line of readouts the game names, or else in the picture's top
// corner (which needs a stage that can hold it). A browser asked for less motion shows the medallion and the words without the movement.
// The words are page elements, so they stay sharp at any size.
export const revealMs = 3_300;
export const flyMs = 2_500;
const bits = 64;
const glints = 14;
const colours = [
  "#ffd166",
  "#38e8ff",
  "#ff5d9e",
  "#56f5a6",
  "#c9b6ff",
  "#ffffff",
] as const;

export interface BadgeOptions {
  // How many badges the game has, counted in the tray as "of" it.
  readonly total: number;
  // Each badge's emblem and metal, by id (`emblems.ts` has `marksOf`); a gold star when not given.
  readonly markOf?: (id: string) => Mark;
  // Where the tray goes: into this element (a line of readouts, say), or else the picture's top corner.
  readonly tray?: HTMLElement;
}

export interface Badges {
  // The badges already collected (as the platform lists them), counted in the tray.
  collect(ids: Iterable<string>): void;
  // Another player (`player.changed`): the badges they have, in place of those counted so far.
  reset(ids: Iterable<string>): void;
  // A badge earned just now, by its id and title; nothing for one already collected.
  earn(id: string, title: string): void;
  // A run is going, or not.
  playing(on: boolean): void;
}

export function createBadges(
  picture: HTMLElement,
  options: BadgeOptions,
): Badges {
  const { markOf = () => plainMark, total } = options;
  const page = picture.ownerDocument;
  const make = <K extends keyof HTMLElementTagNameMap>(
    tag: K,
    name: string,
    text = "",
  ): HTMLElementTagNameMap[K] => {
    const made = page.createElement(tag);
    made.className = name;
    made.textContent = text;
    return made;
  };
  const vary = (element: HTMLElement, values: Record<string, string>): void => {
    for (const [name, value] of Object.entries(values))
      element.style.setProperty(`--${name}`, value);
  };
  const px = (value: number): string => `${String(Math.round(value))}px`;
  const tray = make("span", "badge-tray");
  tray.setAttribute("role", "img");
  const count = make("strong", "badge-count", "0");
  // The coin and the "of" are not spans, so a game's own rules for the spans of its readouts leave them be.
  tray.append(
    make("i", "badge-coin"),
    count,
    make("small", "badge-of", `/${String(total)}`),
  );
  const label = (collected: number): void =>
    tray.setAttribute(
      "aria-label",
      `Badges collected: ${String(collected)} of ${String(total)}`,
    );
  label(0);
  if (options.tray === undefined) {
    picture.classList.add("badge-stage");
    tray.classList.add("badge-corner");
    picture.append(tray);
  } else options.tray.append(tray);
  const collected = new Set<string>();
  // Badges waiting their turn: the id and the title.
  const waiting: (readonly [string, string])[] = [];
  // The reveal on the page, if one is.
  let revealing: HTMLElement | null = null;
  let live = false;

  const counted = (number: number): void => {
    count.textContent = String(number);
    label(number);
  };
  // Those collected that are not still waiting their turn: each is counted as its medallion lands.
  const landed = (): number => collected.size - waiting.length;
  const stamp = ({ d, stroke = false }: Emblem): SVGSVGElement => {
    const space = "http://www.w3.org/2000/svg";
    const svg = page.createElementNS(space, "svg");
    svg.setAttribute("viewBox", "0 0 100 100");
    svg.setAttribute("aria-hidden", "true");
    const path = page.createElementNS(space, "path");
    path.setAttribute("d", d);
    path.setAttribute("fill", stroke ? "none" : "currentColor");
    path.setAttribute("fill-rule", "evenodd");
    if (stroke) {
      path.setAttribute("stroke", "currentColor");
      path.setAttribute("stroke-width", "8");
      path.setAttribute("stroke-linecap", "round");
      path.setAttribute("stroke-linejoin", "round");
    }
    svg.append(path);
    return svg;
  };
  // The medallion: a stack of rims for its edge, a struck face front and back, a glint and glitter on the front.
  const medal = (id: string): HTMLElement => {
    const [emblem, metal] = markOf(id);
    const coin = make("div", `badge-medal badge-metal-${metal}`);
    for (let layer = 1; layer <= 8; layer += 1) {
      const rim = make("span", "badge-rim");
      vary(rim, { layer: String(layer) });
      coin.append(rim);
    }
    const front = make("span", "badge-face badge-front");
    const back = make("span", "badge-face badge-back");
    front.append(stamp(emblem), make("span", "badge-shine"));
    back.append(stamp(emblem));
    for (let glint = 0; glint < glints; glint += 1) {
      const spark = make("b", "badge-glint");
      const angle = Math.random() * Math.PI * 2;
      const out = 12 + Math.random() * 30;
      vary(spark, {
        delay: `${(Math.random() * 1.4).toFixed(2)}s`,
        x: `${(46 + Math.cos(angle) * out).toFixed(1)}%`,
        y: `${(46 + Math.sin(angle) * out).toFixed(1)}%`,
      });
      front.append(spark);
    }
    coin.append(back, front);
    return coin;
  };
  const confetti = (): HTMLElement => {
    const burst = make("div", "badge-burst");
    for (let bit = 0; bit < bits; bit += 1) {
      const piece = make("i", "badge-confetto");
      const angle = Math.random() * Math.PI * 2;
      const reach = 16 + Math.random() * 30;
      vary(piece, {
        c: colours[bit % colours.length] ?? "#ffd166",
        delay: `${(Math.random() * 0.3).toFixed(2)}s`,
        dx: `${(Math.cos(angle) * reach).toFixed(1)}cqi`,
        dy: `${(Math.sin(angle) * reach * 0.7 - 8).toFixed(1)}cqi`,
        spin: `${String(Math.round(Math.random() * 1_080 - 540))}deg`,
      });
      burst.append(piece);
    }
    return burst;
  };
  const next = (): void => {
    const up = waiting.shift();
    if (up === undefined) return void counted(landed());
    const [id, title] = up;
    // Over the picture where it is now, above everything on the page, so the medallion can fly to a tray outside it. Its sizes follow
    // its width, so over a picture far wider than tall it keeps to twice the height, in the middle, and the words stay on the picture;
    // a picture that is hidden leaves it the whole window.
    const shown = make("div", "badge-reveal");
    shown.setAttribute("role", "status");
    shown.classList.toggle("badge-small", live);
    revealing = shown;
    const box = picture.getBoundingClientRect();
    const across = Math.min(box.width, box.height * 2);
    if (across > 0) {
      vary(shown, {
        height: px(box.height),
        left: px(box.left + (box.width - across) / 2),
        top: px(box.top),
        width: px(across),
      });
    }
    const centre = make("div", "badge-centre");
    const coin = medal(id);
    centre.append(
      make("span", "badge-rays"),
      make("span", "badge-flash"),
      confetti(),
      coin,
    );
    const words = make("div", "badge-words");
    words.append(
      centre,
      make("p", "badge-kicker", "New badge"),
      make("p", "badge-title", title),
      make(
        "p",
        "badge-number",
        `${String(landed())} of ${String(total)} collected`,
      ),
    );
    shown.append(words);
    page.body.append(shown);
    setTimeout(() => {
      // Off to the tray: the way there from the medallion's middle.
      const from = coin.getBoundingClientRect();
      const to = tray.getBoundingClientRect();
      vary(shown, {
        "fly-x": px(to.left + to.width / 2 - from.left - from.width / 2),
        "fly-y": px(to.top + to.height / 2 - from.top - from.height / 2),
      });
      shown.classList.add("badge-fly");
    }, flyMs);
    setTimeout(() => {
      shown.remove();
      counted(landed());
      tray.classList.add("badge-bump");
      setTimeout(() => tray.classList.remove("badge-bump"), 700);
      revealing = null;
      next();
    }, revealMs);
  };
  const collect = (ids: Iterable<string>): void => {
    for (const id of ids) collected.add(id);
    if (revealing === null) counted(collected.size);
  };
  return {
    collect,
    reset(ids) {
      collected.clear();
      collect(ids);
      // The one on show finishes; of those waiting their turn, only the new player's are shown.
      const theirs = waiting.filter(([id]) => collected.has(id));
      waiting.splice(0, waiting.length, ...theirs);
    },
    earn(id, title) {
      if (collected.has(id)) return;
      collected.add(id);
      waiting.push([id, title]);
      if (revealing === null) next();
    },
    playing(on) {
      live = on;
      // One on its way to the tray keeps its size, so it does not jump mid-flight.
      if (revealing !== null && !revealing.classList.contains("badge-fly"))
        revealing.classList.toggle("badge-small", on);
    },
  };
}
