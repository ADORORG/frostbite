import { Group, MeshPhysicalMaterial, MeshStandardMaterial } from "three";

import { createDial, type Dial } from "../fx/dial.ts";
import { createMotes } from "../fx/motes.ts";
import { modelled } from "./modelled.ts";

// The family's relics, each as the real thing was, on a turned stand under a bell of glass, with a ring of signs lit round its foot and a
// little stardust under the glass.
const real = (
  roughness: number,
  metalness = 0,
  more: { clearcoat?: number; envMapIntensity?: number } = {},
): MeshPhysicalMaterial =>
  new MeshPhysicalMaterial({
    metalness,
    roughness,
    vertexColors: true,
    ...more,
  });

const makeStuffs = () => ({
  brass: real(0.24, 1, { envMapIntensity: 1.5 }),
  copper: real(0.32, 1, { envMapIntensity: 1.3 }),
  cord: real(0.9),
  crystal: new MeshPhysicalMaterial({
    clearcoat: 1,
    clearcoatRoughness: 0.04,
    emissive: "#5fd4ff",
    emissiveIntensity: 0.35,
    flatShading: true,
    metalness: 0,
    opacity: 0.82,
    roughness: 0.06,
    transparent: true,
    vertexColors: true,
  }),
  frost: real(0.35, 0.3),
  glass: new MeshPhysicalMaterial({
    clearcoat: 1,
    color: "#cfe6ff",
    depthWrite: false,
    metalness: 0,
    opacity: 0.14,
    roughness: 0.03,
    side: 2,
    transparent: true,
  }),
  ink: real(0.55),
  iron: real(0.42, 0.85),
  lamp: new MeshStandardMaterial({
    emissive: "#ffb36a",
    emissiveIntensity: 0.9,
    vertexColors: true,
  }),
  oil: real(0.08, 0, { clearcoat: 1 }),
  paint: real(0.35, 0, { clearcoat: 0.7 }),
  paper: real(0.85),
  shell: real(0.25, 0, { clearcoat: 0.8 }),
  tin: real(0.3, 0.55, { clearcoat: 0.5 }),
  wax: real(0.3, 0, { clearcoat: 0.6 }),
  wood: real(0.45, 0, { clearcoat: 0.35 }),
});
let made: ReturnType<typeof makeStuffs> | null = null;
export function relicStuffs(): ReturnType<typeof makeStuffs> {
  made ??= makeStuffs();
  return made;
}

export const plainStuff = (): MeshPhysicalMaterial => real(0.6);

// The thing itself, without its stand: for the shelf of the hand, close to.
export const relicAlone = (id: string): Group =>
  modelled(`relic-${id}`, relicStuffs(), plainStuff());

export interface Shown {
  readonly group: Group;
  readonly dial: Dial;
}

export function relicOnStand(id: string, seed: number): Shown {
  const group = new Group();
  const dial = createDial(0.36, seed, ["#ffbf4a", "#7fd8ff"]);
  dial.mesh.position.y = 0.02;
  dial.show(1, 0.55);
  const dust = createMotes({
    colours: ["#ffd98a", "#fff3cf"],
    count: 14,
    flow: "rise",
    high: 0.3,
    seed: Math.round(seed * 10),
    size: 0.02,
    wide: 0.12,
  });
  dust.points.position.y = 0.62;
  dust.show(1);
  const thing = relicAlone(id);
  thing.name = "relic";
  group.add(
    modelled("stand", relicStuffs(), plainStuff()),
    thing,
    dial.mesh,
    dust.points,
  );
  return { dial, group };
}
