import { Bone, BufferGeometry, Color, type SkinnedMesh } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

import type { Look } from "../../roster/looks.ts";
import type { Wrestler } from "../../roster/index.ts";
import { ball } from "../shapes.ts";
import { blingOf } from "../body/bling.ts";
import type { Body, BodyOptions } from "../body/build.ts";
import { emblemMaterial } from "../body/emblem.ts";
import { wornOf } from "../body/extras.ts";
import { faceOf } from "../body/face.ts";
import { gearOf } from "../body/gear.ts";
import { gripSpace, heldOf } from "../body/held.ts";
import { headOf, type HeadPlan } from "../body/heads.ts";
import { at } from "../body/joints.ts";
import { createKit, type Kit } from "../body/kit.ts";
import { buildOf, type Dress, dressOf } from "../body/palette.ts";
import { statureOf } from "../body/stature.ts";
import { refereeName, restyled, styleFor } from "../body/styles.ts";
import { hatOf } from "./hatter.ts";
import { headFormOf } from "./headform.ts";
import { packed } from "./athlete.ts";
import { beastOf, beastSize, furTones } from "./beast.ts";
import { dressed } from "./dressed.ts";
import { hideOf, hideStuff } from "./hide.ts";
import { type Hung, hungFrom } from "./hung.ts";
import { covered, personHead, planOf } from "./person-head.ts";
import { piecesOf } from "./pieces.ts";
import { personOf } from "./shape.ts";
import { surfaceOf } from "./sheets.ts";
import { coarseOf, shapeFrom } from "./surfaces.ts";
import { tressStuff } from "./tresses.ts";
import { worn } from "./wear.ts";

// A wrestler in the flesh (or fur, or steel): an athlete grown to their build, with a head of their own, in clothes that hang, on the same
// skeleton and moved by the same poses whoever they are.

// How coarse a body is drawn (metres): as it is on a quick machine, less so on a phone, and hardly at all in software.
const cellOf = (detail: number): number =>
  detail < 1.6 ? 0 : detail < 2 ? 0.011 : 0.02;

type SkinPart = keyof typeof packed.skin;

// Skin that is not a person's, one colour all over but for its shadows.
function hided(
  hung: Hung,
  look: Look,
  part: SkinPart,
  cell: number,
): SkinnedMesh {
  const { laid } = hung.skin;
  const each = laid.sheet.marks.length / laid.sheet.count;
  const tone = new Color(look.extra === "gloves" ? look.colours[2] : look.skin);
  const colours = Float32Array.from(
    { length: laid.sheet.count * 3 },
    (_, i) => {
      const open = (laid.sheet.marks[Math.floor(i / 3) * each] ?? 255) / 255;
      return ([tone.r, tone.g, tone.b][i % 3] ?? 0) * (0.35 + 0.6 * open);
    },
  );
  return hung.add(
    shapeFrom({
      ...laid,
      own: { color: colours },
      surface: coarseOf(surfaceOf(packed.skin[part]), laid.sheet, cell),
    }),
    hideStuff(hideOf[look.species]),
  );
}

// Everybody else's head, and what of it is hard: eyes, lids, horns, a box for a face.
function otherHead(
  hung: Hung,
  kit: Kit,
  look: Look,
  dress: Dress,
  options: BodyOptions,
  seed: number,
): { readonly mesh: SkinnedMesh; readonly plan: HeadPlan } {
  if (look.species === "robot") {
    // A machine wears a person's face, in steel, with lamps for eyes.
    for (const side of ["L", "R"] as const)
      kit.on(`eye${side}`)(
        ball(1),
        { colour: dress.accent, shine: 1.2 },
        { at: [0, 0, 0.001], size: [0.0142, 0.0142, 0.0142] },
      );
    return {
      mesh: hided(hung, look, "face", cellOf(options.detail) / 2),
      plan: planOf(hung),
    };
  }
  const plan = headOf(hung.frame, look.species);
  faceOf(kit, plan, look, dress);
  const beast = beastOf(
    look,
    dress,
    hung.frame,
    options.detail,
    options.amount,
    seed,
  );
  const mesh = hung.add(beast.shape, hideStuff(hideOf[look.species]));
  if (beast.coat !== null)
    hung.add(beast.coat, tressStuff(...furTones(look, dress)));
  return { mesh, plan };
}

export function createBody(wrestler: Wrestler, options: BodyOptions): Body {
  const { fighter } = wrestler;
  const style =
    wrestler.name === refereeName
      ? "official"
      : styleFor(wrestler.look, fighter.index);
  const look = restyled(wrestler.look, style);
  const dress = dressOf(look);
  const stature = statureOf(look, fighter.weight, fighter.index);
  const human = look.species === "human";
  const hung = hungFrom(
    personOf(
      look,
      fighter.weight,
      fighter.style,
      `${look.mark} ${look.skin} ${look.hairColour}`,
    ),
    human || look.species === "robot" ? undefined : beastSize(look.species),
  );
  const { add, bones, frame, group } = hung;
  const headBone = bones[at("head")] ?? new Bone();
  const kit = createKit(frame);
  const carried = createKit(frame);
  const person = human
    ? personHead(hung, look, dress, {
        amount: options.amount,
        detail: options.detail,
        headBone,
        seed: fighter.index,
      })
    : null;
  const other =
    person === null
      ? otherHead(hung, kit, look, dress, options, fighter.index)
      : null;
  const skin = (part: SkinPart): void => {
    if (person === null) hided(hung, look, part, cellOf(options.detail));
    else
      add(
        shapeFrom({
          ...hung.skin.laid,
          surface: coarseOf(
            surfaceOf(packed.skin[part]),
            hung.skin.laid.sheet,
            cellOf(options.detail),
          ),
        }),
        person.flesh.body,
      );
  };
  skin("bare");
  // Their clothes, and everything hard that goes with them.
  const wardrobe = dressed(
    hung.one,
    hung.shares,
    frame,
    look,
    dress,
    style,
    emblemMaterial(look)?.map ?? null,
    cellOf(options.detail),
  );
  for (const { shape, stuff } of wardrobe.pieces) add(shape, stuff);
  if (wardrobe.bareArms) skin("arms");
  const plan = other?.plan ?? planOf(hung);
  const { width } = frame.proportions;
  const girth = {
    chest: wardrobe.front(0.05) / (0.15 * width),
    front: wardrobe.front,
    waist: wardrobe.waist / (0.128 * width),
  };
  // Hats and glasses are made to a person's own head, or a steel one like it; everyone else has theirs from the old hatter.
  const sewn: Dress = {
    ...dress,
    accent: worn(dress.accent, 0.9),
    main: worn(dress.main, 0.9),
    second: worn(dress.second, 0.9),
  };
  const headed = human || look.species === "robot";
  const form = headed ? headFormOf(hung) : null;
  const wear = (gear: Look["gear"]): void => {
    if (form === null || !hatOf(kit.on("head"), form, gear, sewn))
      gearOf(kit, plan, gear, sewn);
  };
  if (!covered(look) && look.gear !== "none") wear(look.gear);
  if (look.extra !== "gloves") wornOf(kit, look, dress, girth);
  hung.attached.push(
    ...blingOf(kit, plan, look, dress, girth, options.bling, bones, wear),
  );
  const carries = heldOf(
    carried.on("wristR", gripSpace(frame.proportions.hands)),
    look,
    dress,
  );
  const merged = (from: Kit): SkinnedMesh => {
    const shape =
      from.pieces.length === 0
        ? new BufferGeometry()
        : (mergeGeometries(from.pieces) ?? new BufferGeometry());
    for (const piece of from.pieces) piece.dispose();
    return add(shape, piecesOf());
  };
  const pieces = merged(kit);
  const held = carries ? merged(carried) : null;
  if (held !== null) held.visible = false;
  headBone.scale.setScalar(1 + (stature.head - 1) * 0.35);
  group.scale.setScalar(stature.scale);
  return {
    bones,
    build: {
      ...buildOf(look, fighter.weight, fighter.style),
      height: stature.scale,
    },
    dispose: hung.dispose,
    dress,
    frame,
    group,
    held,
    pieces,
    stature,
    working: person?.working ?? null,
    wrestler,
  };
}
