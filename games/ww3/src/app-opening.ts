import type { AppOptions, Shared } from "./app-live.ts";
import { roster } from "./roster/index.ts";
import { el } from "./ui/dom.ts";
import { openingWords } from "./ui/town-words.ts";
import { billed, openingStage } from "./view/opening.ts";

// The opening's titles over the picture (`view/opening.ts`), cut like a spy film's: who presents it; then each wrestler's name slammed in
// beside them between two bars, with how they are billed and what they are called, the picture opening on them through a closing eye; and
// how to skip it. Each card has its own key so the page draws it once.

export { openingLength } from "./view/opening.ts";

// The lightest of a wrestler's own colours, lifted toward cream if even that is dark, so it reads on rock.
const lightOf = (colour: string): number =>
  [1, 3, 5].reduce(
    (sum, at, n) =>
      sum +
      parseInt(colour.slice(at, at + 2), 16) * ([0.3, 0.59, 0.11][n] ?? 0),
    0,
  ) / 255;
function bright(colours: readonly string[]): string {
  const best = colours.reduce((a, b) => (lightOf(b) > lightOf(a) ? b : a));
  const lift = Math.round(Math.max(0, 0.72 - lightOf(best)) * 100);
  return `color-mix(in srgb, ${best}, #fff3df ${String(lift)}%)`;
}

export function openingCard(stage: number): HTMLElement {
  const at = stage - 1;
  const wrestler = roster[billed[at] ?? -1];
  const made = el(
    "div",
    `opening stage${String(stage)} ${at % 2 === 0 ? "left" : "right"}`,
  );
  const iris = el("div", "iris");
  iris.setAttribute("aria-hidden", "true");
  made.append(iris);
  if (stage === 0)
    made.append(
      el("p", "by", openingWords.by),
      el("p", "presents", openingWords.presents),
    );
  else if (wrestler !== undefined) {
    const card = el("div", "credit");
    card.style.setProperty("--own", bright(wrestler.look.colours));
    card.append(
      el("p", "billing", openingWords.billing[at] ?? ""),
      el("p", "name", wrestler.name),
      el("p", "nick", wrestler.nick),
    );
    made.append(card);
  }
  made.append(el("p", "skip", openingWords.skip));
  return made;
}

// Shows the card that is up `t` seconds in; as each comes up there is a slam, and that wrestler's own music for as long as they are on.
export function openingAt(
  t: number,
  draw: Shared["draw"],
  sound: Pick<AppOptions, "music" | "sfx">,
): void {
  const stage = openingStage(t);
  draw(`opening-${String(stage)}`, () => {
    const who = billed[stage - 1] ?? null;
    sound.music(who);
    if (who !== null) sound.sfx("slam");
    return openingCard(stage);
  });
}
