import { daysLine, homeOf } from "./app-spots.ts";
import { homeNames, roster } from "./roster/index.ts";
import { homes } from "./rules/fighter-types.ts";
import { calmFrom, flowDays } from "./rules/road/flow.ts";
import { climbStat } from "./rules/road/climb.ts";
import { sparXp } from "./rules/road/spar.ts";
import { phase, type RoadState } from "./rules/road/types.ts";
import { brawlWinLine, brawlWords } from "./ui/brawl.ts";
import { ratingLine } from "./ui/contender.ts";
import { rankOf, type Overlay } from "./ui/explore.ts";
import { statWords, townWords, weekBeats } from "./ui/town-words.ts";
import { words } from "./ui/words.ts";

// What the town says once something is over, as a banner: how a meditation went (calm or restless, and the days so far), how a spar
// went (won or a good one, and the experience it gave), how a WAGMI climb went (made, and the stat it raised, or out of time), and a new day after a night's sleep (the Flow streak kept or lost, or Flow
// State earned).

export interface News {
  // Note that a meditation is on, or a spar from `xp` experience (or a brawl, from `clout` Clout too).
  meditating(): void;
  sparring(xp: number, clout?: number): void;
  // Note that a climb is on, from `summit` climbs made.
  climbing(summit: number): void;
  // Banners for whatever has finished since, on a walking screen of the Road.
  after(now: RoadState): void;
  reset(): void;
}

export function createNews(overlay: Overlay): News {
  let day = 1;
  let meditating = false;
  let sparFrom = -1;
  let cloutFrom = -1;
  let climbFrom = -1;
  const climbed = (now: RoadState): void => {
    if (climbFrom < 0 || now.drill === null) return;
    const stat = climbStat[climbFrom] ?? 0;
    overlay.banner(
      now.summit > climbFrom ? townWords.climbMade : townWords.climbMissed,
      now.summit > climbFrom
        ? `+1 ${words.stats[stat] ?? ""} · ${String(now.summit)}/3`
        : `${String(now.summit)}/3`,
      3,
    );
    climbFrom = -1;
  };
  return {
    after(now) {
      climbed(now);
      if (meditating && now.drill !== null) {
        overlay.banner(
          calmFrom(now.drill) ? townWords.calm : townWords.restless,
          daysLine(now),
          3,
        );
      }
      meditating = false;
      if (sparFrom >= 0 && !now.sparring) {
        const gained = now.xp - sparFrom;
        const brawlWon = now.clout > cloutFrom;
        overlay.banner(
          cloutFrom >= 0
            ? brawlWon
              ? brawlWords.won
              : brawlWords.lost
            : gained >= sparXp.won
              ? townWords.sparWon
              : townWords.sparLost,
          `+${String(gained)} ${statWords.xp}${cloutFrom >= 0 && brawlWon ? ` · ${brawlWinLine}` : ""}`,
          3,
        );
        sparFrom = -1;
        cloutFrom = -1;
      }
      if (now.day === day) return;
      day = now.day;
      if (now.flow === 1 && now.streak === flowDays)
        overlay.banner(townWords.flowEarned, townWords.flowLine, 6);
      else
        overlay.banner(
          `${townWords.day} ${String(now.day)}`,
          now.streak > 0
            ? `${String(now.streak)} ${townWords.streakKept}`
            : townWords.streakLost,
          3,
        );
    },
    climbing(summit) {
      climbFrom = summit;
    },
    meditating() {
      meditating = true;
    },
    reset() {
      day = 1;
      meditating = false;
      sparFrom = -1;
      cloutFrom = -1;
      climbFrom = -1;
    },
    sparring(xp, clout = -1) {
      sparFrom = xp;
      cloutFrom = clout;
    },
  };
}

// The banner for a new week: the arrival in town on the first, the week's beat after.
export function weekBanner(overlay: Overlay, now: RoadState): void {
  const me = roster[now.fighter]?.name ?? "";
  const town = homeNames[homes[homeOf(now)] ?? ""] ?? "";
  if (now.week === 1 && now.mania > 0)
    overlay.banner(words.mania(now.mania), words.tougher, 5);
  else if (now.week === 1)
    overlay.banner(rankOf(now), `${me} ${townWords.arrives} ${town}`, 5);
  else overlay.banner(words.week(now.week), weekBeats[now.week - 1] ?? "", 4);
}

// The quest box: the week and its beat, the rank, what the week asks, and the days so far.
export function questOf(overlay: Overlay, now: RoadState): void {
  overlay.quest(
    `${now.mania > 0 ? `${words.mania(now.mania)} · ` : ""}${words.week(Math.max(1, now.week))} · ${weekBeats[Math.max(0, now.week - 1)] ?? ""}`,
    rankOf(now),
    now.phase === phase.gym
      ? townWords.gymOnly
      : now.week >= 5 && now.contender === 0
        ? ratingLine(now)
        : now.week >= 5
          ? townWords.genesis
          : now.week === 4
            ? townWords.inspect
            : townWords.train,
    daysLine(now),
  );
}
