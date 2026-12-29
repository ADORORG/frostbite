import {
  Group,
  Mesh,
  OctahedronGeometry,
  type PointLight,
  TorusGeometry,
} from "three";

import { homes, type Home } from "../../rules/fighter-types.ts";
import { pick } from "../../world/pick.ts";
import {
  aroundCourt,
  court,
  courts,
  doorAt,
  frontAngle,
  frontOf,
  fronts,
  gateAlong,
} from "../../world/town-map.ts";
import { glow, ownClay } from "../clay.ts";
import { hourAt, daylightAt, letIn, type Daylight } from "../daylight.ts";
import type { Quality } from "../quality.ts";
import { createTownsfolk, type Townsfolk } from "../townsfolk.ts";
import { createTread, type Tread } from "../tread.ts";
import type { Tape } from "../vhs.ts";
import { createSpire, faceIn, neonSign } from "./architecture.ts";
import { createBillboards } from "./billboards.ts";
import { createCity } from "./city.ts";
import { studioFront } from "./dance-studio.ts";
import { gateFront, shuttlePad, tapeWall } from "./fronts.ts";
import { createGrass } from "./grass.ts";
import { createGreenery } from "./greenery.ts";
import { createWatch, partsOf, type Eye } from "./herd.ts";
import { createHoverPark } from "./hover-park.ts";
import { createLand, landPicture } from "./land.ts";
import { createMountain, type Mountain } from "./mountain.ts";
import { createPark } from "./nature.ts";
import {
  exchangeTower,
  foundryLofts,
  hypeStoop,
  stripMotel,
  undercityStairs,
  vaultBunker,
} from "./pads-city.ts";
import type { Pad } from "./pads-kit.ts";
import {
  badlandsRanch,
  fallsFarm,
  socialBench,
  swampShack,
  wildsCabin,
} from "./pads-land.ts";
import { harborHouseboat, isleHut } from "./pads-water.ts";
import { createSea } from "./sea.ts";
import { createShops } from "./shops.ts";
import { createSky } from "./sky.ts";
import { createSparring } from "./sparring.ts";
import { createStreetSet } from "./street-set.ts";
import { createTraffic } from "./traffic.ts";

// The island, all of it, as one place to explore at any hour: the land and the sea round it under a sky where the day goes by; the plaza
// and its tower in the middle, six avenues out to six districts, each a court with its shops, gyms and homes round it, and the city's
// streets, woods, beaches and fields between and beyond them (`src/world` says where everything is). A gold beacon stands over the doors
// that move the week on, and a gold ring on the player's own start pad.

export interface Town {
  readonly group: Group;
  // The light of the street lamps by the player (`street-set.ts`).
  readonly lamps: readonly PointLight[];
  // Which hometown is the player's (the rules' home number): its pad gets the gold ring.
  set(home: number): void;
  // Which fronts (by number in `fronts`) carry a beacon.
  light(lit: readonly number[]): void;
  // Where the player is: the grass grows round them, and the lamps near them light them.
  near(x: number, z: number): void;
  // What the camera takes in now, so only that is drawn.
  look(eye: Eye): void;
  // The penthouse elevator's cab, `rise` of the way up the spire.
  lift(rise: number): void;
  // The WAGMI mountain over the town, where the climbs happen.
  readonly mountain: Mountain;
  // The main event's posters, once the fight is made (the player and the top contender), or none.
  fight(pair: readonly [number, number] | null): void;
  update(time: number): void;
  // The light outdoors now, as last updated.
  day(): Daylight;
  // The people who live here (`townsfolk.ts`), and what the player's steps do to the ground.
  readonly folk: Townsfolk;
  readonly tread: Tread;
}

const pads: Readonly<Record<Home, () => Pad>> = {
  badlands: badlandsRanch,
  exchange: exchangeTower,
  falls: fallsFarm,
  foundry: foundryLofts,
  genesis: vaultBunker,
  harbor: harborHouseboat,
  hype: hypeStoop,
  isles: isleHut,
  social: socialBench,
  strip: stripMotel,
  swamp: swampShack,
  undercity: undercityStairs,
  wilds: wildsCabin,
};
export const districtHues = [
  "#c9b6ff",
  "#ff7ab0",
  "#7ff0e0",
  "#9fe870",
  "#f2c74a",
  "#3fb4e8",
] as const;

// Every front's own: its building or pad, its sign, and what moves in it.
function dressFronts(
  group: Group,
  tapes: readonly Tape[],
): { update(time: number): void }[] {
  const moving: { update(time: number): void }[] = [];
  fronts.forEach((front, at) => {
    const angle = frontAngle(at);
    if (front.kind === "home") {
      const pad = pads[pick(homes, front.which)]();
      const [px, pz] = aroundCourt(front.court, angle, court.face);
      pad.group.position.set(px, 0, pz);
      faceIn(pad.group, angle);
      group.add(pad.group);
      moving.push(pad);
      return;
    }
    const shop = front.kind === "store" || front.kind === "gym";
    const sign = neonSign(
      front.sign,
      at % 2 === 0 ? "#ff7ab0" : "#7ff0e0",
      shop ? 5 : 4.2,
    );
    const [sx, sz] = aroundCourt(front.court, angle, court.face - 0.12);
    sign.position.set(sx, front.kind === "park" ? 2.6 : shop ? 4.9 : 3.75, sz);
    faceIn(sign, angle);
    group.add(sign);
    if (front.kind === "park" && front.which === 1) group.add(createSparring());
    else if (front.kind === "park" && front.which === 2) {
      const park = createHoverPark();
      group.add(park.group);
      moving.push(park);
    } else if (front.kind === "park") group.add(createPark(at));
    else if (front.kind === "gym" && front.which === 3) {
      const studio = studioFront(at, ownClay("#4a1f3a", { prints: 0.06 }));
      group.add(studio.group);
      moving.push(studio);
    } else if (front.kind === "trail" || front.kind === "metro") {
      const down = front.kind === "metro";
      group.add(gateFront(at, down ? "#3fb4e8" : "#f2c74a", down));
    } else if (front.kind === "shuttle") {
      const pad = shuttlePad(at);
      group.add(pad.group);
      moving.push(pad);
    } else if (front.kind === "store" && front.which === 3)
      group.add(tapeWall(at, tapes));
  });
  // Each district's name, both ways on the gate over the way in.
  courts.forEach((one, at) => {
    for (const side of [-1, 1]) {
      const name = neonSign(one.name, pick(districtHues, at), 5.6);
      const along = gateAlong + side * 0.17;
      name.position.set(
        Math.cos(one.angle) * along,
        5.22,
        Math.sin(one.angle) * along,
      );
      faceIn(name, one.angle);
      if (side > 0) name.rotation.y += Math.PI;
      group.add(name);
    }
  });
  return moving;
}

export function createTown(tapes: readonly Tape[], quality: Quality): Town {
  const group = new Group();
  group.name = "town";
  const land = landPicture();
  const sky = createSky();
  const spire = createSpire();
  const traffic = createTraffic();
  const mountain = createMountain();
  const billboards = createBillboards();
  const folk = createTownsfolk(quality);
  const tread = createTread();
  const city = createCity();
  const street = createStreetSet();
  const greenery = createGreenery(quality.amount);
  const grass = createGrass(land, Math.round(24_000 * quality.amount ** 1.5));
  group.add(
    sky,
    createLand(),
    createSea(land),
    city.mesh,
    createShops(city.paint),
    street.group,
    greenery.group,
    grass.mesh,
    mountain.group,
    billboards.group,
    folk.group,
    tread.group,
    spire.group,
    traffic.group,
  );
  const standing = group.children.length;
  const moving = [spire, traffic, ...dressFronts(group, tapes)];
  const watch = createWatch([
    ...greenery.herds,
    ...street.herds,
    partsOf(group.children.slice(standing)),
  ]);
  const beacons = fronts.map((_, at) => {
    const [bx, bz] = doorAt(at);
    const beacon = new Mesh(new OctahedronGeometry(0.32), glow("#f2c74a", 3));
    beacon.position.set(bx, 3.4, bz);
    beacon.visible = false;
    group.add(beacon);
    return beacon;
  });
  const mine = new Mesh(
    new TorusGeometry(1.3, 0.09, 8, 40),
    glow("#f2c74a", 2.4),
  );
  mine.rotation.x = -Math.PI / 2;
  mine.position.y = 0.12;
  group.add(mine);
  const at = { x: 0, z: 0 };
  let day = daylightAt(hourAt(0));
  return {
    day: () => day,
    fight: billboards.show,
    folk,
    group,
    lamps: street.lamps,
    lift: spire.lift,
    look: watch.look,
    light(lit) {
      beacons.forEach((beacon, index) => {
        beacon.visible = lit.includes(index);
      });
    },
    mountain,
    near(x, z) {
      at.x = x;
      at.z = z;
      grass.near(x, z);
    },
    tread,
    set(home) {
      const [x, z] = doorAt(frontOf("home", home));
      mine.position.x = x;
      mine.position.z = z;
    },
    update(time) {
      day = daylightAt(hourAt(time));
      letIn(day, time);
      for (const part of moving) part.update(time);
      street.update(time, at.x, at.z, group.position);
      beacons.forEach((beacon, index) => {
        beacon.position.y = 3.4 + Math.sin(time * 3 + index) * 0.18;
        beacon.rotation.y = time * 2;
      });
      mine.scale.setScalar(1 + Math.sin(time * 3) * 0.08);
    },
  };
}
