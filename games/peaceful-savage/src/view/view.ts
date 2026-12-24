import {
  AdditiveBlending,
  Mesh,
  MeshBasicMaterial,
  TorusGeometry,
  Vector3,
} from "three";

import type { EffectName } from "../audio.ts";
import { type HeroId, heroIds } from "../rules/constants.ts";
import { isHero } from "../rules/moment.ts";
import type { PlayState } from "../rules/types.ts";
import type { Speaker } from "../script/speech.ts";
import { assemble, type Parts } from "./assemble.ts";
import { facesOf, focusOf, intentOf } from "./attention.ts";
import { createHeld } from "./book/held.ts";
import { bounds, trunks } from "./bounds.ts";
import { createCameraRig, type Intent, type Turned } from "./camera.ts";
import type { Placed } from "./family.ts";
import { farewellShot } from "./farewell.ts";
import { partWays } from "./part-ways.ts";
import { createReading } from "./reading.ts";
import type { StageControl } from "./show.ts";
import { createStage, qualities, type Stage } from "./stage.ts";
import { groundAt } from "./world/meadow.ts";

// The three-dimensional view of a run: the stage, the world and the family on it, and the camera that knows them. It reads the state the
// rules keep (and the one before it, to ease between ticks) and changes nothing. Where there is no WebGL 2 it is not made, and the
// screen draws a flat map instead.
export interface ViewFrame {
  // How far between the previous tick and this one the frame falls (0 to 1).
  readonly alpha: number;
  readonly previous: PlayState;
  // The one shown in front on the turntable while nobody leads.
  readonly select: HeroId;
  // The seconds since the player last jumped (null before any jump); a jump is only seen.
  readonly jumped?: number | null;
  // The show at the end: who the player moves on the stage, and where.
  readonly stage?: StageControl | null;
  readonly state: PlayState;
  // Who is talking now, if any of the family is.
  readonly talking?: Speaker | null;
  // Whether the way on is shown, the lead having stood still.
  readonly tugging?: boolean;
  // How the player has turned the camera.
  readonly turned?: Turned | null;
}

export interface DepthView {
  // The way the camera looks across the ground (x and z, not of any length), for steering by the screen.
  forward(): { readonly x: number; readonly z: number };
  // One of the family alone, on nothing, as they are dressed now, for a card (or only their face, `close`); null before they are made.
  portrait(hero: HeroId, close?: boolean): HTMLCanvasElement | null;
  // Settles once the world and the family are made and the picture can be drawn.
  readonly ready: Promise<void>;
  show(frame: ViewFrame): void;
  // What has just been heard in the world, once.
  sounds(): readonly EffectName[];
  // Where a place in the world is seen, across and down the picture in shares of it; null where it is not in the picture.
  spot(at: Vector3): { readonly x: number; readonly y: number } | null;
}

// Whether motion is to be kept down.
const still = (): boolean =>
  "matchMedia" in globalThis &&
  globalThis.matchMedia("(prefers-reduced-motion: reduce)").matches;

const grounded = (one: Placed): Placed => ({
  ...one,
  at: one.at.clone().setY(one.at.y + groundAt(one.at.x, one.at.z)),
});

export function createDepthView(
  canvas: HTMLCanvasElement,
  step: number,
  now: () => number = () => performance.now(),
): DepthView | null {
  const quality = qualities[step] ?? qualities[1];
  if (quality === undefined) return null;
  const stage: Stage | null = createStage(canvas, quality);
  if (stage === null) return null;
  // The world and the family are made a part at a time, and nothing is drawn until they are (`assemble.ts`).
  let parts: Parts | null = null;
  const ready = assemble(stage).then((made) => {
    parts = made;
  });
  const rig = createCameraRig();
  // What the lead looks at closely: a book from the shelves, a clue, a relic.
  const reading = createReading();
  const held = createHeld();
  stage.scene.add(held.group);
  const chosenRing = new Mesh(
    new TorusGeometry(1, 0.035, 8, 48),
    new MeshBasicMaterial({
      blending: AdditiveBlending,
      color: "#ffc74a",
      depthWrite: false,
      transparent: true,
    }),
  );
  chosenRing.rotation.x = Math.PI / 2;
  stage.scene.add(chosenRing);
  let last: number | null = null;
  let restUntil = 0;
  let leading = false;
  let wasFarewell = false;
  let wasIntent: Intent = "select";
  let endedAt: number | null = null;
  const looking = new Vector3();
  const seen = new Vector3();
  return {
    ready,
    forward() {
      stage.camera.getWorldDirection(looking);
      return { x: looking.x, z: looking.z };
    },
    portrait(hero, close = false) {
      return parts === null
        ? null
        : stage.portrait(
            parts.family.characters[hero],
            parts.tones[hero],
            close,
          );
    },
    sounds: () => parts?.world.sounds() ?? [],
    spot(at) {
      if (parts === null) return null;
      seen.copy(at).project(stage.camera);
      return seen.z > 1 || Math.abs(seen.x) > 1 || Math.abs(seen.y) > 1
        ? null
        : { x: (seen.x + 1) / 2, y: (1 - seen.y) / 2 };
    },
    show(frame) {
      // A slow picture (one drawn in software, where a frame can take a second) is drawn at most a third of the time, resting twice as
      // long as the last one took, so the page always has time to answer the player.
      const started = now();
      if (parts === null || started < restUntil) return;
      const { family, sight, tones, world } = parts;
      const time = now() / 1000;
      stage.fit(last === null ? 0 : (time - last) * 1_000);
      const dt =
        last === null ? 1 / 60 : Math.min(0.1, Math.max(0, time - last));
      last = time;
      const { state } = frame;
      const focus = focusOf(state);
      // The end of a run plays out over some seconds: the lit tree's farewell (the family flies off), or a lead gone grey.
      const kind =
        state.cause === "lit" || state.cause === "grey" ? state.cause : null;
      endedAt = kind === null ? null : (endedAt ?? time);
      const ending = { kind, since: endedAt === null ? 0 : time - endedAt };
      const look = reading.update(state, dt);
      for (const hero of heroIds)
        family.characters[hero].talk(frame.talking === hero ? 1 : 0);
      family.update({
        ...frame,
        look,
        camera: stage.camera.position.clone(),
        dt,
        ending,
        lookAt: focus,
        time,
      });
      const lead = family.lead();
      const eyes = held.update(
        look,
        lead === null ? null : grounded(lead),
        time,
        stage.camera.aspect,
      );
      const sitting = family.sitting();
      const hands =
        lead === null
          ? []
          : [
              family.characters[lead.hero].hand("L"),
              family.characters[lead.hero].hand("R"),
            ];
      world.update({
        dt,
        ending,
        hands,
        lead,
        camera: stage.camera.position,
        looking: stage.camera.getWorldDirection(looking),
        car: family.played()?.car ?? null,
        marked: family.played()?.marked ?? null,
        others: family.companions(),
        sparkyAt: family.played()?.sparky ?? null,
        state,
        swing: sitting?.angle ?? 0,
        taken: look?.at.kind === "book" ? look.at.book : null,
        time,
        tugging: frame.tugging === true,
      });
      // The farewell is filmed at home whatever happened on the hill: the camera cuts there as it begins.
      const farewelling = ending.kind === "lit";
      if (farewelling !== wasFarewell) rig.cut();
      wasFarewell = farewelling;
      // Sitting down, the camera comes round to the front; on the swing it stands off to the side to see the whole arc.
      const intent = farewelling
        ? "farewell"
        : eyes !== null && look !== null && look.near > 0.12
          ? "read"
          : sitting === null
            ? intentOf(state)
            : sitting.seat.kind;
      // On the hill the camera cuts, on the beat, between the hands and the snake.
      const pair = [intent, wasIntent];
      if (pair.includes("hands") && pair.includes("finale")) rig.cut();
      wasIntent = intent;
      // Where the family stands is on the ground, which rises on the hill: the camera's heights are measured from it.
      const placed = grounded(lead ?? family.chosen(frame.select));
      const shot = farewelling
        ? farewellShot(
            ending.since,
            family.middle(),
            family.played()?.car?.aboard === true
              ? (family.played()?.car?.high ?? 0)
              : 0,
          )
        : null;
      const framed =
        shot === null
          ? placed
          : { ...placed, at: shot.anchor, height: shot.height, yaw: 0 };
      if ((lead !== null) !== leading) rig.cut();
      leading = lead !== null;
      if (!still()) rig.shake(world.shaking());
      const [left, right] = hands;
      const kindOf = state.moment?.kind;
      const other = kindOf !== undefined && isHero(kindOf) ? kindOf : null;
      const making = intent === "making";
      const glass = kindOf === "mirror" && focus !== null && focus.z > 0;
      rig.update({
        camera: stage.camera,
        dt,
        focus:
          intent === "finale"
            ? world.snake
            : intent === "select"
              ? family.stand().at
              : focus,
        faces: facesOf(state),
        framed: eyes,
        framing: shot,
        glass,
        ground: groundAt,
        group: family.companions().map(grounded),
        hands:
          left === undefined || right === undefined
            ? null
            : left.clone().lerp(right, 0.5),
        intent,
        lead: framed,
        other: other === null ? null : family.characters[other].joint("head"),
        seat: sitting?.seat ?? null,
        turned: frame.turned ?? null,
        walking: state.moving >= 0,
        walls: making ? [...bounds, ...trunks] : bounds,
      });
      stage.lens(stage.camera.fov);
      partWays(
        family,
        tones,
        stage.camera.position,
        lead === null || farewelling || state.cause === "lit"
          ? null
          : (making || glass) && focus !== null
            ? focus
            : framed.at.clone().setY(framed.at.y + framed.height * 0.7),
        [state.lead, other],
        dt,
      );
      // The one who would lead stands in a ring of gold on the lawn.
      chosenRing.visible = intent === "select";
      if (chosenRing.visible) {
        const { at } = family.chosen(frame.select);
        chosenRing.position.set(at.x, groundAt(at.x, at.z) + 0.05, at.z);
        chosenRing.scale.setScalar(0.55 + Math.sin(time * 2.4) * 0.04);
      }
      stage.follow(framed.at);
      stage.warm(world.warmth);
      stage.camera.updateMatrixWorld();
      stage.scene.updateMatrixWorld();
      sight(stage.camera);
      stage.render();
      const took = now() - started;
      restUntil = took > 40 ? now() + took * (stage.software ? 3 : 2) : 0;
    },
  };
}
