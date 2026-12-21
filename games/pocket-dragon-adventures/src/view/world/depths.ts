import { Group, Vector3 } from "three";

import { spawn } from "../../rules/level.ts";
import { type Shaft, buildShafts, lightShaft } from "../fx/shafts.ts";
import type { Quality } from "../stage.ts";
import { type Codex, createCodex } from "./codex.ts";
import { type Collapse, createCollapse } from "./collapse.ts";
import { buildFireRun, type FireRun } from "./fire-run.ts";
import { buildGates, type Gates } from "./gates.ts";
import { buildGreenery, type Greenery } from "./greenery.ts";
import { buildHalls } from "./halls.ts";
import { createKit, type Kit } from "./kit.ts";
import { buildOutside, type Outside } from "./outside.ts";
import { buildProps, type Props } from "./props.ts";
import { buildShrine, type Shrine } from "./shrine.ts";
import { floorSurfacing, wallSurfacing } from "./stone.ts";
import { buildTorches, type Torches } from "./torches.ts";
import { buildTerrain } from "./terrain.ts";
import { createTremor, type Tremor } from "./tremor.ts";

// The whole of the Forgotten Depths, made once: the halls and corridors of carved stone, their furniture (braziers, rune stones, egg
// pedestals, pillars, shards and potions), the shrine and its nest, the gates and laser runes, the Fire Run, the torches, the green that
// has crept in, the shafts of daylight, the collapse, the way out onto the savanna and the beam of light the dragon arrives in; the
// holographic codex books over the glyph statues, and the stones that come down as each egg is lifted.
export interface Depths {
  readonly group: Group;
  readonly kit: Kit;
  readonly props: Props;
  readonly shrine: Shrine;
  readonly gates: Gates;
  readonly fireRun: FireRun;
  readonly torches: Torches;
  readonly greenery: Greenery;
  readonly outside: Outside;
  readonly shafts: readonly Shaft[];
  readonly collapse: Collapse;
  readonly codex: Codex;
  readonly tremor: Tremor;
  readonly beam: Shaft;
  // The size of the eggs' painted shells, in pixels.
  readonly eggSize: number;
}

export function buildDepths(quality: Quality): Depths {
  const group = new Group();
  group.name = "depths";
  const surface = quality.detail >= 1 ? 512 : 256;
  const walls = wallSurfacing(surface);
  const floors = floorSurfacing(surface);
  const kit = createKit(walls);
  const eggSize = quality.detail >= 1 ? 256 : 128;
  const props = buildProps(kit, eggSize);
  const shrine = buildShrine(kit, eggSize);
  const gates = buildGates(kit);
  const fireRun = buildFireRun(kit);
  const torches = buildTorches(kit);
  const greenery = buildGreenery(quality.amount);
  const outside = buildOutside(kit, quality.amount);
  const shafts = buildShafts();
  const collapse = createCollapse(kit);
  const codex = createCodex();
  const tremor = createTremor(kit.darkStone);
  const terrain = buildTerrain(Math.max(0.5, quality.amount), kit.darkStone);
  const beam = lightShaft(
    new Vector3(spawn.x / 1000, 6.4, spawn.z / 1000),
    6.4,
    0.9,
    "#7ff6ff",
    0,
  );
  group.add(
    buildHalls(walls, floors),
    props.group,
    shrine.group,
    gates.group,
    fireRun.group,
    torches.group,
    greenery.group,
    outside.group,
    shafts.group,
    collapse.group,
    codex.group,
    tremor.mesh,
    terrain.group,
    beam.mesh,
  );
  return {
    beam,
    codex,
    collapse,
    eggSize,
    fireRun,
    gates,
    greenery,
    group,
    kit,
    outside,
    props,
    shafts: shafts.shafts,
    shrine,
    torches,
    tremor,
  };
}
