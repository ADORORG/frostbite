import { library } from "../script/books.ts";
import { things } from "../rules/things.ts";
import type { PlayState } from "../rules/types.ts";

// Looking at something closely, seen only: it changes nothing in the run. The act key at the shelves is, to the rules, a thing touched; here
// the lead takes a book down, opens it, turns a page at each act, and puts it back after the last (or on walking away). What is picked up is
// held close another way (`close-up/`).
export interface Closely {
  readonly book: number;
  // The opening it is open at, and the one before (they differ while the leaf is turning).
  readonly opening: number;
  // How far the leaf has turned (0 to 1).
  readonly turned: number;
}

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
// How long a leaf takes to turn, and how quickly a book comes up and goes back (seconds).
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
        if (at.turned < 1)
          at = { ...at, turned: Math.min(1, at.turned + dt / turning) };
        if (!still || state.x !== from.x || state.z !== from.z) leaving = true;
      }
      if (fresh !== null && still) {
        const shelf =
          fresh.kind === "thing" && Number(fresh.detail) === booksAt;
        if (shelf && at !== null && !leaving) {
          const last = (library[at.book]?.pages.length ?? 1) - 1;
          if (at.opening >= last) leaving = true;
          else at = { ...at, opening: at.opening + 1, turned: 0 };
          since = 0;
        } else if (shelf) {
          at = { book: taken % library.length, opening: 0, turned: 1 };
          taken += 1;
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
