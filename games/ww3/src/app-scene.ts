import type { EffectName } from "./audio.ts";
import { roster } from "./roster/index.ts";
import { noStick } from "./rules/constants.ts";
import { homes } from "./rules/fighter-types.ts";
import { event, item } from "./rules/match/types.ts";
import { battleGym } from "./rules/road/battle.ts";
import { failing } from "./rules/road/climb.ts";
import { bowlGym } from "./rules/road/bowl.ts";
import { danceCount, studio } from "./rules/road/dance.ts";
import { classGym, runwayGym } from "./rules/road/practice.ts";
import { booking, phase, type RoadState } from "./rules/road/types.ts";
import { battleRound } from "./ui/practice.ts";
import { battlerOf, riderOf } from "./ui/practice-words.ts";
import { blingOn } from "./ui/road.ts";
import type { Scene3 } from "./view/show.ts";

// What the show puts on screen for each of the Road's screens, the dance each wrestler does when they taunt, and the sound each of the
// rules' events makes.

// How blinged out a computer wrestler comes out: Legends are iced, everyone else wears something.
export const cpuBling = (fighter: number): number =>
  roster[fighter]?.fighter.tier === "legend" ? 5 : (fighter * 7) % 4;

// A Road's screen as a scene: the hometown for the story and the inspection, inside the store on show on the high street, the main ring
// for a Dance Studio lesson (in time with the beat that started `lessonAt` seconds into the show), the walkout (its last move on the
// beat made `lessonAt` seconds in), the gym for training (its last rep at `lessonAt`) and the cards between matches, and the arena
// only for the big show.
export function roadScene(
  road: RoadState,
  lessonAt: number,
  store: number,
): Scene3 {
  const base = { bling: blingOn(road), fighter: road.fighter };
  if (road.phase === phase.story || road.phase === phase.inspect)
    return {
      ...base,
      home: Math.max(
        0,
        homes.findIndex((home) => home === roster[road.fighter]?.fighter.home),
      ),
      kind: "town",
    };
  if (road.phase === phase.shop) return { ...base, kind: "store", store };
  const drill = road.drill;
  const practising = drill !== null && road.phase === phase.practice;
  if (
    drill !== null &&
    ((drill.gym === studio &&
      (road.phase === phase.drill || road.phase === phase.drilled)) ||
      (practising && drill.gym === classGym))
  )
    return { ...base, dance: drill.zone, kind: "studio", started: lessonAt };
  // A dance battle: the dancer faces the player across the studio's square, dancing the call; the player dances the answer.
  if (practising && drill.gym === battleGym)
    return {
      ...base,
      calling: battleRound(drill.tick).calling,
      dance: battleDance(drill.zone),
      kind: "studio",
      rival: battlerOf(drill.zone, road.fighter),
      started: lessonAt,
    };
  if (practising && drill.gym === bowlGym)
    return {
      ...base,
      kind: "bowl",
      lip: drill.at,
      log: drill.code.at(-1) ?? -1,
      rider: riderOf(drill.zone, road.fighter),
      tick: drill.tick,
    };
  if (
    drill !== null &&
    (road.phase === phase.walkout || (practising && drill.gym === runwayGym))
  )
    return {
      ...base,
      at: drill.at,
      dancing: drill.cue === 2 && road.stick === noStick,
      kind: "walkout",
      move: drill.cue,
      moved: lessonAt,
      outdoors: road.contender === 0 || practising,
      walking: road.stick !== noStick,
    };
  if (drill !== null && road.phase === phase.climb)
    return {
      ...base,
      at: drill.at,
      failing: road.surge === 0 && failing(drill),
      kind: "climb",
      made: drill.score,
      stage: drill.zone,
      started: lessonAt,
      surging: road.surge > 0,
    };
  // The big show (the main event's undercard, its bet and its result) is in the arena; everything before it is in the gym.
  const bigShow =
    road.booking === booking.main ||
    road.phase === phase.picks ||
    road.phase === phase.undercard;
  if (bigShow) return { ...base, kind: "select" };
  const drilling = drill !== null && road.phase === phase.drill;
  return {
    ...base,
    drilling,
    hit: lessonAt,
    kind: "gym",
    reps: drill?.score ?? 0,
    which: Math.min(2, drill?.gym ?? 0),
  };
}

// The dance a battle dancer dances: one from their tier of the studio's book.
export const battleDance = (dancer: number): number =>
  dancer * 23 + ((dancer * 11 + 5) % 23);

// The dance each wrestler does in a taunt: the player's latest signature dance once they have one, a dance of their own otherwise.
export function dancesFor(
  fighters: readonly number[],
  road: RoadState | null,
): number[] {
  const signature = [...(road?.moves ?? [])]
    .reverse()
    .find((move) => (move & 3) === 3);
  return fighters.map((fighter, index) =>
    index === 0 && signature !== undefined
      ? signature >> 2
      : (fighter * 31) % danceCount,
  );
}

export function soundOf(code: number): EffectName | null {
  const what = Math.floor(code / 16);
  if (what === event.hit) return "hit";
  if (
    what === event.slam ||
    what === event.diveHit ||
    what === event.crash ||
    what === event.smash
  )
    return "slam";
  if (what === event.finisher) return "finisher";
  if (what === event.count1 || what === event.count2 || what === event.count3)
    return "count";
  if (what === event.bell) return "bell";
  if (what === event.kickout || what === event.taunt || what === event.danceOff)
    return "crowd";
  if (what === event.zap || what === event.short) return "zap";
  if (what === event.flow) return "power";
  if (what >= event.news && what < event.news + 16) return "news";
  if (what === event.used + item.green || what === event.used + item.coffin)
    return "finisher";
  if (what >= event.used && what < event.used + 6) return "power";
  if (what >= event.grabbed && what < event.grabbed + 6) return "pick";
  return null;
}
