import { createGameClient } from "@frostbite/game-sdk/client";
import { createGameHost } from "@frostbite/game-sdk/host";
import { describe, expect, it, vi } from "vitest";

import { followMarks } from "../src/page/marks.ts";
import { has, keepingBackend, manifest, otherPlayer } from "./support/page.ts";

type Records = ReturnType<typeof has>;

// The game's real client talking to the real host, with no page between them.
async function connected(milestones: () => Records | Promise<Records>) {
  type Listener = (event: { data: unknown; source: unknown }) => void;
  let listener: Listener = () => undefined;
  const parent = {
    postMessage: (message: unknown) => void platform.handle(message),
  };
  const deliver = (data: unknown) => listener({ data, source: parent });
  const client = createGameClient({
    host: parent,
    listenOn: {
      addEventListener: (_type, added) => void (listener = added),
      removeEventListener: () => undefined,
    },
  });
  const platform = createGameHost({
    backend: {
      ...keepingBackend().backend,
      milestones: async () => milestones(),
    },
    game: manifest,
    push: deliver,
    reply: deliver,
  });
  const changed = vi.fn<(marks: ReadonlySet<string>) => void>();
  const followed = followMarks(client, changed);
  await client.ready();
  const changePlayer = () => platform.emit("player.changed", otherPlayer);
  return { ...followed, changePlayer, changed };
}

describe("the milestones the player is known to have", () => {
  it("are learnt from the platform's list, beside what a run here earned", async () => {
    const game = await connected(() => has("first-egg"));
    game.marks.add("eggs-60");
    const listed = await game.learn();
    expect(listed).toHaveLength(manifest.milestones.length);
    expect([...game.marks].sort()).toEqual(["eggs-60", "first-egg"]);
    expect(game.changed).not.toHaveBeenCalled();
  });

  it("start over at a change of player, and the page is told the new ones", async () => {
    let held = has("first-egg");
    const game = await connected(() => held);
    await game.learn();
    held = has("fire-breath");
    game.changePlayer();
    await vi.waitFor(() => expect(game.changed).toHaveBeenCalledOnce());
    expect([...game.marks]).toEqual(["fire-breath"]);
    expect(game.changed).toHaveBeenCalledWith(game.marks);
  });

  it("do not take in a list asked for before a change of player and answered after it", async () => {
    const answers: ((records: Records) => void)[] = [];
    const game = await connected(
      () => new Promise<Records>((answer) => answers.push(answer)),
    );
    const asked = game.learn();
    await vi.waitFor(() => expect(answers).toHaveLength(1));
    game.changePlayer();
    await vi.waitFor(() => expect(answers).toHaveLength(2));
    answers[1]?.(has("fire-breath"));
    await vi.waitFor(() => expect(game.changed).toHaveBeenCalledOnce());
    answers[0]?.(has("first-egg"));
    await asked;
    expect([...game.marks]).toEqual(["fire-breath"]);
  });

  it("are none after a change of player when the list cannot be had", async () => {
    let gone = false;
    const game = await connected(() => {
      if (gone) throw new Error("no list");
      return has("first-egg");
    });
    await game.learn();
    gone = true;
    game.changePlayer();
    await vi.waitFor(() => expect(game.changed).toHaveBeenCalledOnce());
    expect(game.marks.size).toBe(0);
    await expect(game.learn()).resolves.toEqual([]);
  });
});
