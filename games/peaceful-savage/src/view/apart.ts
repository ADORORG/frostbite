import { Group, Mesh } from "three";

import type { HeroId } from "../rules/constants.ts";
import type { Find } from "../script/finds.ts";
import type { Parts } from "./assemble.ts";
import {
  type CloseStage,
  type CloseUp,
  createCloseStage,
  type Played,
} from "./close-up/close-up.ts";
import type { Filmed } from "./films/films.ts";
import { createPhotographs } from "./photographs.ts";
import type { Stage } from "./stage.ts";

// What is seen in place of the run while it stands still: a thing held up close, the small scene that shows what a relic did, or a film of
// the family in their own world (`films/films.ts`), which the view shoots itself.
export type Apart =
  | { readonly close: CloseUp; readonly kind: "close" }
  | { readonly film: Filmed; readonly kind: "film" }
  | { readonly kind: "play"; readonly played: Played };

export interface Aside {
  // Draws what is seen apart from the world; false when that is the world's own to draw.
  draw(apart: Apart | null, time: number): boolean;
  prepare(rest: () => Promise<void>): Promise<void>;
  picture(find: Find, size: number): HTMLCanvasElement | null;
}

const woven = /^jacket/;

// The jacket somebody wears, off them, as it hangs.
export function jacketOf(
  characters: Parts["family"]["characters"],
  hero: HeroId,
): Group | null {
  const group = new Group();
  characters[hero].root.traverse((one) => {
    if (!(one instanceof Mesh) || !woven.test(one.name)) return;
    const copy = new Mesh(one.geometry, one.material);
    copy.name = one.name;
    group.add(copy);
  });
  return group.children.length === 0 ? null : group;
}

export function createAside(
  stage: Stage,
  parts: Parts,
  leading: () => HeroId,
): Aside {
  const photographs = createPhotographs((hero) =>
    stage.portrait(parts.family.characters[hero], parts.tones[hero]),
  );
  const close: CloseStage = createCloseStage(stage, {
    jacket: () => jacketOf(parts.family.characters, leading()),
    photo: photographs.of,
  });
  return {
    draw(apart, time) {
      if (apart?.kind === "close") close.show(apart.close, time);
      else if (apart?.kind === "play") close.play(apart.played, time);
      else return false;
      return true;
    },
    picture: (find, size) => close.picture(find, size),
    async prepare(rest) {
      // (Drawn in software, each is made when it is first wanted.)
      if (stage.software) return;
      await photographs.hang(rest);
      await rest();
      await close.prepare();
    },
  };
}
