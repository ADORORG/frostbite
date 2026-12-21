import { Color, Mesh, Vector3 } from "three";

import { exitRubble, spawn } from "../rules/level.ts";
import type { PlayState } from "../rules/types.ts";
import { createBubble } from "./bubble.ts";
import { createCameraRig } from "./camera.ts";
import { createBeam, landSeconds } from "./fx/beam.ts";
import { createGlows } from "./fx/glow.ts";
import { createParticles } from "./fx/particles.ts";
import { createPlasma, novaSince } from "./fx/plasma.ts";
import { breathe, showHolo, towardCamera } from "./framing.ts";
import { createHatch } from "./hatch.ts";
import { loadDragon } from "./dragons/load.ts";
import { type Choice, createHero, firstChoice } from "./hero.ts";
import { outsideShare, shotFor } from "./shots.ts";
import { createLighting, type Lamp } from "./lights.ts";
import type { LobbyChoice } from "./lobby/lobby.ts";
import type { OpeningParts } from "./opening/play.ts";
import { paintPortrait } from "./portrait.ts";
import { createScenes } from "./scenes.ts";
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
  // Seconds into the opening, while it plays.
  readonly opening?: number;
  // The carousel, while the player chooses: the choice at its front, and seconds since they chose (null before).
  readonly lobby?: {
    readonly choice: LobbyChoice;
    readonly chosen: number | null;
  };
}

export interface DepthView {
  show(frame: DepthFrame): void;
  // The way the camera looks across the ground, for steering by the screen.
  forward(): { readonly x: number; readonly z: number };
  // The chosen dragon's face for the corner of the screen, once its model is read and painted (null until then, or where it cannot be).
  portrait(): ImageData | null;
  // Leads with a dragon in an outfit (the hero changes, and its face is painted again).
  choose(choice: Choice): void;
  // Whether the opening is ready to play (every model is read); false once it has been played.
  openingReady(): boolean;
  // Whether the carousel is ready.
  lobbyReady(): boolean;
  dispose(): void;
}

export { outsideShare, shotFor } from "./shots.ts";

const deep = new Color("#08171a");
const dread = new Color("#2a0f0a");
const dusk = new Color("#c98f88");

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
  const hero = createHero(stage.quality.detail, firstChoice);
  const beam = createBeam(stage.quality.detail);
  const spawnAt = new Vector3(spawn.x / 1000, 0, spawn.z / 1000);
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
  const plasma = createPlasma(Math.round(120 + 120 * stage.quality.amount));
  const world = [
    depths.group,
    hero.group,
    beam.group,
    bubble.group,
    hatch.group,
    plasma.group,
  ];
  scene.add(...world, glows.mesh, smoke.mesh, lighting.group);
  const rig = createCameraRig();
  const animator = createAnimator(depths);
  const sources = createSources(depths);
  const lamps: Lamp[] = [];
  const air = new Color();
  const look = new Vector3();
  const centre = new Vector3();
  let last = Number.NaN;
  let hatchSeen = Number.NaN;
  let hurtShake = 0;
  let lastHurt = -1;
  void stage.prepare();
  let face: ImageData | null = null;
  const parts: OpeningParts = {
    dust,
    fire,
    glows,
    lamps,
    lighting,
    smoke,
    stage,
    world,
  };
  const scenes = createScenes(parts, stage.quality.detail);
  const paint = (choice: Choice): void =>
    void loadDragon(choice.dragon).then((model) => {
      if (hero.choice() !== choice) return;
      try {
        face = paintPortrait(
          stage.renderer,
          model,
          choice.dragon,
          choice.outfit,
        );
      } catch {
        face = null;
      }
    });
  paint(hero.choice());
  return {
    choose(choice) {
      const was = hero.choice();
      if (was.dragon === choice.dragon && was.outfit === choice.outfit) return;
      hero.choose(choice);
      paint(hero.choice());
    },
    dispose() {
      hero.dispose();
      scenes.dispose();
      stage.renderer.dispose();
    },
    forward: () => rig.forward(),
    lobbyReady: () => scenes.lobbyReady(),
    openingReady: () => scenes.openingReady(),
    portrait: () => face,
    show(frame) {
      const { state } = frame;
      const seconds = frame.time / 1000;
      const dt = Number.isNaN(last)
        ? 1 / 60
        : Math.max(0, Math.min(0.1, seconds - last));
      last = seconds;
      stage.fit();
      if (
        scenes.show(
          {
            draw: frame.draw !== false,
            running: frame.running,
            ...(frame.opening === undefined ? {} : { opening: frame.opening }),
            ...(frame.lobby === undefined ? {} : { lobby: frame.lobby }),
          },
          dt,
          seconds,
        )
      )
        return;
      // The beam-in: the dragon arrives as a hologram in a shower of light and turns into itself, head to paws, as it lands.
      const since = frame.running ? (state.tick + frame.alpha) / 30 : null;
      hero.update(state, frame.previous, frame.alpha, dt, seconds, {
        arrive: since === null ? 0.24 : Math.min(1, since / landSeconds),
        charged: novaSince(state, frame.alpha),
        live: frame.running,
        toward: towardCamera(hero, camera.position),
      });
      beam.update(since, spawnAt, seconds);
      showHolo(hero, since, seconds);
      depths.beam.shine(0);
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
      const breath = state.breathing
        ? breathe(hero, fire, seconds, look, dust)
        : null;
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
      const motes = plasma.update(
        state,
        frame.alpha,
        seconds,
        hero.at,
        glows,
        steady,
        fire,
      );
      const flying = fire.update(dt, glows, steady + motes);
      glows.clearFrom(steady + motes + flying);
      glows.commit(seconds);
      smoke.clearFrom(dust.update(dt, smoke, 0));
      smoke.commit(seconds);
      const outside = outsideShare(hero.at.x);
      if (beam.lamp.power > 0.01) lamps.push(beam.lamp);
      if (plasma.lamp.power > 0.01) lamps.unshift(plasma.lamp);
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
      depths.codex.update(state, seconds);
      const tremble = depths.tremor.update(state, dt, hero.at, dust);
      const quake = depths.collapse.update(
        state,
        frame.alpha,
        dt,
        hero.at,
        dust,
      );
      const shot = shotFor(state, frame.running, hero.still() > 2.2);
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
        quake + tremble + hurtShake + plasma.shake(),
        fence,
        hero.speed(),
      );
      stage.lens(state.phase === "escape" && state.running ? 60 : 55);
      if (frame.draw !== false) stage.render();
    },
  };
}
