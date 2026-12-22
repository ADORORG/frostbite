import { Mesh, Vector3 } from "three";
import { spawn } from "../rules/level.ts";
import { createBubble } from "./bubble.ts";
import { createCloseUp } from "./close-up/close-up.ts";
import { createExtras } from "./extras.ts";
import { createFilming } from "./filming.ts";
import type { DepthView } from "./frame.ts";
import { createBeam, landSeconds } from "./fx/beam.ts";
import { createGlows } from "./fx/glow.ts";
import { createParticles } from "./fx/particles.ts";
import { createPage } from "./fx/page.ts";
import { createPlasma, novaSince } from "./fx/plasma.ts";
import { createPowers } from "./fx/powers.ts";
import { setAir } from "./air.ts";
import { createAway } from "./away.ts";
import { breathe, showHolo, towardCamera } from "./framing.ts";
import { createHatch } from "./hatch.ts";
import { hatchClock } from "./hatch-times.ts";
import { createHero, firstChoice } from "./hero.ts";
import { outsideShare } from "./shots.ts";
import { clearSight } from "./sight.ts";
import { createLighting, gatherLamps, type Lamp, litFrom } from "./lights.ts";
import { createFace } from "./portrait.ts";
import { createScenes } from "./scenes.ts";
import { createStage, qualities, softwareQuality } from "./stage.ts";
import { createAnimator } from "./world/animate.ts";
import { buildDepths } from "./world/depths.ts";
import { createSources } from "./world/sources.ts";
import { strainOn } from "./world/strain.ts";

// The Forgotten Depths in three dimensions: the stage, the world, the tiger dragon, its bubble of eggs, the hatching, the light and the
// camera, joined. Each frame it is shown the run's state (and the state before the last ticks, to ease between) and draws it; nothing it
// does reaches back into the run.
export type { DepthFrame, DepthView } from "./frame.ts";
export { outsideShare, shotFor } from "./shots.ts";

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
  const podBeam = createBeam(stage.quality.detail);
  const spawnAt = new Vector3(spawn.x / 1000, 0, spawn.z / 1000);
  const bubble = createBubble();
  const hatch = createHatch(
    depths.outside.pad,
    depths.outside.incubator.dome,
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
  const powers = createPowers();
  const extras = createExtras(depths, stage.quality.detail);
  const world = [
    extras.group,
    depths.group,
    hero.group,
    beam.group,
    podBeam.group,
    bubble.group,
    hatch.group,
    plasma.group,
    hero.flame.mesh,
  ];
  const page = createPage();
  const filming = createFilming(page);
  scene.add(...world, glows.mesh, smoke.mesh, lighting.group);
  scene.add(page.group, filming.group);
  const animator = createAnimator(depths);
  const sources = createSources(depths);
  const lamps: Lamp[] = [];
  const away = createAway({
    dust,
    extras,
    filming,
    fire,
    glows,
    hero,
    lamps,
    lighting,
    plasma,
    powers,
    smoke,
    stage,
  });
  const look = new Vector3();
  let last = Number.NEGATIVE_INFINITY;
  const hatchedFor = hatchClock();
  void stage.prepare();
  const scenes = createScenes(
    {
      dust,
      fire,
      glows,
      lamps,
      lighting,
      smoke,
      stage,
      world,
    },
    stage.quality.detail,
  );
  const closeUp = createCloseUp(stage, scene.environment);
  const face = createFace(stage.renderer, () => hero.choice());
  return {
    choose(choice) {
      const was = hero.choice();
      if (was.dragon === choice.dragon && was.outfit === choice.outfit) return;
      hero.choose(choice);
      face.paint();
    },
    dispose() {
      hero.dispose();
      scenes.dispose();
      stage.renderer.dispose();
    },
    forward: () => filming.forward(),
    lobbyReady: () => scenes.lobbyReady(),
    openingReady: () => scenes.openingReady(),
    portrait: () => face.now(),
    show(frame) {
      const { state } = frame;
      const seconds = frame.time / 1000;
      const dt = Math.max(0, Math.min(0.1, seconds - last));
      last = seconds;
      stage.fit();
      if (frame.close !== undefined) {
        closeUp.show(frame.close, seconds);
        return;
      }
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
      const moving = {
        alpha: frame.alpha,
        dt,
        previous: frame.previous,
        running: frame.running,
        scene: frame.scene ?? null,
        state,
        time: seconds,
      };
      for (const { group } of [depths, bubble, hatch, beam, podBeam])
        group.visible = !away.is(state);
      if (away.is(state)) {
        const lens = away.show(moving);
        showHolo(hero, 99, seconds);
        stage.lens(lens);
        if (frame.draw !== false) stage.render();
        return;
      }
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
      bubble.update(state, hero.at, hero.yaw(), dt, seconds);
      if (state.phase === "escape" || state.phase === "out") hatch.prepare();
      const hatching = hatchedFor(state, seconds);
      hatch.update(hatching, hero.at, bubble.group.position, fire);
      podBeam.update(
        hatching < 1.3 || hatching > 4 ? 99 : hatching - 1.3,
        depths.outside.pad,
        seconds,
      );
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
      const powered = powers.update(
        state,
        frame.alpha,
        seconds,
        dt,
        hero,
        glows,
        steady + motes,
        fire,
        dust,
      );
      const beside = away.beside(moving, steady + motes + powered.glows);
      const lit = beside.glows + fire.update(dt, glows, beside.glows);
      glows.clearFrom(lit);
      glows.commit(seconds);
      smoke.clearFrom(dust.update(dt, smoke, 0));
      smoke.commit(seconds);
      const outside = outsideShare(hero.at.x);
      const coreLamp = depths.gates.seal.lamp;
      gatherLamps(
        lamps,
        beam.lamp,
        depths.pits.lamp,
        plasma.lamp,
        powers.lamp,
        extras.lamp,
        coreLamp,
      );
      lighting.update(
        lamps,
        litFrom(state, coreLamp, hero.at),
        seconds,
        outside,
      );
      setAir(stage, state, outside);
      depths.codex.update(state, seconds);
      // The camera, shaken by the collapse, the eggs' tremors, a hit, a wall breaking.
      const shock = depths.tremor.update(
        state,
        dt,
        hero.at,
        dust,
        camera.position,
      );
      strainOn(state, dt, seconds, Math.min(1, shock * 32));
      const tremble =
        shock +
        depths.pits.update(state, frame.alpha, seconds, dt, dust, hero.at) +
        extras.update(state, frame.previous, seconds, dt, hero, fire, dust);
      const quake = depths.collapse.update(
        state,
        frame.alpha,
        dt,
        hero.at,
        dust,
      );
      // Reading, it is the dragon's own eyes that see; nothing of itself is in the way.
      const reading = filming.film(
        camera,
        state,
        frame.alpha,
        frame.running,
        hero,
        depths.outside.pad,
        dt,
        seconds,
        quake + tremble + plasma.shake() + powered.shake + beside.shake,
        beside.glance,
      );
      clearSight(depths, state, camera.position, hero.at, reading);
      hero.group.visible = !reading;
      if (reading) bubble.group.visible = false;
      stage.lens(state.phase === "escape" && state.running ? 60 : 55);
      if (frame.draw !== false) stage.render();
    },
  };
}
