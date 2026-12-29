import { GameHostError } from "@frostbite/game-sdk/client";
import { describe, expect, it } from "vitest";

import { connect } from "../src/connect.ts";
import type { Saved } from "../src/progress.ts";

type Client = Parameters<typeof connect>[0];
type Listed = Awaited<ReturnType<Client["milestones"]["list"]>>;

const mark = (id: string, unlocked: boolean): Listed[number] =>
  ({
    description: id,
    id,
    status: unlocked ? "unlocked" : "locked",
    title: `The ${id}`,
  }) as Listed[number];

function platform(over: Partial<Client> = {}) {
  const heard: (() => void)[] = [];
  const has = { best: 5, marks: [mark("first", true), mark("second", false)] };
  const client = {
    milestones: { list: async () => has.marks },
    on: (_name: string, told: () => void) => {
      heard.push(told);
      return () => undefined;
    },
    progress: {
      load: async () => ({ best: has.best }),
      save: async () => undefined,
    },
    ready: async () => undefined,
    run: {},
    ...over,
  } as unknown as Client;
  const got: {
    best: number[];
    marks: (readonly string[])[];
    titles: string[];
    plays: number;
  } = { best: [], marks: [], plays: 0, titles: [] };
  const joined = {
    adopt: (saved: Saved) => void got.best.push(saved.best),
    learned: (titles: ReadonlyMap<string, string>, ids: readonly string[]) => {
      got.marks.push(ids);
      got.titles = [...titles.values()];
    },
    play: () => {
      got.plays += 1;
    },
  };
  return {
    changed: () => heard.forEach((told) => told()),
    client,
    got,
    has,
    joined,
  };
}
const settle = () => new Promise((resolve) => setTimeout(resolve, 5));

describe("joining the platform", () => {
  it("hands over what the player saved, the milestones by name and those they have", async () => {
    const { client, got, joined } = platform();
    expect(await connect(client, joined)).toBe("Connected.");
    expect(got).toEqual({
      best: [5],
      marks: [["first"]],
      plays: 1,
      titles: ["The first", "The second"],
    });
  });

  it("asks for both again when the player changes, and keeps nothing of the last one's", async () => {
    const { changed, client, got, has, joined } = platform();
    await connect(client, joined);
    has.best = 2;
    has.marks = [mark("first", false), mark("second", true)];
    changed();
    await settle();
    expect(got.best).toEqual([5, 2]);
    expect(got.marks).toEqual([["first"], ["second"]]);
  });

  it("lets go of a late answer about the player before", async () => {
    const answers: ((marks: Listed) => void)[] = [];
    let slow = false;
    const quick = [mark("first", true)];
    const { changed, client, got, joined } = platform({
      milestones: {
        list: () =>
          slow
            ? new Promise<Listed>((resolve) => answers.push(resolve))
            : Promise.resolve(quick),
      } as unknown as Client["milestones"],
    });
    await connect(client, joined);
    slow = true;
    changed();
    changed();
    await settle();
    const last = answers.length - 1;
    answers[last]?.([mark("newest", true)]);
    answers[last - 1]?.([mark("older", true)]);
    await settle();
    expect(got.marks.at(-1)).toEqual(["newest"]);
  });

  it("says what went wrong, and that the game can still be played", async () => {
    const lost = platform({
      ready: async () => Promise.reject(new Error("no")),
    });
    expect(await connect(lost.client, lost.joined)).toContain(
      "You can still play",
    );
    const told = platform({
      ready: async () =>
        Promise.reject(new GameHostError("rate_limited", "wait")),
    });
    expect(await connect(told.client, told.joined)).toContain(
      "The platform said",
    );
    expect(told.got.plays).toBe(0);
  });
});
