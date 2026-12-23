import { library } from "../script/books.ts";
import { things } from "../rules/things.ts";
import type { PlayState } from "../rules/types.ts";

// Looking at something closely, seen only: it changes nothing in the run. The act key at the shelves is, to the rules, a thing touched; here
// the lead takes a book down, opens it, turns a page at each act, and puts it back after the last (or on walking away). A clue taken is
// unrolled and read, and a relic taken is held up and turned in the light, each for a few seconds, or until the lead moves on.
export type Closely =
  | {
      readonly kind: "book";
      readonly book: number;
      // The opening it is open at, and the one before (they differ while the leaf is turning).
      readonly opening: number;
      // How far the leaf has turned (0 to 1).
      readonly turned: number;
    }
  | { readonly kind: "clue"; readonly index: number }
  | { readonly kind: "relic"; readonly index: number };

export interface Look {
  readonly at: Closely;
  // How far up before the eyes it is (0 to 1): it comes up, and is put back.
  readonly near: number;
  // Seconds since what is shown now was first shown (its words are read from then).
  readonly since: number;
}

export interface Reading {
  update(state: PlayState, dt: number): Look | null;
}

const booksAt = things.findIndex((thing) => thing.id === "books");
// How long a clue and a relic are held up, how long a leaf takes to turn, and how quickly a thing comes up and goes back (seconds).
const held = { clue: 7, relic: 6 } as const;
const turning = 0.95;
const rising = 1.1;

export function createReading(): Reading {
  let at: Closely | null = null;
  let near = 0;
  let since = 0;
  let leaving = false;
  let heard = -1;
  let seen = -1;
  let taken = 0;
  let from = { x: 0, z: 0 };
  return {
    update(state, dt) {
      if (state.tick < seen) {
        at = null;
        heard = -1;
        taken = 0;
      }
      seen = state.tick;
      const news = state.news;
      const fresh = news !== null && news.tick !== heard ? news : null;
      if (news !== null) heard = news.tick;
      const still =
        state.lead !== null &&
        !state.ended &&
        state.moment === null &&
        state.moving < 0;
      if (at !== null) {
        since += dt;
        if (at.kind === "book" && at.turned < 1)
          at = { ...at, turned: Math.min(1, at.turned + dt / turning) };
        if (
          !still ||
          state.x !== from.x ||
          state.z !== from.z ||
          (at.kind !== "book" && since > held[at.kind])
        )
          leaving = true;
      }
      if (fresh !== null && still) {
        const index = Number(fresh.detail);
        const shelf = fresh.kind === "thing" && index === booksAt;
        if (shelf && at?.kind === "book" && !leaving) {
          const last = (library[at.book]?.pages.length ?? 1) - 1;
          if (at.opening >= last) leaving = true;
          else at = { ...at, opening: at.opening + 1, turned: 0 };
          since = 0;
        } else if (shelf || fresh.kind === "clue" || fresh.kind === "relic") {
          at = shelf
            ? {
                book: taken % library.length,
                kind: "book",
                opening: 0,
                turned: 1,
              }
            : { index, kind: fresh.kind === "clue" ? "clue" : "relic" };
          if (shelf) taken += 1;
          near = 0;
          since = 0;
          leaving = false;
          from = { x: state.x, z: state.z };
        }
      }
      if (at === null) return null;
      near = Math.max(
        0,
        Math.min(1, near + (leaving ? -1.8 : 1) * (dt / rising)),
      );
      if (leaving && near === 0) {
        at = null;
        return null;
      }
      return { at, near, since };
    },
  };
}
