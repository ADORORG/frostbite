import { Color, Mesh, Vector3 } from "three";

import { eggs, exitRubble, nestSize, rooms } from "../rules/level.ts";
import type { PlayState } from "../rules/types.ts";
import { shrineReady } from "../rules/world.ts";
import { createBubble } from "./bubble.ts";
import { createCameraRig, type Shot } from "./camera.ts";
import { createGlows } from "./fx/glow.ts";
import { createParticles, sprays } from "./fx/particles.ts";
import { createHatch } from "./hatch.ts";
import { createHero, heroScale } from "./hero.ts";
import { createLighting, type Lamp } from "./lights.ts";
import { createStage, qualities, softwareQuality } from "./stage.ts";
import { createAnimator } from "./world/animate.ts";
import { buildDepths } from "./world/depths.ts";
import { createSources } from "./world/sources.ts";

// The Forgotten Depths in three dimensions: the stage, the world, the tiger dragon, its bubble of eggs, the hatching, the light and the
// camera, joined. Each frame it is shown the run's state (and the state before the last ticks, to ease between) and draws it; nothing it
// does reaches back into the run.
export interface DepthFrame {
  readonly state: PlayState;
  readonly previous: PlayState;
  readonly alpha: number;
  // Milliseconds, from the page's clock.
  readonly time: number;
  readonly running: boolean;
  // False to move everything on without drawing (to let the camera and the motion settle).
  readonly draw?: boolean;
}

export interface DepthView {
  show(frame: DepthFrame): void;
  // The way the camera looks across the ground, for steering by the screen.
  forward(): { readonly x: number; readonly z: number };
  dispose(): void;
}

const deep = new Color("#08171a");
const dread = new Color("#2a0f0a");
const dusk = new Color("#c98f88");

// How far out of the Depths the dragon is, 0 inside to 1 out on the savanna.
export const outsideShare = (x: number): number =>
  Math.max(0, Math.min(1, (-58.5 - x) / 5));

// The shot the moment asks for: arriving in the beam, reaching into the nest, the shrine coming down, the hatching, the end.
export function shotFor(state: PlayState, running: boolean): Shot {
  const nest = eggs[2];
  if (!running && state.tick === 0) return "arrive";
  if (state.ended && state.cause !== "hatched") return "over";
  if (state.phase === "hatching") return "hatch";
  if (state.phase === "explore" && state.tick < 30 && state.way < 0)
    return "arrive";
  if (state.phase === "explore" && nest !== undefined && shrineReady(state)) {
    const near =
      Math.hypot(state.x - nest.x, state.z - nest.z) < nestSize + 1_200;
    if (near) return "nest";
  }
  if (state.phase === "escape" && state.x > rooms.fireRun.x1) return "collapse";
  return "follow";
}

export function createDepthView(
  canvas: HTMLCanvasElement,
  quality: number,
): DepthView | null {
  const stage = createStage(
    canvas,
    qualities[Math.max(0, Math.min(qualities.length - 1, quality))] ??
      softwareQuality,
  );
  if (stage === null) return null;
  const { camera, scene } = stage;
  const depths = buildDepths(stage.quality);
  depths.group.traverse((part) => {
    if (part instanceof Mesh) part.receiveShadow = true;
  });
  const hero = createHero(stage.quality.detail);
  hero.group.traverse((part) => {
    if (part instanceof Mesh) part.castShadow = true;
  });
  const bubble = createBubble(depths.eggSize);
  const hatch = createHatch(
    depths.outside.pad,
    depths.outside.dome,
    depths.eggSize,
    stage.quality.detail,
  );
  const glows = createGlows(
    Math.round(260 + 340 * Math.max(0.3, stage.quality.amount)),
  );
  const smoke = createGlows(160, true);
  const fire = createParticles(Math.round(140 + 260 * stage.quality.amount));
  const dust = createParticles(150);
  const lighting = createLighting(stage.quality.lights, stage.quality.shadows);
  scene.add(
    depths.group,
    hero.group,
    bubble.group,
    hatch.group,
    glows.mesh,
    smoke.mesh,
    lighting.group,
  );
  const rig = createCameraRig();
  const animator = createAnimator(depths);
  const sources = createSources(depths);
  const lamps: Lamp[] = [];
  const mouth = new Vector3();
  const way = new Vector3();
  const push = new Vector3();
  const air = new Color();
  const look = new Vector3();
  const centre = new Vector3();
  let last = Number.NaN;
  let hatchSeen = Number.NaN;
  let hurtShake = 0;
  let lastHurt = -1;
  void stage.prepare();
  return {
    dispose() {
      hero.dispose();
      stage.renderer.dispose();
    },
    forward: () => rig.forward(),
    show(frame) {
      const { state } = frame;
      const seconds = frame.time / 1000;
      const dt = Number.isNaN(last)
        ? 1 / 60
        : Math.max(0, Math.min(0.1, seconds - last));
      last = seconds;
      stage.fit();
      hero.update(state, frame.previous, frame.alpha, dt, seconds);
      // Arriving: the dragon gathers out of the beam of light over its first moments.
      const arriving =
        frame.running && state.tick < 24 ? (state.tick + frame.alpha) / 24 : 1;
      hero.group.scale.setScalar(heroScale * Math.max(0.02, arriving));
      if (frame.running && state.tick < 40 && Math.sin(seconds * 70) > 0.3)
        fire.emit(
          push.copy(hero.at).setY(0.2),
          new Vector3(
            Math.sin(seconds * 31) * 0.4,
            1.6,
            Math.cos(seconds * 29) * 0.4,
          ),
          sprays.pixel,
          0.7,
        );
      depths.beam.shine(
        frame.running ? Math.max(0, 0.7 * (1 - state.tick / 60)) : 0.22,
      );
      bubble.update(
        state,
        hero.at,
        hero.yaw(),
        dt,
        seconds,
        depths.outside.pad,
      );
      if (state.phase === "escape" || state.phase === "out") hatch.prepare();
      if (state.phase === "hatching" && Number.isNaN(hatchSeen))
        hatchSeen = seconds;
      if (state.phase !== "hatching") hatchSeen = Number.NaN;
      hatch.update(Number.isNaN(hatchSeen) ? -1 : seconds - hatchSeen, hero.at);
      animator.update(state, frame.alpha, dt, seconds, fire, dust);
      // The dragon's breath.
      let breath: Vector3 | null = null;
      if (state.breathing) {
        hero.mouth(mouth, way);
        for (let k = 0; k < 5; k += 1)
          fire.emit(
            mouth,
            push
              .copy(way)
              .multiplyScalar(6.5 + k)
              .add(
                new Vector3(
                  Math.sin(seconds * 41 + k) * 0.5,
                  0.4,
                  Math.cos(seconds * 37 + k) * 0.5,
                ),
              ),
            sprays.breath,
            0.06,
          );
        breath = look.copy(mouth).addScaledVector(way, 1.4);
      }
      // Light: the glows and the nearest lamps; then the flying bits.
      lamps.length = 0;
      const steady = sources.gather(
        state,
        seconds,
        hero.at,
        breath,
        glows,
        lamps,
      );
      const flying = fire.update(dt, glows, steady);
      glows.clearFrom(steady + flying);
      glows.commit(seconds);
      smoke.clearFrom(dust.update(dt, smoke, 0));
      smoke.commit(seconds);
      const outside = outsideShare(hero.at.x);
      lighting.update(lamps, hero.at, seconds, outside);
      // The air: deep teal in the Depths, smoky red as they come down, the evening's haze outside.
      const escaping = state.phase === "escape" ? 1 : 0;
      air
        .copy(deep)
        .lerp(dread, escaping * 0.8)
        .lerp(dusk, outside);
      stage.air(air, 0.045 * (1 - outside) + 0.012 * outside);
      stage.sky.intensity = 1.1 + outside * 1.4;
      stage.sky.color.set(
        outside > 0.5 ? "#ffc9a8" : escaping > 0 ? "#b0584a" : "#4fa7b3",
      );
      // The camera, shaken by the collapse and by a hit.
      if (state.lastHurt !== lastHurt && state.lastHurt >= 0) hurtShake = 0.05;
      lastHurt = state.lastHurt;
      hurtShake *= Math.exp(-8 * dt);
      const quake = depths.collapse.update(
        state,
        frame.alpha,
        dt,
        hero.at,
        dust,
      );
      const shot = shotFor(state, frame.running);
      const focus =
        shot === "hatch"
          ? centre.copy(depths.outside.pad).setY(0).lerp(hero.at, 0.4)
          : hero.at;
      // The camera stays west of the collapse's front in the escape, and of the rubble sealing the way back once out.
      const fence =
        state.phase === "escape"
          ? state.front / 1000 - 0.6
          : state.phase === "explore"
            ? Number.POSITIVE_INFINITY
            : exitRubble.x0 / 1000 - 0.4;
      rig.update(
        camera,
        shot,
        focus,
        hero.yaw(),
        dt,
        seconds,
        quake + hurtShake,
        fence,
      );
      stage.lens(state.phase === "escape" && state.running ? 60 : 55);
      if (frame.draw !== false) stage.render();
    },
  };
}
