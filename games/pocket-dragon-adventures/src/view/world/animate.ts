import { Color, MeshStandardMaterial, Vector3 } from "three";

import {
  braziersNeed,
  hatchTicks,
  trapsNeed,
  vinesNeed,
} from "../../rules/constants.ts";
import {
  bladeZ,
  jetPhase,
  laserCharge,
  laserPhase,
} from "../../rules/hazards.ts";
import { fireRunWall, runMiddle } from "../../rules/level.ts";
import { has, trapHeat, vineHeat } from "../../rules/state.ts";
import { gateHeight, gateSpot, sprung } from "../../rules/snare.ts";
import type { PlayState } from "../../rules/types.ts";
import { cryptLit, shrineOpen } from "../../rules/world.ts";
import { type Particles, sprays } from "../fx/particles.ts";
import type { Depths } from "./depths.ts";

// The Depths answering the run: braziers flaring as the dragon's fire reaches them, glyphs turning gold as they are read, vines burning
// away, laser runes charging and firing on their rhythm (and going dark for good once burnt out), the portcullis rising and the shrine
// gate sinking, eggs lifted from their pedestals, potions gathered, and, once the Heart Egg is taken, the wall onto the Fire
// Run bursting, its jets roaring and blades swinging, its floor glowing molten, rubble sealing the way behind.
export interface Animator {
  update(
    state: PlayState,
    alpha: number,
    dt: number,
    time: number,
    fire: Particles,
    dust: Particles,
  ): void;
}

// How far along the Fire Run the way out comes into sight (millimetres).
const outsideFrom = -44_000;
const gold = new Color("#ffbe4a");
const cyan = new Color("#46e6ff");
const spot = new Vector3();
const push = new Vector3();

const ease = (from: number, to: number, rate: number, dt: number): number =>
  from + (to - from) * (1 - Math.exp(-rate * dt));
const standard = (material: unknown): MeshStandardMaterial | null =>
  material instanceof MeshStandardMaterial ? material : null;

// A blade's swing, in radians, for its edge to be at `z` (millimetres) across the Fire Run.
export const swingFor = (z: number, arm: number): number =>
  -Math.asin(Math.max(-1, Math.min(1, (z - runMiddle) / 1000 / arm)));

function burst(
  particles: Particles,
  at: Vector3,
  count: number,
  speed: number,
  kind: "dust" | "ember" | "spark" | "pixel",
): void {
  for (let i = 0; i < count; i += 1) {
    const a = (i / count) * Math.PI * 2;
    push.set(
      Math.cos(a) * speed * (0.5 + ((i * 7) % 5) / 8),
      speed * (0.4 + ((i * 3) % 4) / 5),
      Math.sin(a) * speed * (0.5 + ((i * 5) % 3) / 4),
    );
    particles.emit(at, push, sprays[kind], 0.25);
  }
}

export function createAnimator(depths: Depths): Animator {
  const { fireRun, gates, greenery, props, shrine } = depths;
  let last: PlayState | null = null;
  let portcullisY = 0;
  let thrown = 0;
  let blownWest = true;
  let gateY = 0;
  const flare = shrine.nestEggs.map(() => 0);
  return {
    update(state, alpha, dt, time, fire, dust) {
      const before = last ?? state;
      last = state;
      const now = state.tick + alpha;
      // Out in the open: the old incubator bubbling, and boiling over as the eggs hatch.
      if (state.x < outsideFrom)
        depths.outside.incubator.update(
          time,
          state.phase === "hatching"
            ? Math.min(1, (now - state.hatchAt) / 40) *
                Math.max(
                  0.2,
                  Math.min(1, (hatchTicks - now + state.hatchAt) / 25),
                )
            : 0,
        );
      // Braziers: the coals warm as the fire takes, then blaze; a burst of sparks as each catches.
      props.coals.forEach((coals, index) => {
        const lit = has(state.lit, index);
        const material = standard(coals.material);
        if (material !== null)
          material.emissiveIntensity = lit
            ? 2.2 + Math.sin(time * 9 + index) * 0.3
            : ((state.heat[index] ?? 0) / braziersNeed) * 1.4;
        const at = props.fireAt[index];
        if (at === undefined) return;
        if (lit && !has(before.lit, index)) burst(fire, at, 18, 2.4, "spark");
        if (lit && Math.sin(time * 3.1 + index * 5) > 0.92)
          fire.emit(at, push.set(0, 1.2, 0), sprays.ember, 0.4);
      });
      // Rune stones: cyan to be read, gold once read, with a pulse of light as the reading lands.
      props.glyphs.forEach((glyphs, index) => {
        const material = standard(glyphs.material);
        if (material === null) return;
        const read = has(state.read, index);
        material.emissive.copy(read ? gold : cyan);
        material.emissiveIntensity = read
          ? 1.8 + Math.sin(time * 1.7) * 0.3
          : 0.9 + Math.sin(time * 2.4 + index) * 0.35;
        if (read && !has(before.read, index))
          burst(fire, glyphs.getWorldPosition(spot), 14, 1.2, "pixel");
      });
      // The eggs on their pedestals turn slowly and bob; once taken they are gone.
      props.pedestalEggs.forEach((egg, index) => {
        egg.visible = !has(state.eggs, index);
        egg.rotation.y = time * 0.6 + index;
        egg.position.y = 1.0 + Math.sin(time * 1.4 + index) * 0.03;
        if (!egg.visible && !has(before.eggs, index))
          burst(fire, egg.getWorldPosition(spot), 20, 1.4, "pixel");
      });
      shrine.heart.visible = !has(state.eggs, 2);
      shrine.heart.rotation.y = time * 0.5;
      if (!shrine.heart.visible && !has(before.eggs, 2)) flare.fill(1);
      shrine.nestEggs.forEach((egg, index) => {
        flare[index] = Math.max(0, (flare[index] ?? 0) - dt * 0.6);
        const material = standard(egg.material);
        if (material !== null)
          material.emissiveIntensity = 2.4 + (flare[index] ?? 0) * 6;
      });
      // Potions turn where they lie until picked up.
      props.potions.forEach((flask, index) => {
        flask.visible = !has(state.found, index);
        flask.rotation.y = time * 0.8;
      });
      // Vines: they smoulder while the fire is on them and go up in a burst of embers.
      greenery.curtains.forEach((curtain, index) => {
        const burnt = has(state.burnt, index);
        curtain.visible = !burnt;
        const at = greenery.curtainAt[index];
        if (at === undefined) return;
        const heat = state.heat[vineHeat + index] ?? 0;
        if (!burnt && heat > 0 && Math.sin(time * 40 + index) > 0)
          fire.emit(
            at,
            push.set(0, 0.8, 0),
            sprays.ember,
            1.8 * (heat / vinesNeed + 0.2),
          );
        if (burnt && !has(before.burnt, index)) {
          burst(fire, at, 40, 2, "ember");
          burst(dust, at, 10, 0.8, "dust");
        }
      });
      // Laser runes: charging, firing, resting; once burnt out, dark for good.
      gates.plates.forEach((plate, index) => {
        const material = standard(plate.material);
        const beam = gates.beams[index];
        const dark = has(state.dark, index);
        const exploring = state.phase === "explore";
        const firing =
          !dark && exploring && laserPhase(index, state.world) === "firing";
        if (beam !== undefined) {
          beam.visible = firing;
          beam.scale.set(
            1 + Math.sin(time * 60) * 0.25,
            1,
            1 + Math.sin(time * 60) * 0.25,
          );
        }
        const heat = (state.heat[trapHeat + index] ?? 0) / trapsNeed;
        if (material !== null)
          material.emissiveIntensity = dark
            ? 0
            : firing
              ? 5
              : 0.4 + (laserCharge(index, state.world) / 1000) * 3.5 + heat * 2;
        if (dark && !has(before.dark, index))
          burst(dust, plate.getWorldPosition(spot), 8, 0.6, "dust");
      });
      // The portcullis rises once the crypt is lit; the shrine gate sinks once the shrine is ready, and rubble seals it in the escape.
      // Its snare brings it down again, jerk by jerk, and a blast throws it flat.
      portcullisY = sprung(state)
        ? ease(portcullisY, (gateHeight(state) / 1000) * 4.1, 22, dt)
        : ease(portcullisY, cryptLit(state) ? 4.1 : 0, 1.6, dt);
      const blown = state.gateBlown;
      thrown = blown ? Math.min(1, thrown + dt * 1.8) : 0;
      gates.portcullis.position.y = blown ? 0.12 * thrown : portcullisY;
      gates.portcullis.rotation.z = blown
        ? (blownWest ? 1 : -1) * thrown * thrown * (Math.PI / 2 - 0.05)
        : 0;
      const slammed = gateHeight(state) === 0 && gateHeight(before) > 0;
      if (blown && !before.gateBlown) blownWest = state.x > gateSpot.x;
      if (slammed || (blown && !before.gateBlown)) {
        for (let k = -3; k <= 3; k += 1) {
          spot.set(gateSpot.x / 1000, blown ? 1.2 : 0.2, gateSpot.z / 1000 + k);
          burst(dust, spot, 6, 1.6, "dust");
          burst(fire, spot, blown ? 9 : 5, blown ? 3.4 : 2, "spark");
        }
      }
      gateY = ease(
        gateY,
        shrineOpen(state) || state.phase !== "explore" ? -4.3 : 0,
        0.9,
        dt,
      );
      gates.shrineGate.position.y = gateY;
      gates.shrineGate.visible = gateY > -4.2;
      if (shrineOpen(state) && !shrineOpen(before) && state.phase === "explore")
        burst(
          dust,
          gates.shrineGate.getWorldPosition(spot).setY(0.4),
          16,
          1.2,
          "dust",
        );
      fireRun.gateRubble.visible = state.phase !== "explore";
      fireRun.exitRubble.visible =
        state.phase === "out" || state.phase === "hatching";
      // The wall onto the Fire Run bursts as the escape begins.
      gates.fireRunWall.visible = state.phase === "explore";
      if (state.phase === "escape" && before.phase === "explore") {
        spot.set(
          (fireRunWall.x0 + fireRunWall.x1) / 2000,
          1.2,
          (fireRunWall.z0 + fireRunWall.z1) / 2000,
        );
        burst(dust, spot, 30, 2.6, "dust");
        burst(fire, spot, 20, 3, "spark");
      }
      // The Fire Run: blades swinging (eased between ticks), jets sparking and roaring, the molten floor glowing.
      fireRun.blades.forEach((swing, index) => {
        const z =
          bladeZ(index, state.world) +
          (bladeZ(index, state.world + 1) - bladeZ(index, state.world)) * alpha;
        swing.rotation.x = swingFor(z, fireRun.arm);
      });
      const escaping = state.phase === "escape";
      fireRun.mouths.forEach((mouth, index) => {
        if (!escaping) return;
        const phase = jetPhase(index, state.world);
        const across = fireRun.breathe[index] ?? 1;
        if (phase === "sparking" && Math.sin(time * 50 + index * 3) > 0.6)
          fire.emit(mouth, push.set(0, 0.5, across * 1.5), sprays.spark, 0.2);
        if (phase === "burning")
          for (let k = 0; k < 3; k += 1)
            fire.emit(
              mouth,
              push.set(
                Math.sin(time * 30 + k) * 0.6,
                0.3 + k * 0.2,
                across * (6 + k),
              ),
              sprays.jet,
              0.15,
            );
      });
      const lava = standard(fireRun.lava.material);
      if (lava !== null)
        lava.emissiveIntensity =
          escaping || state.phase === "out"
            ? 1.7 + Math.sin(now * 0.2) * 0.5
            : 0.05;
    },
  };
}
