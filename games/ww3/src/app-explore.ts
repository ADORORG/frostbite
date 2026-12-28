import { enterFront } from "./app-doors.ts";
import { questFor, type Quest } from "./app-goals.ts";
import type { AppOptions, Shared } from "./app-live.ts";
import { createCallOut, walkScene } from "./app-contender.ts";
import { createMetro } from "./app-metro.ts";
import { squaringUp } from "./app-brawl.ts";
import { homeOffer } from "./app-home.ts";
import { blingOn } from "./ui/road.ts";
import { createLift } from "./app-lift.ts";
import { createNews, questOf, weekBanner } from "./app-news.ts";
import { createLook } from "./app-look.ts";
import { createRoute, onMapTap } from "./app-route.ts";
import { homeOf, neighbourName, promptFor } from "./app-spots.ts";
import { noStick } from "./rules/constants.ts";
import { danceCount } from "./rules/road/dance.ts";
import { sleep } from "./rules/road/flow.ts";
import { phase, type RoadState } from "./rules/road/types.ts";
import type { Session } from "./session.ts";
import { counterCard, createOverlay } from "./ui/explore.ts";
import { chatter, questWords, tips, townWords } from "./ui/town-words.ts";
import { pick } from "./world/pick.ts";
import { doorAt, frontOf, rooms, spotAt } from "./world/street.ts";
import { undercity } from "./world/metro.ts";
import { courts } from "./world/town-map.ts";
import { arrive, createWalker, outside, riding, walk } from "./world/walker.ts";

// The town as a place to walk, for the Road's walking screens (the week's story, the stores, picking a gym): the stick walks the player
// about, the use button goes through the door or talks to the neighbour in front of them (going through a door makes the choice the Road
// records: see `app-doors.ts`), and the quest box lists the places worth going, numbered, with the way to the one being headed for
// glowing on the small map and on the ground. Walking itself decides nothing and is not recorded.

export interface Explorer {
  // Runs a frame if the Road is on a walking screen; false if it is not.
  frame(running: Session, road: RoadState, dt: number, time: number): boolean;
  // While a meditation is live: the player sitting in the park.
  sit(road: RoadState, time: number): void;
  use(): void;
  back(): void;
  // Names the quest again (G): where to go is the player's to find.
  go(): void;
  // Steps on or off the hoverboard (K).
  board(): void;
  // Dances where the player stands (L): their newest dance, or a groove of their own before they have learned one.
  dance(time: number): void;
  reset(): void;
}

const walking: readonly number[] = [phase.story, phase.shop, phase.gym];

export function createExplorer(options: AppOptions, shared: Shared): Explorer {
  const walker = createWalker();
  let session: Session | null = null;
  let road: RoadState | null = null;
  let week = 0;
  let pendingGym = -1;
  let talked = -1;
  let arrived = -99;
  let dancing: { id: number; started: number } | null = null;
  const route = createRoute();
  const view = createLook();
  const homeFront = (now: RoadState): number => frontOf("home", homeOf(now));
  const overlay = createOverlay(() => explorer.use());
  const news = createNews(overlay);
  const callOut = createCallOut(overlay, (choice) => choose(choice));
  // Tapping the small map heads for the door tapped, or wherever else on the island it was.
  onMapTap(overlay.map.root, walker, (point) => {
    if (road !== null) route.to(walker, point);
  });
  const choose = (choice: number): boolean =>
    session?.choose(choice).ok === true;
  const doors = {
    banner: overlay.banner,
    choose,
    climbing: news.climbing,
    offer: overlay.counter,
    pending: (gym: number) => {
      pendingGym = gym;
    },
    phaseNow: () => session?.road()?.phase,
    sparring: news.sparring,
    store: (which: number) => {
      shared.storeAt = which;
    },
    walker,
  };
  // The one quest showing now (the Underground counts once the player has been down, Hodl Park once they have sat there).
  const been = { rode: false, sat: false };
  const questNow = (now: RoadState): Quest => questFor(now, homeOf(now), been);
  const metro = createMetro(overlay, walker);
  const lift = createLift(walker);
  let clock = 0;
  // Out of a room: the start pad's door, a store's, or the station's stairs (in the Undercity, its own front; at any other stop, up into
  // the middle of that district's court, facing south).
  const leave = (): void => {
    if (walker.where === "home" && lift.inTower()) return lift.down(clock);
    if (walker.where === "under" && metro.stop() !== undercity) {
      const where = pick(courts, metro.stop());
      arrive(walker, "town", where.x, where.z, 0);
      overlay.banner(
        townWords.metro,
        `${townWords.arrivedAt} ${where.name}`,
        3,
      );
      return;
    }
    outside(
      walker,
      walker.where === "home" && road !== null
        ? homeFront(road)
        : walker.where === "under"
          ? frontOf("metro", 0)
          : frontOf("store", walker.store),
    );
  };
  const show = (
    now: RoadState,
    sitting: boolean,
    time: number,
    ride = -1,
    rise = -1,
  ): void => {
    const quest = questNow(now);
    if (walker.where === "under") been.rode = true;
    overlay.next(quest.label);
    const stroll = {
      board: riding(walker),
      ...(dancing === null ? {} : { dance: dancing }),
      look: view.now(),
      moving: walker.moving,
      tilt: view.tilt(),
      sitting,
      x: walker.x,
      yaw: walker.yaw,
      z: walker.z,
    };
    const lit = [quest.at];
    overlay.map.root.dataset["look"] = view.now().toFixed(3);
    overlay.map.draw(walker.where, walker.x, walker.z, walker.yaw, lit, time);
    const scene = walkScene(now, walker, stroll, arrived, lit);
    options.show?.set(
      rise >= 0
        ? { bling: blingOn(now), fighter: now.fighter, kind: "lift", rise }
        : ride >= 0 && scene.kind === "under"
          ? { ...scene, ride }
          : scene,
    );
  };
  const explorer: Explorer = {
    back() {
      overlay.counter(null);
    },
    board() {
      route.stop();
      walker.board = !walker.board;
    },
    dance(time) {
      const newest = road?.moves.at(-1);
      dancing = {
        id:
          newest === undefined
            ? (road?.fighter ?? 0) % danceCount
            : newest >> 2,
        started: time,
      };
    },
    frame(running, now, dt, time) {
      session = running;
      road = now;
      if (now.phase === phase.gym && pendingGym >= 0) {
        const gym = pendingGym;
        pendingGym = -1;
        if (choose(gym)) return false;
      }
      if (!walking.includes(now.phase)) return false;
      news.after(now);
      if (now.week !== week) {
        week = now.week;
        route.stop();
        outside(walker, homeFront(now));
        if (week === 1) arrived = time;
        weekBanner(overlay, now);
      }
      overlay.tick(dt);
      clock = time;
      const ride = metro.frame(time);
      const rise = lift.frame(time);
      if (ride < 0 && rise < 0 && !overlay.open() && !options.paused()) {
        const stick = options.hands.stick();
        if (stick !== noStick || walker.where !== "town") route.stop();
        if (!route.step(walker, dt)) walk(walker, stick, dt, view.now());
        view.follow(walker, dt, options.hands.turned());
        if (walker.moving) dancing = null;
        const room = walker.where === "town" ? null : rooms[walker.where];
        const out =
          walker.z >= (room?.maxZ ?? Infinity) - 0.01 &&
          walker.moving &&
          Math.cos(walker.yaw) > 0.5;
        if (out) leave();
      }
      const spot = spotAt(
        walker.where,
        walker.x,
        walker.z,
        walker.store,
        now.home,
      );
      if (spot?.kind !== "neighbour") talked = -1;
      else if (talked !== spot.at)
        overlay.say(
          `${neighbourName(now, spot.at)}: ${chatter[Math.max(0, now.week - 1)]?.[spot.at] ?? ""}`,
          4,
        );
      const offered = overlay.open() ? null : promptFor(spot, now);
      overlay.prompt(offered?.[0] ?? null, offered?.[1] ?? false);
      questOf(overlay, now);
      callOut.frame(now);
      shared.draw("explore", () => overlay.root);
      show(now, false, time, ride, rise);
      shared.mode = overlay.open() || ride >= 0 || rise >= 0 ? "off" : "walk";
      return true;
    },
    go() {
      if (road !== null)
        overlay.banner(questWords.title, questNow(road).label, 3);
    },
    reset() {
      dancing = null;
      news.reset();
      callOut.reset();
      route.stop();
      view.reset();
      been.rode = false;
      been.sat = false;
      walker.board = false;
      metro.reset();
      lift.reset();
      week = 0;
      pendingGym = -1;
      overlay.counter(null);
    },
    sit(now, time) {
      news.meditating();
      been.sat = true;
      const [x, z] = doorAt(frontOf("park", 0));
      arrive(walker, "town", x, z, Math.atan2(-x, -z));
      show(now, true, time);
    },
    use() {
      const now = road;
      if (now === null || overlay.open()) return;
      const spot = spotAt(
        walker.where,
        walker.x,
        walker.z,
        walker.store,
        now.home,
      );
      const offered = promptFor(spot, now);
      if (spot === null || offered === null || !offered[1]) return;
      options.sfx("pick");
      if (spot.kind === "front") return enterFront(doors, now, spot.at);
      if (spot.kind === "neighbour") {
        talked = spot.at;
        return overlay.say(
          `${neighbourName(now, spot.at)}: ${tips[spot.at] ?? ""}`,
          5,
        );
      }
      if (spot.kind === "tv") return overlay.say(townWords.tvLine, 4);
      if (spot.kind === "bed") return void choose(sleep);
      if (spot.kind === "exit") return leave();
      if (spot.kind === "train") return void metro.board(clock);
      if (spot.kind === "lift") return lift.up(clock);
      const latest = (): RoadState => session?.road() ?? now;
      if (homeOffer(spot, latest, overlay, news, choose)) return;
      if (spot.kind === "challenger")
        return overlay.counter(
          squaringUp(now, spot.venue, overlay, news, choose),
        );
      const order = (): void =>
        overlay.counter(
          counterCard(
            session?.road() ?? now,
            walker.store,
            (choice) => {
              choose(choice);
              order();
            },
            () => overlay.counter(null),
          ),
        );
      order();
    },
  };
  return explorer;
}
