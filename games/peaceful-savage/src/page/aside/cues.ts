import { creationOf } from "../../rules/create.ts";
import { things } from "../../rules/things.ts";
import type { News, PlayState } from "../../rules/types.ts";
import { clueFinds, type Find, relicFinds } from "../../script/finds.ts";
import type { Filmed, FilmId } from "../../view/films/films.ts";

// What the news of a run brings before the player: a thing held up close, or a film. In the order they are shown.
export type Cue =
  | { readonly film: Omit<Filmed, "since">; readonly kind: "film" }
  // `fresh` is only just found: it goes into the backpack when it has been looked at.
  | { readonly find: Find; readonly fresh: boolean; readonly kind: "close" };

// When the best picture of a film for a share card is on the screen, in milliseconds from its start (less the moment every card waits).
export const bestAt: Readonly<Partial<Record<FilmId, number>>> = {
  family: 4_600,
  hologram: 6_000,
  jackets: 11_800,
  kept: 2_900,
  sparky: 5_600,
};

const film = (told: Omit<Filmed, "since">): Cue => ({
  film: told,
  kind: "film",
});
const up = (find: Find | undefined, fresh = true): readonly Cue[] =>
  find === undefined ? [] : [{ find, fresh, kind: "close" }];

// A step of making something, landed: a beat, or the breath let go.
const landed: ReadonlySet<News["kind"]> = new Set([
  "beat-good",
  "beat-perfect",
  "breath-out",
]);

export function cuesOf(
  news: News,
  state: PlayState,
  firstThread: boolean,
): readonly Cue[] {
  const index = Number(news.detail);
  switch (news.kind) {
    case "sparky":
      return [film({ id: "sparky" })];
    case "found":
      return state.party.length === 3 ? [film({ id: "family" })] : [];
    case "jackets":
      return [film({ id: "jackets" })];
    case "made":
      return [
        news.detail === "kai"
          ? film({ by: "kai", id: "hologram" })
          : film({ by: creationOwner(news.detail), id: "kept" }),
      ];
    case "lit":
      return [film({ id: "ancestors" })];
    case "relic":
      return up(relicFinds[index]);
    case "clue":
      return up(clueFinds[index]);
    case "thread":
      return firstThread ? up("thread") : [];
    case "deck":
      return up("deck");
    case "thing":
      return things[index]?.id === "photos" ? up("photo0", false) : [];
    default: {
      const moment = state.moment;
      if (moment?.kind === "finale" && moment.step === 0)
        return news.kind === "moment" ? [film({ id: "snake" })] : [];
      const creation = moment === null ? undefined : creationOf(moment.kind);
      return creation !== undefined && landed.has(news.kind)
        ? [film({ by: creation.hero, id: "grow" })]
        : [];
    }
  }
}

const creationOwner = (detail: string): "ali" | "heerah" | "kai" | "zora" =>
  detail === "ali" || detail === "heerah" || detail === "zora" ? detail : "kai";
