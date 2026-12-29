import { createSlowMo } from "./app-slowmo.ts";
import { battleGym } from "./rules/road/battle.ts";
import { classGym, runwayGym } from "./rules/road/practice.ts";
import { createExplorer, type Explorer } from "./app-explore.ts";
import { cpuBling, dancesFor, roadScene, soundOf } from "./app-scene.ts";
import type { EffectName } from "./audio.ts";
import type { Hands } from "./controls.ts";
import { roster } from "./roster/index.ts";
import { noStick } from "./rules/constants.ts";
import { studio } from "./rules/road/dance.ts";
import { type Drill, phase, type RoadState } from "./rules/road/types.ts";
import type { Cabinet, Session } from "./session.ts";
import type { Hud } from "./ui/hud.ts";
import { drillPresses, matchPresses, type Presses } from "./ui/presses.ts";
import { beltsOn, blingOn, roadCard } from "./ui/road.ts";
import { lengthOf, planOf } from "./view/entrance.ts";
import type { Picture } from "./view/scene3.ts";

// A run while it goes: the entrance before each match, the match or drill ticked thirty times a second while not paused (its events
// landed on the show, called out on the HUD and heard), and between them the Road's cards and its places. The screens around a run
// are the app's (`app.ts`).

export interface AppOptions {
  readonly ui: HTMLElement;
  readonly hud: Hud;
  readonly show: Picture | null;
  readonly hands: Hands;
  readonly paused: () => boolean;
  readonly startRun: (
    cabinet: Cabinet,
  ) => Promise<{ readonly seed: number; readonly runId: string | null }>;
  readonly finishRun: (session: Session, runId: string | null) => Promise<void>;
  readonly sfx: (name: EffectName) => void;
  readonly music: (fighter: number | null) => void;
  readonly earned: (id: string) => void;
  readonly bling: (fighter: number) => number;
  readonly legends: () => boolean;
  readonly random: () => number;
  // The Road as it stands each frame (null outside one), for the $DUN receipts; and whether a match or drill is live.
  readonly money: (road: RoadState | null, time: number, live: boolean) => void;
  // What the on-screen controls are for right now.
  readonly controls: (mode: Shared["mode"], presses: Presses | null) => void;
  // Draws a wrestler's face onto a square of canvas, for the speaking box.
  readonly face: (fighter: number, into: HTMLCanvasElement) => void;
}

export type Screen =
  | "waiting"
  | "opening"
  | "title"
  | "pick"
  | "gate"
  | "fate"
  | "setup"
  | "run"
  | "entrance"
  | "over";

// What the app and its run share: the screen, the run, and the clocks of the entrance and the drill.
export interface Shared {
  screen: Screen;
  session: Session | null;
  runId: string | null;
  acc: number;
  // How fast the match runs now (1 at full speed; slower in a pin).
  pace: number;
  entranceEnds: number;
  lessonAt: number;
  // The high street's store on show (the Drip Shop first).
  storeAt: number;
  // What the on-screen controls are for this frame: nothing, a fight (or a drill), or walking.
  mode: "off" | "fight" | "walk";
  // And what each does this frame (`ui/presses.ts`).
  presses: Presses | null;
  readonly draw: (key: string, build: () => HTMLElement | null) => void;
}

export function createRunner(
  options: AppOptions,
  shared: Shared,
): {
  readonly start: () => void;
  readonly frame: (running: Session, dt: number, time: number) => void;
  readonly explorer: Explorer;
  // A button pressed in the match, at the pace it runs (`app-slowmo.ts`).
  readonly press: (button: number) => void;
} {
  const { hud, show } = options;
  let lastStick = noStick;
  let entranceFor = -1;
  let walkMoves = -1;
  let reps = -1;
  // A gym drill's reps: the moment of each, for the lift, the strike or the bag's swing.
  const repped = (drill: Drill, time: number): void => {
    if (drill.tick <= 1) reps = 0;
    if (drill.score === reps) return;
    reps = drill.score;
    shared.lessonAt = time;
  };
  // The walkout's beat: the music starts as it opens, and each move that scores is heard and seen.
  const walkedOut = (drill: Drill, fighter: number, time: number): void => {
    if (drill.tick <= 1 && walkMoves !== 0) {
      walkMoves = 0;
      shared.lessonAt = time - 9;
      options.music(fighter);
    }
    if (drill.code.length === walkMoves) return;
    walkMoves = drill.code.length;
    shared.lessonAt = time;
    options.sfx("pick");
  };
  let matchesSeen = 0;
  const explorer = createExplorer(options, shared);
  const slowmo = createSlowMo();
  const live = (dt: number, time: number): void => {
    const running = shared.session;
    if (running === null || options.paused()) return;
    shared.pace = slowmo.pace(running.match(), time);
    shared.acc = Math.min(shared.acc + dt * 30 * shared.pace, 6);
    while (shared.acc >= 1) {
      shared.acc -= 1;
      const stick = options.hands.stick();
      if (stick !== lastStick) {
        running.stick(stick);
        lastStick = stick;
      }
      running.tick();
      const match = running.match();
      if (match !== null && match.events.length > 0) {
        slowmo.saw(match.events, time);
        show?.land(match.events, match);
        hud.callout(match.events, match);
        for (const code of match.events) {
          const sound = soundOf(code);
          if (sound !== null) options.sfx(sound);
        }
      }
      if (!running.live()) break;
    }
  };
  const frame = (running: Session, dt: number, time: number): void => {
    shared.pace = 1;
    const road = running.road();
    const match = running.match();
    // A spar at the Sparring Grounds starts straight away, with no entrance.
    const sparring = road?.sparring === true;
    // An exhibition match opens on its entrance; on the Road the player walks themselves out instead.
    if (
      match !== null &&
      running.live() &&
      entranceFor !== matchesSeen &&
      road === null
    ) {
      entranceFor = matchesSeen;
      const me = match.wrestlers[0]?.fighter ?? 0;
      const belts = road === null ? 0 : beltsOn(road);
      const wrestler = roster[me];
      shared.entranceEnds =
        time + (wrestler === undefined ? 4 : lengthOf(planOf(wrestler, belts)));
      shared.screen = "entrance";
      show?.set({
        belts,
        bling: road !== null ? blingOn(road) : options.bling(me),
        fighter: me,
        kind: "entrance",
        started: time,
      });
      options.music(me);
      return;
    }
    if (running.live()) {
      shared.mode = "fight";
      live(dt, time);
      const now = running.match();
      if (now !== null) {
        hud.match(now);
        shared.presses = matchPresses(now);
        const fighters = now.wrestlers.map((w) => w.fighter);
        show?.set({
          blings: now.wrestlers.map((w, index) =>
            index === 0
              ? road !== null
                ? blingOn(road)
                : options.bling(w.fighter)
              : cpuBling(w.fighter),
          ),
          dances: dancesFor(fighters, road),
          kind: "match",
          match: now,
          // Before the main event is made, the Road's matches are at the outdoor rings: the arena is for the main event.
          outdoors: sparring || road?.contender === 0,
        });
        if (now.over) matchesSeen += 1;
      } else if (road?.drill !== null && road?.drill !== undefined) {
        const drill = road.drill;
        hud.drill(drill, drill.gym, road.fighter, road.surge);
        shared.presses = drillPresses(drill, road.surge);
        if (road.phase === phase.walkout || drill.gym === runwayGym)
          walkedOut(drill, road.fighter, time);
        else if (
          drill.gym === studio ||
          drill.gym === classGym ||
          drill.gym === battleGym
        ) {
          if (drill.tick <= 1) shared.lessonAt = time;
        } else repped(drill, time);
        if (road.phase === phase.meditate) explorer.sit(road, time);
        else show?.set(roadScene(road, shared.lessonAt, shared.storeAt));
      }
      shared.draw("live", () => null);
      return;
    }
    hud.clear();
    if (running.ended()) {
      shared.screen = "over";
      void options.finishRun(running, shared.runId);
      options.music(null);
    } else if (road !== null) {
      if (explorer.frame(running, road, dt, time)) return;
      if (road.phase === phase.select) shared.draw("road-select", () => null);
      else
        shared.draw(
          `road-${String(road.phase)}-${String(road.week)}-${String(road.tick)}-${String(road.ledger.length)}-${String(shared.storeAt)}`,
          () =>
            roadCard(road, {
              choose: (choice) => void running.choose(choice),
              store: shared.storeAt,
              visit: (store) => {
                shared.storeAt = store;
                options.sfx("pick");
              },
            }),
        );
      show?.set(roadScene(road, shared.lessonAt, shared.storeAt));
    } else if (running.match()?.over === true) {
      running.finish();
      shared.screen = "over";
      void options.finishRun(running, shared.runId);
      options.music(null);
    }
  };
  return {
    explorer,
    frame,
    press: (button) => {
      if (slowmo.press()) shared.session?.press(button);
    },
    start: () => {
      matchesSeen = 0;
      explorer.reset();
    },
  };
}
