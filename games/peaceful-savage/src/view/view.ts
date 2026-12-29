import { Vector3 } from "three";

import type { EffectName } from "../audio.ts";
import { type HeroId, heroIds } from "../rules/constants.ts";
import type { PlayState } from "../rules/types.ts";
import type { Speaker } from "../script/speech.ts";
import type { Find } from "../script/finds.ts";
import { type Apart, type Aside, createAside } from "./apart.ts";
import { assemble, type Parts } from "./assemble.ts";
import { focusOf } from "./attention.ts";
import { createHeld } from "./book/held.ts";
import type { Turned } from "./camera.ts";
import { createFilming, type Filming } from "./filming.ts";
import { createOperator, grounded } from "./operator.ts";
import { createReading } from "./reading.ts";
import type { StageControl } from "./show.ts";
import { createStage, qualities, type Stage } from "./stage.ts";

// The three-dimensional view of a run: the stage, the world and the family on it, and the camera that knows them. It reads the state the
// rules keep (and the one before it, to ease between ticks) and changes nothing. Where there is no WebGL 2 it is not made, and the
// screen draws a flat map instead.
export interface ViewFrame {
  // What is seen in place of the run, while it stands still for it.
  readonly apart?: Apart | null;
  // How far between the previous tick and this one the frame falls (0 to 1).
  readonly alpha: number;
  readonly previous: PlayState;
  // The one shown in front on the turntable while nobody leads.
  readonly select: HeroId;
  // The seconds since the player last jumped (null before any jump); a jump is only seen.
  readonly jumped?: number | null;
  // The seconds since the player last asked for a hug (null before any); a hug is only seen.
  readonly hugged?: number | null;
  // The show at the end: who the player moves on the stage, and where.
  readonly stage?: StageControl | null;
  readonly state: PlayState;
  // Who is talking now, if any of the family is.
  readonly talking?: Speaker | null;
  // Whether the way on is shown, the lead having stood still.
  readonly tugging?: boolean;
  // How the player has turned the camera.
  readonly turned?: Turned | null;
  // A part of the farewell to stand in, in seconds, whatever it has come to: for a picture of one the player has gone past.
  readonly part?: number | null;
}

export interface DepthView {
  // The way the camera looks across the ground (x and z, not of any length), for steering by the screen.
  forward(): { readonly x: number; readonly z: number };
  // One of the family alone, on nothing, as they are dressed now, for a card (or only their face, `close`); null before they are made.
  portrait(hero: HeroId, close?: boolean): HTMLCanvasElement | null;
  // A small picture of something found, for its place in the backpack; null before it can be drawn.
  picture(find: Find, size: number): HTMLCanvasElement | null;
  // Settles once the world and the family are made and the picture can be drawn.
  readonly ready: Promise<void>;
  // Draws it; false where this frame was let go by.
  show(frame: ViewFrame): boolean;
  // What has just been heard in the world, once.
  sounds(): readonly EffectName[];
  // Where a place in the world is seen, across and down the picture in shares of it; null where it is not in the picture.
  spot(at: Vector3): { readonly x: number; readonly y: number } | null;
}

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
  const operator = createOperator(stage);
  // A book from the shelves, being read.
  const reading = createReading();
  const held = createHeld();
  stage.scene.add(held.group);
  // What is seen in place of the run while it stands still: things held up close, and films.
  let aside: Aside | null = null;
  let filming: Filming | null = null;
  let leader: HeroId = "kai";
  const ready = assemble(stage, async (made, rest) => {
    filming = createFilming(made);
    stage.scene.add(filming.extras.group);
    aside = createAside(stage, made, () => leader);
    await aside.prepare(rest);
  }).then((made) => {
    parts = made;
  });
  let last: number | null = null;
  let restUntil = 0;
  let endedAt: number | null = null;
  let standing: number | null = null;
  const looking = new Vector3();
  const seen = new Vector3();
  return {
    ready,
    picture: (find, size) =>
      parts === null ? null : (aside?.picture(find, size) ?? null),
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
    sounds: () =>
      parts === null ? [] : [...parts.world.sounds(), ...parts.family.sounds()],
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
      if (parts === null || started < restUntil) return false;
      const { family, sight, world } = parts;
      const time = now() / 1000;
      stage.fit(last === null ? 0 : (time - last) * 1_000);
      const dt =
        last === null ? 1 / 60 : Math.min(0.1, Math.max(0, time - last));
      last = time;
      const { state } = frame;
      leader = state.lead ?? frame.select;
      const apart = frame.apart ?? null;
      const done = (): void => {
        const took = now() - started;
        restUntil = took > 40 ? now() + took * (stage.software ? 3 : 2) : 0;
      };
      if (aside?.draw(apart, time) === true) {
        done();
        return true;
      }
      const shooting =
        filming?.frame(
          apart?.kind === "film" ? apart.film : null,
          state,
          time,
        ) ?? null;
      const focus = focusOf(state);
      // The end of a run plays out over some seconds: the lit tree's farewell (the family flies off), or a lead gone grey.
      const kind =
        shooting === null && (state.cause === "lit" || state.cause === "grey")
          ? state.cause
          : null;
      const part = frame.part ?? null;
      if (part !== null) endedAt = time - part;
      if (part !== standing) operator.cut();
      standing = part;
      endedAt =
        kind === null
          ? null
          : (endedAt ?? time - (kind === "lit" ? (filming?.begun() ?? 0) : 0));
      const ending = { kind, since: endedAt === null ? 0 : time - endedAt };
      const look = reading.update(state, dt);
      for (const hero of heroIds)
        family.characters[hero].talk(frame.talking === hero ? 1 : 0);
      family.update({
        ...frame,
        ...shooting?.cast,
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
      const told =
        shooting?.told() ??
        filming?.kept(state, ending.kind === "lit" ? ending.since : null) ??
        null;
      world.update({
        told,
        dt,
        ending,
        hands,
        lead,
        camera: stage.camera.position,
        looking: stage.camera.getWorldDirection(looking),
        car: family.played()?.car ?? null,
        marked: family.played()?.marked ?? null,
        others: family.companions(),
        sparkyAt: told?.sparkyAt ?? family.played()?.sparky ?? null,
        state,
        swing: sitting?.angle ?? 0,
        taken: look?.at.book ?? null,
        time,
        tugging: frame.tugging === true && shooting === null,
      });
      filming?.extras.update(shooting?.scene ?? null);
      operator.frame({
        dt,
        ending,
        eyes,
        focus,
        hands,
        lead,
        near: look?.near ?? 0,
        parts,
        select: frame.select,
        shooting,
        state,
        time,
        turned: frame.turned ?? null,
      });
      stage.warm(world.warmth);
      stage.camera.updateMatrixWorld();
      stage.scene.updateMatrixWorld();
      sight(stage.camera);
      stage.render();
      done();
      return true;
    },
  };
}
