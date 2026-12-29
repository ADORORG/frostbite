import { Group, Vector3 } from "three";

import type { EffectName } from "../audio.ts";
import { type HeroId, heroIds } from "../rules/constants.ts";
import type { PlayState } from "../rules/types.ts";
import type { Acting } from "./acting.ts";
import { buildCharacter, type Character } from "./body/character.ts";
import type { Tone } from "./palette.ts";
import { playFarewell, type Played } from "./family-farewell.ts";
import { createLed } from "./family-led.ts";
import type { Cast } from "./films/films.ts";
export { yawOf } from "./family-led.ts";
import type { Shown } from "./family-seat.ts";
import { farewell } from "./farewell.ts";
import { gazeOf } from "./gaze.ts";
import { createLineUp, placeInLine, standAt } from "./line-up.ts";
import type { Look } from "./reading.ts";
import type { Sitting } from "./seats.ts";
import type { StageControl } from "./show.ts";
import type { Ending } from "./world-frame.ts";
import { groundAt } from "./world/meadow.ts";

// The family in the world: the lead where the rules put them (eased between ticks), the found close at the lead's sides (on the lead's
// path through doorways) or round them in a huddle, the lost at their own places, busy and troubled; and before anyone leads, a line-up.
export interface Placed {
  readonly at: Vector3;
  readonly height: number;
  readonly hero: HeroId;
  readonly yaw: number;
}

export interface FamilyFrame {
  readonly alpha: number;
  readonly camera: Vector3;
  // The film they are in, if one plays: where each is, and what they do (null for one who is not in it); and what is done once all of them
  // are posed.
  readonly cast?: ((hero: HeroId) => Cast | null) | null;
  readonly posed?: (() => void) | null;
  readonly dt: number;
  // How the run ended, if it has, and the seconds since.
  readonly ending: Ending;
  // The seconds since the player last jumped (null before any jump).
  readonly jumped?: number | null;
  // The seconds since the player last asked for a hug (null before any).
  readonly hugged?: number | null;
  // What the lead holds up to look at, if anything (see reading.ts).
  readonly look?: Look | null;
  readonly lookAt: Vector3 | null;
  readonly previous: PlayState;
  // The one stepped out of the line-up while nobody leads.
  readonly select: HeroId;
  // The show at the end: who the player moves on the stage, and where (see show.ts).
  readonly stage?: StageControl | null;
  readonly state: PlayState;
  readonly time: number;
}

export interface Family {
  readonly characters: Readonly<Record<HeroId, Character>>;
  readonly group: Group;
  // The lead, and the found who walk with them.
  companions(): readonly Placed[];
  lead(): Placed | null;
  // Where the line-up stands, and where the chosen one steps out to.
  stand(): Placed;
  // The middle of the four of them, where they stand.
  middle(): Vector3;
  // What the farewell did this frame (where Sparky is, who the player moves on the stage), while it plays.
  played(): Played | null;
  // Whom the lead holds in a hug this frame, if anyone.
  hugging(): Placed | null;
  // The seat the lead sits on this frame, if any (see seats.ts).
  sitting(): Sitting | null;
  // What has just been heard of them, once.
  sounds(): readonly EffectName[];
  chosen(hero: HeroId): Placed;
  update(frame: FamilyFrame): void;
}

// Where one of the family is and faces, eased frame by frame.
export interface Spot {
  readonly at: Vector3;
  set: boolean;
  yaw: number;
}

// Puts one of the family at a place, facing a way, doing something (see `move` below).
export type Move = (
  hero: HeroId,
  to: Vector3,
  yaw: number,
  acting: Acting,
  frame: FamilyFrame,
  how: "ease" | "follow" | "snap",
  more?: Pick<Shown, "after" | "ground" | "lean" | "lift" | "still"> &
    Pick<Cast, "jacket" | "shine">,
) => Placed;

const origin = new Vector3();

const ease = (from: number, to: number, value: number): number => {
  const t = Math.max(0, Math.min(1, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

const turnToward = (
  from: number,
  to: number,
  rate: number,
  dt: number,
): number => {
  const gap = Math.atan2(Math.sin(to - from), Math.cos(to - from));
  return from + gap * (1 - Math.exp(-rate * dt));
};

// Each of the family has a colour of their own, so a lead greyed by poor choices greys alone.
export type Tones = Record<HeroId, Tone>;
export const familyTones = (): Tones => ({
  ali: { fade: { value: 1 }, value: 1 },
  heerah: { fade: { value: 1 }, value: 1 },
  kai: { fade: { value: 1 }, value: 1 },
  zora: { fade: { value: 1 }, value: 1 },
});

// The family, from its four made ahead (one at a time, so the page can answer between them: `assemble.ts`) with their tones, or made
// here all at once.
export function buildFamily(
  detail: number,
  hairAmount: number,
  made?: { characters: Record<HeroId, Character>; tones: Tones },
): Family {
  const tones = made?.tones ?? familyTones();
  const characters =
    made?.characters ??
    (Object.fromEntries(
      heroIds.map((hero) => [
        hero,
        buildCharacter(hero, { detail, hairAmount, tone: tones[hero] }),
      ]),
    ) as Record<HeroId, Character>);
  const group = new Group();
  group.name = "family";
  for (const hero of heroIds) group.add(characters[hero].root);
  // Where each is and faces, eased frame by frame.
  const spots = Object.fromEntries(
    heroIds.map((hero) => [hero, { at: new Vector3(), set: false, yaw: 0 }]),
  ) as Record<HeroId, Spot>;
  let leadPlaced: Placed | null = null;
  let walking: readonly Placed[] = [];
  let played: Played | null = null;
  let sat: Sitting | null = null;
  let held: Placed | null = null;
  let filmed = false;
  // Puts one of the family at a place and a facing: `ease` glides both there, `follow` takes the place as it is (already eased between
  // ticks) and turns toward the facing, `snap` jumps to both. `more` is what a seat, the swing or a jump adds (see family-seat.ts).
  const move: Move = (hero, to, yaw, acting, frame, how, more) => {
    const spot = spots[hero];
    const was = spot.at.clone();
    const known = spot.set;
    const jump = how === "snap" || !known;
    if (jump || how === "follow") spot.at.copy(to);
    else spot.at.lerp(to, 1 - Math.exp(-9 * frame.dt));
    const before = spot.yaw;
    spot.yaw = jump ? yaw : turnToward(spot.yaw, yaw, 9, frame.dt);
    spot.set = true;
    const speed =
      known && !jump ? was.distanceTo(spot.at) / Math.max(1e-3, frame.dt) : 0;
    const character = characters[hero];
    character.place(spot.at.x, spot.at.z, spot.yaw);
    if (acting.singing === true) character.talk(0.9);
    character.update({
      dt: frame.dt,
      expression: acting.expression,
      ground: more?.ground ?? groundAt,
      lookAt: gazeOf(hero, frame, frame.state.lead, characters, speed),
      moving: acting.moving,
      pose: acting.pose,
      poseArms: acting.arms,
      shut: acting.shut,
      speed: more?.still === true ? 0 : Math.min(4, speed),
      time: frame.time,
      turn: (spot.yaw - before) / Math.max(1e-3, frame.dt),
    });
    // On the ground and upright, unless a seat, the swing or a jump says otherwise (the farewell lifts them itself, after this).
    character.fly(more?.lift ?? origin, null, more?.lean ?? 0);
    acting.after?.(character);
    character.eat(acting.holds ?? null, acting.mouth);
    more?.after?.(character);
    // The ancestors pour into the family's jackets once the tree is lit, and light them up.
    const lit = frame.ending.kind === "lit";
    const shine = lit
      ? ease(farewell.shine[0], farewell.shine[1], frame.ending.since)
      : 0;
    character.glow(lit ? 1 : frame.state.spark / 100);
    character.dress(more?.jacket ?? frame.state.jackets, more?.shine ?? shine);
    return {
      at: spot.at.clone(),
      height: character.height,
      hero,
      yaw: spot.yaw,
    };
  };
  const led = createLed(characters, spots, move);
  const lineUp = createLineUp(characters, move);
  return {
    characters,
    companions: () => walking,
    group,
    hugging: () => held,
    lead: () => leadPlaced,
    played: () => played,
    sitting: () => sat,
    sounds: led.sounds,
    middle: () =>
      heroIds
        .reduce((sum, hero) => sum.add(spots[hero].at), new Vector3())
        .divideScalar(heroIds.length),
    stand() {
      return {
        at: standAt.clone(),
        height: 1.5,
        hero: heroIds[0],
        yaw: Math.PI,
      };
    },
    // Where the chosen one stands in the line-up.
    chosen(hero) {
      return {
        at: placeInLine(hero, true),
        height: characters[hero].height,
        hero,
        yaw: Math.PI,
      };
    },
    update(frame) {
      const { state } = frame;
      const lead = state.lead;
      played = null;
      held = null;
      const cast = frame.cast ?? null;
      // Into a film and out of it they are simply there: nobody walks from the one to the other.
      if (filmed !== (cast !== null))
        for (const hero of heroIds) spots[hero].set = false;
      filmed = cast !== null;
      if (cast !== null) {
        sat = null;
        walking = [];
        for (const hero of heroIds) {
          const part = cast(hero);
          characters[hero].root.visible = part !== null;
          tones[hero].value = 1;
          if (part === null) continue;
          const placed = move(
            hero,
            part.at,
            part.yaw,
            part.acting,
            frame,
            "follow",
            part,
          );
          if (hero === lead) leadPlaced = placed;
        }
        frame.posed?.();
        return;
      }
      for (const hero of heroIds) characters[hero].root.visible = true;
      if (lead === null) {
        lineUp(frame);
        leadPlaced = null;
        walking = [];
        sat = null;
        led.reset();
        return;
      }
      if (frame.ending.kind === "lit") {
        played = playFarewell(lead, frame, characters, move);
        leadPlaced = played.lead;
        walking = [];
        sat = null;
        return;
      }
      // Each of the family has their own colour: the lead's is greyed a step for each poor choice, and all of it when they have gone grey.
      for (const hero of heroIds) tones[hero].value = 1;
      tones[lead].value =
        frame.ending.kind === "grey"
          ? 1 - ease(0, 2.5, frame.ending.since) * 0.95
          : 1 - state.greyed * 0.27;
      const shown = led.play(lead, frame);
      leadPlaced = shown.lead;
      walking = shown.walking;
      sat = shown.sitting;
      held = shown.hugged;
    },
  };
}
