import { type PerspectiveCamera, Vector3 } from "three";

import type { HeroId } from "../rules/constants.ts";
import { isHero } from "../rules/moment.ts";
import type { PlayState } from "../rules/types.ts";
import type { Parts } from "./assemble.ts";
import { facesOf, intentOf } from "./attention.ts";
import type { Framed } from "./book/held.ts";
import { shell } from "../rules/layout.ts";
import { bounds, trunks } from "./bounds.ts";
import { createCameraRig, type Intent, type Turned } from "./camera.ts";
import { ceilingAt, indoors } from "./ceiling.ts";
import { chosenRing } from "./chosen-ring.ts";
import type { Placed } from "./family.ts";
import { farewellShot } from "./farewell.ts";
import { shootFilm, type Shooting, whole } from "./filming.ts";
import { partWays } from "./part-ways.ts";
import type { Stage } from "./stage.ts";
import type { Ending } from "./world-frame.ts";
import { groundAt } from "./world/meadow.ts";
import { peeringOf } from "./world/swinging.ts";

// Whoever holds the camera: they choose the shot each frame asks for (walking behind the lead, a moment's own, a seat, the farewell's), cut
// where a cut belongs, hand it over to a film while one plays, and see that nobody stands in the way of who it is of.
export interface Seeing {
  readonly dt: number;
  readonly ending: Ending;
  // The lead's own eyes on what they read, and how far up before them it is.
  readonly eyes: Framed | null;
  readonly near: number;
  readonly focus: Vector3 | null;
  readonly hands: readonly Vector3[];
  readonly lead: Placed | null;
  readonly parts: Parts;
  readonly select: HeroId;
  readonly shooting: Shooting | null;
  readonly state: PlayState;
  readonly time: number;
  readonly turned: Turned | null;
}

export interface Operator {
  // The next frame is a shot of its own.
  cut(): void;
  frame(input: Seeing): void;
}

// Whether motion is to be kept down.
const still = (): boolean =>
  "matchMedia" in globalThis &&
  globalThis.matchMedia("(prefers-reduced-motion: reduce)").matches;

// Where a film's camera looks, on the ground some way before it: its shadows are wanted there.
const middleOf = (camera: PerspectiveCamera): Vector3 =>
  camera
    .getWorldDirection(new Vector3())
    .multiplyScalar(6)
    .add(camera.position)
    .setY(0);

export const grounded = (one: Placed): Placed => ({
  ...one,
  at: one.at.clone().setY(one.at.y + groundAt(one.at.x, one.at.z)),
});

export function createOperator(stage: Stage): Operator {
  const rig = createCameraRig();
  const ring = chosenRing();
  stage.scene.add(ring.mesh);
  let leading = false;
  let wasFarewell = false;
  let wasIntent: Intent = "select";
  return {
    cut: rig.cut,
    frame(input) {
      const { dt, ending, eyes, focus, hands, lead, near, shooting, state } =
        input;
      const { family, tones, world } = input.parts;
      const { time } = input;
      const sitting = family.sitting();
      const hugged = family.hugging();
      // The farewell is filmed at home whatever happened on the hill: the camera cuts there as it begins.
      const farewelling = ending.kind === "lit";
      if (farewelling !== wasFarewell) rig.cut();
      wasFarewell = farewelling;
      // Sitting down, the camera comes round to the front; on the swing it stands off to the side to see the whole arc.
      const intent = farewelling
        ? "farewell"
        : eyes !== null && near > 0.12
          ? "read"
          : sitting !== null
            ? sitting.seat.kind
            : hugged !== null
              ? "talk"
              : intentOf(state);
      // On the hill the camera cuts, on the beat, between the hands and the snake.
      const pair = [intent, wasIntent];
      if (pair.includes("hands") && pair.includes("finale")) rig.cut();
      wasIntent = intent;
      // Where the family stands is on the ground, which rises on the hill: the camera's heights are measured from it.
      const placed = grounded(lead ?? family.chosen(input.select));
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
      const other =
        hugged?.hero ??
        (kindOf !== undefined && isHero(kindOf) ? kindOf : null);
      const making = intent === "making";
      const peering = intent === "peer" ? peeringOf(state) : null;
      const glass = kindOf === "mirror" && focus !== null && focus.z > 0;
      rig.update({
        camera: stage.camera,
        ceiling: ceilingAt,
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
        inside: indoors(framed.at.x, framed.at.z),
        intent,
        lead: framed,
        other:
          hugged !== null
            ? grounded(hugged).at.add(new Vector3(0, hugged.height * 0.88, 0))
            : other === null
              ? null
              : family.characters[other].joint("head"),
        peering,
        seat: sitting?.seat ?? null,
        turned: input.turned,
        walking: state.moving >= 0,
        solid: shell,
        walls: making ? [...bounds, ...trunks] : bounds,
      });
      if (shooting !== null) {
        const look = shootFilm(shooting, stage.camera);
        rig.cut();
        whole(tones);
        if (shooting.direction.clears === true)
          partWays(family, tones, stage.camera.position, look, [], 1);
      }
      stage.lens(stage.camera.fov);
      if (shooting === null)
        partWays(
          family,
          tones,
          stage.camera.position,
          lead === null || farewelling || state.cause === "lit"
            ? null
            : peering !== null
              ? peering.look
              : (making || glass) && focus !== null
                ? focus
                : framed.at.clone().setY(framed.at.y + framed.height * 0.7),
          [state.lead, other],
          dt,
        );
      ring.show(
        intent === "select" && shooting === null
          ? family.chosen(input.select).at
          : null,
        time,
      );
      stage.follow(shooting === null ? framed.at : middleOf(stage.camera));
    },
  };
}
