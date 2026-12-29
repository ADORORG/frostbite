import { Group, Vector3 } from "three";

import { zoneIds } from "../rules/constants.ts";
import { stepOf } from "../rules/moment.ts";
import { createBeacons } from "./beacons.ts";
import { createGuiding } from "./guiding.ts";
import { buildLiving } from "./living.ts";
import { drawingOf } from "./acting.ts";
import { smooth } from "./body/profile.ts";
import { buildEffects } from "./fx.ts";
import { buildHolograms } from "./world/holograms.ts";
import { buildSky } from "./sky.ts";
import { buildShelves } from "./world/books.ts";
import { buildFurniture } from "./world/furniture.ts";
import { shadeOnlyBig } from "./world/fuse.ts";
import { buildGathered } from "./world/gather.ts";
import { buildGreys } from "./world/greys.ts";
import { buildHouse } from "./world/house.ts";
import { buildAncestors } from "./world/ancestors.ts";
import { buildCreations } from "./world/creations.ts";
import { buildCrowd } from "./world/crowd.ts";
import { beatsPerSecond, buildStage } from "./world/stage.ts";
import { buildCoil } from "./world/coil.ts";
import { buildGarden } from "./world/garden.ts";
import { buildMeadow, groundAt } from "./world/meadow.ts";
import { clock } from "./matter.ts";
import { createRooms } from "./world/rooms.ts";
import { buildBurrow, healedAt } from "./world/burrow.ts";
import { buildCar } from "./world/car.ts";
import { buildSerpent } from "./world/serpent.ts";
import { risingLasts } from "./world/snake/rising.ts";
import { buildSparky } from "./world/sparky.ts";
import { buildSwing } from "./world/swing.ts";
import { buildThings } from "./world/things.ts";
import { buildWonders } from "./world/wonders.ts";
import { flareOf } from "./farewell.ts";
import { buildTree } from "./world/tree.ts";
import type { World } from "./world-frame.ts";

// Everything in the world but the family: the house and its furniture and things, the meadow and its swing, the ancestor tree, the grey
// ones, the giant snake on the hill, Sparky, what there is to gather, and the gold line-work of the magic. Each room's colour eases toward what the rules
// say; the tree is lit as the whole house is; a ring of gold spreads from each healing, finding and lighting.
const flourishes = new Set([
  "found",
  "healed",
  "jackets",
  "level",
  "lit",
  "mirror",
  "power",
  "sparky",
  "thread",
]);

// `amount` is how much of the small things to grow (0.3 to 1), `lights` whether lamps give real light, and `glass` how fine the
// pictures in the looking glasses and the pond are, in pixels.
export function buildWorld(
  amount: number,
  lights: boolean,
  glass = 256,
  detail = 2,
): World {
  const group = new Group();
  const rooms = createRooms();
  const house = buildHouse(rooms, amount);
  const furniture = buildFurniture(rooms, lights);
  const things = buildThings(rooms, lights);
  const meadow = buildMeadow(rooms.tones.meadow, amount, detail);
  const tree = buildTree();
  tree.group.position.set(0, 0, 6);
  const greys = buildGreys();
  const serpent = buildSerpent(detail > 0);
  const burrow = buildBurrow(rooms.tones.meadow, detail > 0);
  const car = buildCar(rooms.tones.meadow);
  const sparky = buildSparky(lights);
  const gathered = buildGathered(glass);
  const effects = buildEffects();
  const holograms = buildHolograms();
  const made = buildCreations();
  const shelves = buildShelves(rooms, detail);
  const wonders = buildWonders(rooms);
  const guiding = createGuiding();
  const beacons = createBeacons();
  const living = buildLiving(rooms, amount, lights, detail > 0);
  const garden = buildGarden(rooms.tones.meadow);
  const coil = buildCoil();
  const ancestors = buildAncestors(detail > 0);
  const stage = buildStage(rooms.tones.meadow);
  const crowd = buildCrowd(detail > 0);
  const swing = buildSwing(rooms.tones.meadow, amount);
  const sky = buildSky();
  group.add(sky.mesh);
  for (const part of [house, furniture, things, gathered, shelves, wonders])
    shadeOnlyBig(part.group);
  for (const part of [
    house,
    furniture,
    things,
    meadow,
    tree,
    greys,
    serpent,
    burrow,
    car,
    sparky,
    gathered,
    effects,
    holograms,
    made,
    shelves,
    wonders,
    garden,
    coil,
    ancestors,
    stage,
    crowd,
    swing,
    living,
  ])
    group.add(part.group);
  const snake = serpent.face;
  const lamp = new Vector3(2.05, 1.3, 11.8);
  let warmth = 0;
  let heard = -1;
  let risen: number | null = null;
  let gold = 0;
  return {
    group,
    snake,
    shaking: living.shaking,
    sounds: () => [...living.sounds(), ...furniture.sounds()],
    update(frame) {
      const { state, time, dt } = frame;
      rooms.ease(state.colour, dt);
      const mean =
        state.colour.reduce((sum, one) => sum + one, 0) /
        Math.max(1, zoneIds.length);
      warmth +=
        ((state.cause === "lit" ? 1 : mean / 100) - warmth) *
        (1 - Math.exp(-1.5 * dt));
      sky.update(warmth, time);
      furniture.update(state, time, dt);
      things.update(
        state,
        time,
        dt,
        [frame.lead, ...(frame.others ?? [])].flatMap((one) =>
          one === null ? [] : [one.at],
        ),
      );
      clock.value = time;
      beacons.update(state, dt);
      living.update({
        camera: frame.camera ?? null,
        dt,
        feet:
          frame.lead === null || state.ended
            ? []
            : [frame.lead, ...(frame.others ?? [])],
        state,
        time,
      });
      swing.update(frame.swing ?? 0);
      // Never quite lit until the snake is healed: its third strand lights fully only then, at home.
      tree.update(
        state.cause === "lit"
          ? 1
          : Math.min(0.75, Math.max(0, (mean - 8) / 92)),
        time,
        dt,
        flareOf(frame.ending),
      );
      const vision = state.tick < state.visionUntil;
      greys.update(state, vision, time, dt);
      gathered.update(state, vision, time);
      // The snake moves under the meadow, and rests under its mound on the hill, until the finale begins; then it wakes and rises, warms to gold through it, and lets its figures go
      // when the tree is lit.
      const finale = state.moment?.kind === "finale";
      const steps =
        finale && state.moment !== null ? state.moment.step / 11 : 0;
      // It comes up out of its hill as the finale begins, and is seen whole for the first time; the film of it keeps its own time.
      if (!finale && state.cause !== "lit") risen = null;
      else
        risen =
          frame.told?.rising ??
          (risen === null ? (finale ? 0 : risingLasts) : risen + dt);
      gold +=
        ((state.cause === "lit" ? 1 : steps) - gold) *
        (1 - Math.exp(-1.2 * dt));
      const ending = frame.ending;
      serpent.update({
        eye: frame.camera ?? null,
        gaze:
          frame.lead === null
            ? null
            : frame.lead.at.clone().setY(frame.lead.at.y + frame.lead.height),
        gold,
        release:
          frame.told?.letting ?? (ending.kind === "lit" ? ending.since : 0),
        risen,
        time,
        vision,
      });
      const up = risen === null ? 0 : smooth(0.6, 2.2, risen);
      const healed = ending.kind === "lit" ? healedAt(ending.since) : 0;
      burrow.update(
        !finale && state.cause === null,
        up,
        time,
        vision,
        healed,
        frame.camera ?? null,
      );
      // The ones it let go come home to the tree, and greet the family; and then the show, with them all round the stage.
      const lit = ending.kind === "lit" ? ending.since : null;
      ancestors.update(frame.told?.home ?? lit, time);
      stage.update(lit, time, frame.marked ?? null);
      house.update(state.x / 1000, state.z / 1000, dt);
      const ride = frame.car ?? null;
      car.update(ride, ride === null ? 0 : groundAt(ride.x, ride.z), time);
      crowd.update(lit, (time * beatsPerSecond) % 1);
      // A lead gone grey is taken gently into a coil of grey figures.
      coil.update(
        ending.kind === "grey" ? (frame.lead?.at ?? null) : null,
        ending.since,
        time,
      );
      garden.update(state, time);
      made.update(state, time);
      // Sparky: forged ring by ring at the lamp, then with the lead (guiding.ts), who follows the way he shows.
      const forging = state.moment?.kind === "forge" ? state.moment.step : 0;
      const lead = frame.lead;
      const tugging = frame.tugging === true;
      const { route, sparky: spot } = guiding.update({
        camera: frame.camera ?? null,
        lead,
        state,
        time,
        tugging,
        vision,
      });
      // Held in the hug, his light is turned down, so it lights the hands that hold him and not the faces above.
      sparky.update(
        frame.told?.rings ?? (state.sparky ? 3 : forging),
        state.sparky ? (frame.sparkyAt ?? spot ?? lamp) : lamp,
        frame.sparkyAt === null ? state.spark / 100 : 0,
        time,
        dt,
      );
      shelves.update(frame.taken ?? null);
      wonders.update(time);
      const tracing = stepOf(state)?.kind === "beat";
      effects.update(
        frame.hands,
        tracing,
        route,
        {
          arrows:
            tugging && lead !== null && frame.camera != null
              ? {
                  camera: frame.camera,
                  lead,
                  ...(frame.looking === undefined
                    ? {}
                    : { looking: frame.looking }),
                }
              : null,
          thread: vision,
        },
        1 - (state.colour[zoneIds.indexOf("office")] ?? 0) / 100,
        time,
        dt,
      );
      holograms.update(
        drawingOf(state),
        lead === null ? null : { ...lead, hands: frame.hands },
        time,
        dt,
      );
      const news = state.news;
      if (news !== null && news.tick !== heard) {
        heard = news.tick;
        if (flourishes.has(news.kind) && lead !== null)
          effects.burst(lead.at.clone(), news.kind === "lit" ? 6 : 2);
      }
    },
    get warmth() {
      return warmth;
    },
  };
}
