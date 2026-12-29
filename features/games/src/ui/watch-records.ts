import type { HostedGame } from "@frostbite/game-sdk/host";
import type { VerificationLevel } from "@frostbite/game-sdk/protocol";
import type { SyncedBackend } from "@frostbite/game-sdk/synced-backend";

export interface UnlockedMilestones {
  readonly [id: string]: string;
}

// What the player's records say beyond "earned": how many times each milestone has been earned, and the total
// reported toward the target of each that has one.
export interface MilestoneProgress {
  readonly counts: Readonly<Record<string, number>>;
  // How each earned milestone is known: the game's report, or a run the platform replayed.
  readonly levels: Readonly<Record<string, VerificationLevel>>;
  readonly totals: Readonly<Record<string, number>>;
}

export const noProgress: MilestoneProgress = {
  counts: {},
  levels: {},
  totals: {},
};

// Reads the player's records for the page and announces what is newly reached. A milestone is announced when it is reported while the
// player is here, never for those they already had: when it is newly earned, and again, with its count, each time a repeatable one is counted.
export function watchRecords(options: {
  readonly announce: (text: string) => void;
  readonly backend: Pick<SyncedBackend, "counters" | "milestones">;
  readonly milestones: HostedGame["milestones"];
  readonly onRecords: (found: {
    readonly progress: MilestoneProgress;
    readonly unlocked: UnlockedMilestones;
  }) => void;
}) {
  const { announce, backend, milestones, onRecords } = options;
  const seen = new Map<string, number>();
  let baselined = false;
  const titleOf = (found: string) =>
    milestones.find((milestone) => milestone.id === found)?.title ?? found;
  const refresh = () =>
    void Promise.all([backend.milestones(), backend.counters()]).then(
      ([records, totals]) => {
        const reached = Object.entries(records)
          .filter(([key, { count }]) => count > (seen.get(key) ?? 0))
          .map(([key, { count }]) => {
            const first = !seen.has(key);
            seen.set(key, count);
            return first || count === 1
              ? `${titleOf(key)} reached`
              : `${titleOf(key)} reached (x${String(count)})`;
          });
        if (baselined && reached.length > 0) announce(reached.join(", "));
        baselined = true;
        onRecords({
          progress: {
            counts: Object.fromEntries(
              Object.entries(records).map(([key, { count }]) => [key, count]),
            ),
            levels: Object.fromEntries(
              Object.entries(records).map(([key, { verification }]) => [
                key,
                verification,
              ]),
            ),
            totals,
          },
          unlocked: Object.fromEntries(
            Object.entries(records).map(([key, { unlockedAt }]) => [
              key,
              unlockedAt,
            ]),
          ),
        });
      },
    );
  return {
    // What the player who has just signed in already had is not "reached".
    playerChanged(): void {
      seen.clear();
      baselined = false;
      refresh();
    },
    refresh,
  };
}
