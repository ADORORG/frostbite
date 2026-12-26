import type { Card as GuideCard } from "@frostbite/game-sdk/guide";
import { createGuideLayer } from "@frostbite/game-sdk/guide-layer";
import { isTouchScreen } from "@frostbite/game-sdk/touch";

import type { EffectName } from "../audio.ts";
import { aimOf } from "../rules/act.ts";
import type { PlayState } from "../rules/types.ts";
import { drawMap, mapHeight, mapWidth } from "../screen/map.ts";
import { startingQuality } from "../view/stage.ts";
import type { Find } from "../script/finds.ts";
import type { Apart } from "../view/apart.ts";
import type { StageControl } from "../view/show.ts";
import type { Turned } from "../view/camera.ts";
import { hugLasts } from "../view/body/hug.ts";
import { leapSeconds } from "../view/body/leap.ts";
import { createNudge } from "../view/nudge.ts";
import { hangingOver } from "../view/hanging.ts";
import { createReading } from "../view/reading.ts";
import { createSeating } from "../view/seats.ts";
import { createDepthView, type DepthView } from "../view/view.ts";
import { createDealer } from "./card-deal.ts";
import type { Card, CardMaker } from "./cards.ts";
import { element } from "./elements.ts";
import { createFaces } from "./faces.ts";
import type { Hud } from "./hud.ts";
import type { MomentPanel } from "./moment.ts";
import type { Overlay } from "./overlay.ts";
import { createQuest } from "./quest.ts";
import type { Select } from "./select.ts";
import { createSounding } from "./sounding.ts";
import { createSpeech } from "./speech.ts";
import { type Ground, north } from "./steer.ts";
import { createStepVoice } from "./step-voice.ts";

// The screen and everything over it: the three-dimensional view (made before the platform is joined, since the page answers nobody while
// a part of it is being made) or, where it cannot be drawn or not fast enough to play, the flat map on the screen's own canvas; then
// the prompt and toasts, the moment, the readouts, the card over the screen, and a share card's picture when one is due.
export interface ScreenFrame {
  // What is seen in place of the run while it stands still for it (`aside/`), and whether it does.
  readonly apart?: Apart | null;
  readonly still?: boolean;
  readonly alpha: number;
  readonly best: number;
  // The first-screen card, the card after a run, or nothing.
  readonly card: GuideCard | null;
  readonly previous: PlayState;
  readonly running: boolean;
  // The show at the end: who the player moves on the stage, and where.
  readonly stage?: StageControl | null;
  readonly state: PlayState;
  readonly time: number;
  // How the player has turned the camera.
  readonly turned?: Turned | null;
}

export interface Screen {
  // Makes the three-dimensional view, and answers once all of it is there to be drawn; false where it cannot be made.
  readonly build: () => Promise<boolean>;
  readonly draw: (frame: ScreenFrame) => void;
  // Whether there is a three-dimensional picture; and whether, it having been tried, there is only the map.
  readonly deep: () => boolean;
  readonly flat: () => boolean;
  // The way the camera looks, for steering by the screen.
  readonly forward: () => Ground;
  // A small picture of something found.
  readonly picture: (find: Find) => HTMLCanvasElement | null;
  // The lead jumps (a thing only seen), unless they are still in the air from the last one; whether they did.
  readonly jump: (time: number) => boolean;
  // The lead hugs one of those with them (a thing only seen), unless they are in the middle of one; whether they did.
  readonly hug: (time: number) => boolean;
}

// How long one jump must be over before the next may begin, in milliseconds.
export const jumpMs = 800;

export interface ScreenParts {
  readonly cards: CardMaker;
  readonly hud: Hud;
  readonly moment: MomentPanel;
  readonly onCard: (card: Card) => void;
  readonly overlay: Overlay;
  readonly select: Select;
  readonly sfx: (effect: EffectName) => void;
}

export function createScreen(parts: ScreenParts): Screen {
  const screen = element("screen", "canvas");
  const world = element("world", "canvas");
  const layer = createGuideLayer(screen);
  screen.width = mapWidth;
  screen.height = mapHeight;
  let depth: DepthView | null = null;
  let flat: CanvasRenderingContext2D | null = null;
  let tried = false;
  let jumpedAt: number | null = null;
  let huggedAt: number | null = null;
  // Whether the way on is shown, the lead having stood still: worked out once a frame for the picture and for the words over it.
  const nudge = createNudge();
  const deal = createDealer();
  const dealing: Card[] = [];
  const sounding = createSounding(parts.sfx);
  // What the lead looks at closely, worked out as the view works it out, for the words over the screen.
  const reading = createReading();
  const faces = createFaces((hero) => depth?.portrait(hero, true) ?? null);
  const speech = createSpeech(parts.sfx, faces);
  const quest = createQuest();
  const stepVoice = createStepVoice(parts.sfx, faces);
  let drawnAt = 0;
  let closely = false;
  const seating = createSeating();
  return {
    async build() {
      const made = createDepthView(
        world,
        startingQuality(isTouchScreen(), navigator.hardwareConcurrency || 4),
      );
      try {
        await made?.ready;
        depth = made;
      } catch {
        // Whatever stopped it being made, there is still the map to play on.
        depth = null;
      }
      tried = true;
      world.hidden = depth === null;
      flat = depth === null ? screen.getContext("2d") : null;
      return depth !== null;
    },
    deep: () => depth !== null,
    flat: () => tried && depth === null,
    picture: (find) => depth?.picture(find, 264) ?? null,
    draw(frame) {
      const { state } = frame;
      const still = frame.still === true;
      const chosen = parts.select.chosen();
      const sat = seating.update(state, 0) !== null;
      const tugging = nudge.update(state, sat || closely);
      if (!still) sounding.update(frame.running ? state : null, frame.time);
      const look = reading.update(
        state,
        Math.max(0, Math.min(0.1, (frame.time - drawnAt) / 1_000)),
      );
      closely = look !== null;
      drawnAt = frame.time;
      // Nobody talks over a film, or over what is being looked at.
      if (!still)
        speech.show(
          frame.running ? state : null,
          frame.time,
          tugging,
          state.moment !== null || look !== null,
          parts.overlay.captions(),
        );
      if (depth !== null)
        depth.show({
          alpha: frame.alpha,
          apart: frame.apart ?? null,
          previous: frame.previous,
          hugged: huggedAt === null ? null : (frame.time - huggedAt) / 1000,
          jumped: jumpedAt === null ? null : (frame.time - jumpedAt) / 1000,
          select: chosen,
          stage: frame.stage ?? null,
          state,
          talking: speech.talking(),
          tugging,
          turned: frame.turned ?? null,
        });
      else if (flat !== null) drawMap(flat, state, chosen, frame.time / 1000);
      if (depth !== null) for (const heard of depth.sounds()) parts.sfx(heard);
      // The picture for a share card is taken straight after the screen is drawn, while the frame is still there to copy.
      // A film is as good a place for one as any; a thing held up close is not.
      const card =
        still && frame.apart?.kind !== "film"
          ? null
          : parts.cards.snap(
              depth !== null ? world : flat === null ? null : screen,
              frame.time,
              (hero) => depth?.portrait(hero) ?? null,
            );
      if (card !== null) {
        dealing.push(card);
        parts.onCard(card);
      }
      // Dealt where it can be seen.
      const next = still ? undefined : dealing.shift();
      if (next !== undefined) {
        deal(next.faces);
        parts.sfx("card");
      }
      const aim = aimOf(state);
      parts.overlay.show(
        state,
        frame.time,
        depth === null ? null : look,
        aim === null ? null : (depth?.spot(hangingOver(aim)) ?? null),
        speech.up() || state.moment !== null,
      );
      quest(frame.running ? state : null);
      parts.moment.show(state);
      if (!still) stepVoice.show(state);
      parts.hud.show(state, frame.best, frame.running);
      // With the backpack open over it, the card of the run waits behind.
      layer.show(still ? null : frame.card);
    },
    forward: () => depth?.forward() ?? north,
    hug(time) {
      if (huggedAt !== null && time - huggedAt < hugLasts * 1_000) return false;
      huggedAt = time;
      return true;
    },
    jump(time) {
      if (jumpedAt !== null && time - jumpedAt < jumpMs) return false;
      jumpedAt = time;
      sounding.lands(time + (leapSeconds(0) - 0.12) * 1000);
      return true;
    },
  };
}
