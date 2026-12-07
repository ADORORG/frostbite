import type { GameClient } from "@frostbite/game-sdk/client";

// The milestones the player is known to have (the platform's list, and what runs here earned): the badge counter's and the player's
// card's. At a change of player they start over, so none of the last player's are shown as the new one's.

// `changed` is given the new player's marks once the platform has listed them (none when it cannot).
export function followMarks(
  client: Pick<GameClient, "milestones" | "on">,
  changed: (marks: ReadonlySet<string>) => void,
) {
  const marks = new Set<string>();
  let changes = 0;
  // The platform's list of the game's milestones, noting which the player has; asked again when the card opens, so a run just checked
  // counts. One answered after a change of player may be the last player's, so none of it is noted.
  const learn = async () => {
    const asked = changes;
    const listed = await client.milestones.list().catch(() => []);
    if (asked === changes)
      for (const { id, status } of listed)
        if (status === "unlocked") marks.add(id);
    return listed;
  };
  client.on("player.changed", () => {
    changes += 1;
    marks.clear();
    void learn().then(() => changed(marks));
  });
  return { learn, marks };
}
