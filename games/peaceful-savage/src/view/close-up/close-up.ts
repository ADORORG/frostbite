import {
  type Color,
  DirectionalLight,
  Group,
  HemisphereLight,
  PerspectiveCamera,
  PointLight,
  Scene,
  Vector3,
} from "three";

import type { Find, RelicFind } from "../../script/finds.ts";
import { smooth } from "../body/profile.ts";
import { buildDiorama, type Diorama } from "../dioramas/dioramas.ts";
import { createMotes } from "../fx/motes.ts";
import type { Stage } from "../stage.ts";
import { darkness, plinth, surrounds } from "./backdrop.ts";
import { createSubjects, type Dressed } from "./subjects.ts";

// A thing held up close, on a small stage of its own: it floats over a disc of dark stone, a warm light from one side, a cool one behind to
// draw its edge, dust in the air. The page says how far it has been turned and how close to look; it swells into place as it is picked up,
// and shrinks away toward the backpack as it is put in. On the same disc a relic's own little scene plays out, to show what it did.
export interface CloseUp {
  readonly find: Find;
  // How close (1 is all of it, 2.4 as near as it goes).
  readonly near: number;
  readonly over: number;
  // How far it has been turned, in radians: round, and over.
  readonly round: number;
  // Seconds since it was held up; and how far it has gone into the backpack (0 to 1).
  readonly since: number;
  readonly stashed: number;
}

// The scene that shows what a relic did, `since` seconds in.
export interface Played {
  readonly relic: RelicFind;
  readonly since: number;
}

export interface CloseStage {
  // Builds whatever is needed to draw any of it, ahead of time.
  prepare(): Promise<void>;
  play(played: Played, time: number): void;
  show(close: CloseUp, time: number): void;
  // A small picture of something, in its own light, for its place in the backpack.
  picture(find: Find, size: number): HTMLCanvasElement | null;
}

// Past its size and back, as something set down with a bounce.
const swell = (t: number): number => {
  const u = Math.max(0, Math.min(1, t)) - 1;
  return 1 + 2.4 * u * u * u + 1.4 * u * u;
};

export function createCloseStage(stage: Stage, dressed: Dressed): CloseStage {
  const scene = new Scene();
  scene.environment = stage.scene.environment;
  scene.environmentIntensity = 0.55;
  const camera = new PerspectiveCamera(34, 16 / 9, 0.05, 60);
  const warm = new DirectionalLight("#ffe2b8", 2.5);
  warm.position.set(-2.4, 3, 3.2);
  const cool = new DirectionalLight("#8fb8ff", 2.2);
  cool.position.set(2.8, 1.4, -3);
  const own = new PointLight("#ffffff", 5, 8, 1.6);
  own.position.set(0.4, -1.1, 1.3);
  const held = new Group();
  const base = plinth();
  base.position.y = -1.42;
  const little = new Group();
  const dust = createMotes({
    colours: ["#ffd98a", "#fff3cf", "#c9b8ff"],
    count: 90,
    flow: "rise",
    high: 3.4,
    seed: 4_711,
    size: 0.03,
    wide: 2.4,
  });
  dust.points.position.y = -1.6;
  dust.show(1);
  scene.add(
    darkness(),
    held,
    base,
    little,
    dust.points,
    warm,
    cool,
    own,
    new HemisphereLight("#8fa0e8", "#3a2218", 0.8),
  );
  const subjects = createSubjects(dressed);
  const plays = new Map<RelicFind, Diorama>();
  const playOf = (relic: RelicFind): Diorama => {
    const known = plays.get(relic) ?? buildDiorama(relic);
    if (!plays.has(relic)) {
      plays.set(relic, known);
      known.group.visible = false;
      little.add(known.group);
    }
    return known;
  };
  const look = new Vector3();
  const lensFor = (aside: number, up: number): void => {
    const across = 1_000 * camera.aspect;
    camera.setViewOffset(
      across,
      1_000,
      aside * across,
      up * 1_000,
      across,
      1_000,
    );
    surrounds.middle.value.set(-2 * aside, 2 * up);
  };
  const glowing = (colour: string | Color): void => {
    surrounds.glow.value.set(colour);
    own.color.set(colour);
  };
  // Beside the words on a wide screen, over them on a tall one.
  const framed = (close: CloseUp): void => {
    const subject = subjects.of(close.find);
    for (const other of held.children) other.visible = false;
    if (subject.group.parent !== held) held.add(subject.group);
    subject.group.visible = true;
    glowing(subject.glow);
    surrounds.day.value = 0;
    const wide = camera.aspect >= 1.05;
    const gone = smooth(0, 1, close.stashed);
    camera.fov = wide ? 34 : 34 * Math.min(1.7, 1.05 / camera.aspect);
    lensFor(wide ? 0.15 : 0, wide ? 0 : 0.14);
    camera.position.set(0, 0.3, 4.5);
    camera.lookAt(0, -0.12, 0);
    camera.updateProjectionMatrix();
    held.scale.setScalar(
      Math.max(
        0.001,
        swell(close.since / 0.55) * close.near * (1 - 0.92 * gone),
      ),
    );
    subject.group.rotation.set(0, 0, 0);
    subject.group.rotateX(close.over);
    subject.group.rotateY(close.round);
    // Looked at closely, the disc sinks out of the way.
    base.position.y = -1.42 - 1.4 * Math.max(0, close.near - 1);
    base.scale.setScalar(
      Math.max(0.001, smooth(0, 0.4, close.since) * (1 - gone)),
    );
    base.visible = true;
  };
  return {
    async prepare() {
      for (const find of subjects.all()) held.add(subjects.of(find).group);
      for (const relic of subjects.relics) playOf(relic);
      little.children.forEach((one) => (one.visible = true));
      camera.position.set(0, 0.3, 4.5);
      camera.lookAt(0, 0, 0);
      camera.updateMatrixWorld();
      await stage.prepare({ camera, scene });
      for (const one of [...held.children, ...little.children])
        one.visible = false;
    },
    show(close, time) {
      camera.aspect = stage.camera.aspect;
      surrounds.shape.value = camera.aspect;
      little.visible = false;
      held.visible = true;
      framed(close);
      const gone = smooth(0, 1, close.stashed);
      held.position.set(
        2.6 * gone,
        0.05 * Math.sin(time * 1.5) + 1.5 * gone,
        0,
      );
      subjects.of(close.find).update?.(close.since, time);
      stage.render({ camera, exposure: 0.92, scene });
    },
    play({ relic, since }, time) {
      camera.aspect = stage.camera.aspect;
      surrounds.shape.value = camera.aspect;
      const play = playOf(relic);
      for (const other of little.children) other.visible = false;
      play.group.visible = true;
      little.visible = true;
      held.visible = false;
      base.visible = true;
      base.position.y = -1.42;
      base.scale.setScalar(1);
      little.position.y = -1.42;
      glowing(play.glow);
      surrounds.day.value = smooth(0, 0.8, since) * play.day;
      surrounds.sky.value.set(play.sky);
      const { at, fov, to } = play.update(since, time);
      const wide = Math.max(1, 1.5 / camera.aspect);
      camera.fov = Math.min(80, fov * wide);
      lensFor(0, 0);
      camera.position.copy(at).setY(at.y - 1.42);
      camera.lookAt(look.copy(to).setY(to.y - 1.42));
      camera.updateProjectionMatrix();
      stage.render({ camera, exposure: 1.05, scene });
    },
    picture(find, size) {
      camera.aspect = 1;
      surrounds.shape.value = 1;
      little.visible = false;
      held.visible = true;
      framed({
        find,
        near: 1.32,
        over: 0.18,
        round: -0.45,
        since: 9,
        stashed: 0,
      });
      lensFor(0, 0);
      camera.updateProjectionMatrix();
      held.position.set(0, 0, 0);
      base.visible = false;
      dust.points.visible = false;
      subjects.of(find).update?.(9, 0);
      try {
        return stage.still({ camera, scene }, size);
      } finally {
        dust.points.visible = true;
      }
    },
  };
}
