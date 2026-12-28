import {
  Group,
  type PerspectiveCamera,
  type Scene,
  type Vector3,
  type WebGLRenderer,
} from "three";

import { roster } from "../roster/index.ts";
import type { MatchState } from "../rules/match/types.ts";
import { createArena, type Arena } from "./arena/arena.ts";
import type { Act } from "./body/animate.ts";
import { createBroadcast } from "./broadcast.ts";
import { createRig, type Rig, type Shot } from "./camera.ts";
import { createCast, type Cast } from "./cast.ts";
import { planOf } from "./entrance.ts";
import { createEntranceView, type EntranceView } from "./entrance-view.ts";
import { createEffects, type Effects } from "./fx.ts";
import { landOn, type Mood } from "./landing.ts";
import { addLights } from "./lights.ts";
import { createMatchView, type MatchView } from "./match-view.ts";
import type { Quality } from "./quality.ts";
import type { Scene3 } from "./scene3.ts";
import { createCredits } from "./scenes/credits.ts";
import { createGate, type Gate } from "./scenes/gate.ts";
import { createHome, type Home } from "./scenes/home.ts";
import { createTown, type Town } from "./scenes/town.ts";
import { createBoard } from "./board.ts";
import { createBrawlSet } from "./brawl-set.ts";
import { commutersIn } from "./commuters.ts";
import { gatheringAt } from "./gathering.ts";
import { createEnsemble } from "./people/crowd/ensemble.ts";
import { ringCentres } from "./arena/layout.ts";
import { placeTown } from "./outside.ts";
import { createStudioRoom } from "./scenes/dance-studio.ts";
import { createUnderground } from "./scenes/underground.ts";
import { createGym } from "./scenes/gym.ts";
import { awayFromArena, castOf, keyOf } from "./cast-keys.ts";
import { gateWhite } from "./gate-shots.ts";
import { sparringAt } from "./scenes/sparring.ts";
import { createStores, type Stores } from "./scenes/stores.ts";
import { localsOf, soloShot, type Sets } from "./solos.ts";
import { createTape, type Tape } from "./vhs.ts";

// The show: every set and everyone in it, kept in step with what the page is doing: the Fate Gate, the town and its places, the gym,
// the stores, the homes, the entrances and walkouts, and the match itself with the feed on the big screens.

export type { Scene3 } from "./scene3.ts";

export interface Show {
  set(next: Scene3): void;
  // Moves everything on: `frac` is how far between the match's last tick and the next this frame falls.
  frame(dt: number, time: number, frac: number): void;
  // The last tick's events (as the rules code them), to land.
  land(events: readonly number[], match: MatchState): void;
  // How bright a flash the frame should carry, 0 to 1, and its colour.
  flash(): readonly [number, readonly [number, number, number]];
  // How hard the fourth wall is cracked right now, 0 to 1.
  crack(): number;
  // Draws the live picture for the big middle screen, before the frame.
  prerender(renderer: WebGLRenderer): void;
}

export function createShow(
  scene: Scene,
  camera: PerspectiveCamera,
  quality: Quality,
): Show {
  const lights = addLights(scene, quality);
  const world = new Group();
  scene.add(world);
  const tapes: Tape[] = [0, 1, 2].map((which) => createTape(which));
  const arena: Arena = createArena(quality, tapes);
  const gate: Gate = createGate();
  const credits = createCredits(quality);
  const home: Home = createHome(tapes);
  const town: Town = createTown(tapes, quality);
  const stores: Stores = createStores(tapes);
  const board = createBoard();
  const studio = createStudioRoom();
  const under = createUnderground(tapes);
  const gym = createGym();
  // The steel cage, the ladder and the power-ups on the floor stand in the world itself, so they are there at the outdoor rings too.
  world.add(
    arena.group,
    arena.props.group,
    arena.pickups.group,
    gate.group,
    credits.group,
    home.group,
    town.group,
    stores.group,
    studio.group,
    under.group,
    gym.group,
    board.group,
  );
  const effects: Effects = createEffects(world);
  const rig: Rig = createRig(camera);
  const cast: Cast = createCast(world, quality, camera.position);
  const matchView: MatchView = createMatchView(world, cast);
  const entrance: EntranceView = createEntranceView(world, cast, effects);
  const mood: Mood = {
    cracked: -9,
    finisherAt: null,
    finisherLeft: 0,
    flashColour: [1, 1, 1],
    flashLeft: 0,
    heat: 0.2,
  };
  const broadcast = createBroadcast(scene, arena.screens);
  const sets: Sets = { credits, gate, gym, home, stores, studio, town, under };
  // A spar is wrestled in the Sparring Grounds: the town moves under the match so the grounds' rings sit where the arena's do.
  const [sparX, sparZ] = sparringAt();
  let showing: Scene3 = { kind: "empty" };
  let clock = 0;
  let around: readonly Vector3[] = [];
  const solo = (
    key: string,
    fighter: number,
    bling: number,
    act: Act,
    x: number,
    z: number,
    dt: number,
    turn = 0,
    yaw: number | null = null,
  ): void => {
    const wrestler = roster[fighter];
    if (wrestler !== undefined)
      cast.place(key, wrestler, bling, act, x, z, dt, clock, turn, yaw);
  };
  const brawlSet = createBrawlSet(world, under, stores);
  // The people about indoors: commuters, and whoever gathers round a brawl.
  const extras = createEnsemble(48, 0.045, quality.shadows > 0);
  world.add(extras.group);
  let lastCast = "";
  let lastCard = "";
  return {
    crack() {
      const since = clock - mood.cracked;
      return since < 0 || since > 2.2 ? 0 : 1 - since / 2.2;
    },
    flash() {
      return [Math.max(0, mood.flashLeft), mood.flashColour];
    },
    frame(dt, time, frac) {
      clock = time;
      let shot: Shot = { kind: "ring" };
      const now = showing;
      const { kind } = now;
      // A brawl is fought in the place it broke out (`brawl-set.ts`), not at the outdoor rings or in the arena.
      const brawl = now.kind === "match" && now.match.venue > 0;
      const outdoors =
        (now.kind === "match" || now.kind === "walkout") &&
        now.outdoors === true &&
        !brawl;
      arena.group.visible = !outdoors && !brawl && !awayFromArena.has(kind);
      gate.group.visible = kind === "gate";
      credits.group.visible = kind === "opening";
      home.group.visible = kind === "home";
      stores.group.visible = kind === "store";
      studio.group.visible = kind === "studio";
      under.group.visible = kind === "under";
      gym.group.visible = kind === "gym";
      brawlSet.frame(now.kind === "match" ? now.match : null, time);
      extras.show(
        now.kind === "match"
          ? gatheringAt(now.match, ringCentres[0] ?? [0, 0], mood.heat, time)
          : commutersIn(now, time),
        time,
      );
      const spar = [sparX, sparZ] as const;
      placeTown(town, lights, now, kind, outdoors, spar, camera, dt, time);
      board.update(now, time);
      for (const tape of tapes) tape.update(dt);
      if (kind !== "entrance") entrance.hide();
      if (
        now.kind !== "empty" &&
        now.kind !== "entrance" &&
        now.kind !== "match"
      ) {
        const key = keyOf(now);
        shot = soloShot(
          now,
          sets,
          (act, x, z, turn, yaw) => {
            if (now.kind !== "opening")
              solo(key, now.fighter, now.bling, act, x, z, dt, turn, yaw);
          },
          (local, fighter, act, x, z, yaw) => {
            const wrestler = roster[fighter];
            if (wrestler === undefined) return;
            const actor = cast.actor(local, wrestler, (fighter * 3) % 5);
            actor.yaw = yaw;
            cast.move(actor, act, x, z, null, dt, time);
          },
          time,
        );
      } else if (now.kind === "entrance") {
        const wrestler = roster[now.fighter];
        if (wrestler !== undefined) {
          const played = entrance.frame(
            wrestler,
            now.bling,
            planOf(wrestler, now.belts),
            time - now.started,
            dt,
            time,
          );
          shot = played.shot;
          mood.heat = Math.max(mood.heat, played.heat);
          if (played.grab && clock - mood.cracked > 3) mood.cracked = time;
          if (lastCard !== wrestler.name) {
            lastCard = wrestler.name;
            arena.screens.middle({
              colours: [wrestler.look.colours[0], wrestler.look.colours[2]],
              kind: "card",
              line: wrestler.nick,
              title: wrestler.name,
            });
          }
        }
      } else if (now.kind === "match") {
        const posed = matchView.frame(
          now.match,
          now.blings,
          now.dances,
          frac,
          dt,
          time,
          mood.heat,
        );
        around = posed.around;
        if (posed.takedown !== null) shot = posed.takedown;
        else if (mood.finisherLeft > 0 && mood.finisherAt !== null)
          shot = { at: mood.finisherAt, kind: "finisher" };
      }
      mood.finisherLeft -= dt;
      mood.flashLeft -= dt * 2.5;
      const white = gateWhite(now, time);
      if (white > 0) {
        mood.flashColour = [1, 1, 1];
        mood.flashLeft = Math.max(mood.flashLeft, white);
      }
      mood.heat = Math.max(0.15, mood.heat - dt * 0.08);
      arena.update(
        dt,
        time,
        now.kind === "match" ? now.match : null,
        mood.heat,
      );
      effects.update(dt, camera);
      rig.frame(dt, shot, now.kind === "match" ? around : [], time);
    },
    land(events, match) {
      for (const code of events) {
        matchView.land(code, match, clock);
        landOn(code, match, { arena, effects, mood, rig, tapes });
      }
    },
    prerender(renderer) {
      if (showing.kind === "match" && quality.amount >= 0.5)
        broadcast.render(renderer, around);
    },
    set(next) {
      const before = showing;
      showing = next;
      const keys = new Set<string>();
      if (next.kind === "match") {
        next.match.wrestlers.forEach((w, index) =>
          keys.add(`match:${String(index)}:${String(w.fighter)}`),
        );
        keys.add("referee");
        if (next.match.venue === 0)
          for (const key of ["announcer:0", "announcer:1"]) keys.add(key);
        if (before.kind !== "match") arena.screens.middle({ kind: "tape" });
        arena.props.set(next.match.stip);
      } else {
        arena.props.set(0);
        if (next.kind === "entrance")
          keys.add(`entrance:${String(next.fighter)}`);
        else if (next.kind !== "empty") {
          keys.add(keyOf(next));
          for (const [key] of localsOf(next)) keys.add(key);
        }
        if (next.kind !== "entrance") arena.screens.middle({ kind: "tape" });
      }
      if (next.kind !== "entrance") lastCard = "";
      const cast2 = castOf(next);
      if (cast2 !== lastCast) {
        lastCast = cast2;
        cast.keep(keys);
      }
    },
  };
}
