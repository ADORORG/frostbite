import { Group, type PerspectiveCamera, type Scene, type Vector3 } from "three";

import { roster } from "../roster/index.ts";
import { createArena, type Arena } from "./arena/arena.ts";
import { createArrows } from "./arrows.ts";
import type { Act } from "./body/animate.ts";
import { createBroadcast } from "./broadcast.ts";
import { createRig, type Rig, type Shot } from "./camera.ts";
import { createCast, type Cast } from "./cast.ts";
import { planOf } from "./entrance.ts";
import { createEntranceView, type EntranceView } from "./entrance-view.ts";
import { createEffects, type Effects } from "./fx.ts";
import { fadeMood, landOn, type Mood } from "./landing.ts";
import { addLights } from "./lights.ts";
import { createMatchView, type MatchView } from "./match-view.ts";
import type { Quality } from "./quality.ts";
import type { Scene3, Show } from "./scene3.ts";
import { createFittingRoom } from "./real/fitting.ts";
import { createCredits } from "./scenes/credits.ts";
import { createGate, type Gate } from "./scenes/gate.ts";
import { createHome, type Home } from "./scenes/home.ts";
import { createTown, type Town } from "./scenes/town.ts";
import { createBoard } from "./board.ts";
import { createBrawlSet } from "./brawl-set.ts";
import { createBooth, speaksFirst, type Booth } from "./portrait.ts";
import { commutersIn } from "./commuters.ts";
import { gatheringAt } from "./gathering.ts";
import { createEnsemble } from "./people/crowd/ensemble.ts";
import { ringCentres } from "./arena/layout.ts";
import { placeTown } from "./outside.ts";
import { createStudioRoom } from "./scenes/dance-studio.ts";
import { createUnderground } from "./scenes/underground.ts";
import { createGym } from "./scenes/gym.ts";
import { awayFromArena, castOf, keyOf, keysOf } from "./cast-keys.ts";
import { gateWhite } from "./gate-shots.ts";
import { sparringAt } from "./scenes/sparring.ts";
import { hangShades } from "./shades.ts";
import { createStores, type Stores } from "./scenes/stores.ts";
import { soloShot, type Sets } from "./solos.ts";
import { createTape, type Tape } from "./vhs.ts";
import { createWarmer, roundsOf } from "./warm.ts";

// The show: every set and everyone in it, kept in step with what the page is doing, and the match itself with its feed on the screens.
export type { Scene3, Show } from "./scene3.ts";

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
  const arrows = createArrows();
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
    arrows.group,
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
  scene.add(...town.lamps);
  const sets: Sets = {
    credits,
    gate,
    gym,
    hand: () => cast.hand(showing.kind === "empty" ? "" : keyOf(showing)),
    home,
    stores,
    studio,
    town,
    under,
  };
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
  // (The people about indoors: commuters, and whoever gathers round a brawl.)
  const extras = createEnsemble(48, 0.045, quality.shadows > 0);
  const fitting = createFittingRoom();
  world.add(extras.group, fitting);
  const warmer = createWarmer(
    scene,
    camera,
    roundsOf(world, [gate.group, credits.group], fitting),
    quality.bloom ? quality.samples : 0,
    quality.shadows > 0 ? hangShades(fitting) : [],
  );
  let booth: Booth | null = null;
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
      // (Both through the opening and at the gate, so there are always as many lights: see `warm.ts`.)
      gate.group.visible = kind === "gate" || kind === "opening";
      credits.group.visible = gate.group.visible;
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
      arrows.show(now, time);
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
            if (wrestler === undefined || !cast.room(local, time)) return;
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
      fadeMood(mood, dt, gateWhite(now, time));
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
      arena.props.set(next.kind === "match" ? next.match.stip : 0);
      if (
        next.kind === "match"
          ? before.kind !== "match"
          : next.kind !== "entrance"
      )
        arena.screens.middle({ kind: "tape" });
      if (next.kind !== "entrance") lastCard = "";
      const cast2 = castOf(next);
      if (cast2 !== lastCast) {
        lastCast = cast2;
        cast.keep(keysOf(next));
      }
    },
    face(renderer, fighter, into) {
      booth ??= createBooth(quality, scene.environment);
      booth.take(renderer, fighter, into);
    },
    warm(renderer) {
      const early = showing.kind === "opening" || showing.kind === "gate";
      if (town.folk.ready() || warmer.step(renderer, early ? 5 : 2)) return;
      booth ??= createBooth(quality, scene.environment);
      if (early) booth.sit(renderer, speaksFirst);
    },
  };
}
