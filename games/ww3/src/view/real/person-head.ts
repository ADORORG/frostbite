import { type Bone, type Mesh, Vector3 } from "three";

import type { Look } from "../../roster/looks.ts";
import type { HeadPlan } from "../body/heads.ts";
import type { Dress } from "../body/palette.ts";
import { type EyeLook, eyesOf } from "../people/eyes.ts";
import { skinsOf } from "../people/skins.ts";
import { boneOf, eyesFrom, packed } from "./athlete.ts";
import { coifOf } from "./coif.ts";
import { type Working, workOf } from "./expression.ts";
import { type Flesh, fleshOf } from "./flesh.ts";
import type { Hung } from "./hung.ts";
import { lightOf, lot } from "./shape.ts";
import { facings, grown, sheetOf, surfaceOf } from "./sheets.ts";
import { coarseOf, shapeFrom, wholeIndex } from "./surfaces.ts";
import { num } from "./num.ts";

// A person's head: skin with everything of their own laid over it, eyes that turn, lashes, teeth, hair and beard, all of it worked by the
// looks sculpted on the athletes.

const covers: Readonly<Record<string, 1 | 2 | 3 | undefined>> = {
  luchador: 1,
  mask: 1,
  ninja: 2,
  wraps: 3,
};
// Hair cut so close it is drawn on the scalp, and hair that lets the scalp be seen through it.
const scalps: Readonly<Record<string, number | undefined>> = {
  fade: 0.92,
  mohawk: 0.55,
  none: 0.12,
};
// Brown for most; hazel, green, blue and grey for some of the fair.
const tints = ["#5a3a1c", "#6a5a2a", "#4a6a3a", "#3a5a7a", "#5a6a72"];
const irisOf = (skin: string, who: string): EyeLook =>
  lightOf(skin) < 0.3 || lot(who, 21) < 0.45
    ? { iris: 0.56 }
    : {
        iris: 0.56,
        tint: tints[Math.floor(lot(who, 22) * tints.length)] ?? "#5a3a1c",
      };

export const covered = (look: Look): boolean => covers[look.gear] !== undefined;

// The lobe of the left ear: the lowest of it.
function earOf({ head, skin }: Hung): readonly [number, number, number] {
  const { at, sheet } = skin.laid;
  const each = sheet.marks.length / sheet.count;
  let lowest = -1;
  for (let i = 0; i < sheet.count; i += 1)
    if (
      num(sheet.marks, i * each + 7) > 150 &&
      num(at, i * 3) > 0 &&
      (lowest < 0 || num(at, i * 3 + 1) < num(at, lowest * 3 + 1))
    )
      lowest = i;
  return [
    (at[lowest * 3] ?? 0.078) - head.x + 0.002,
    (at[lowest * 3 + 1] ?? 1.6) - head.y + 0.006,
    num(at, lowest * 3 + 2) - head.z,
  ];
}

// Where hats sit and glasses rest on this head.
export function planOf(hung: Hung): HeadPlan {
  const { one, shares } = hung;
  const [x = 0, y = 0, z = 0] = one.skull.centre;
  const [rx = 0.08, ry = 0.1, rz = 0.09] = one.skull.radii;
  const [ex = 0, ey = 0, ez = 0, r = 0.016] = eyesFrom(one, shares)[0] ?? [];
  return {
    ear: earOf(hung),
    crown: { centre: [x, y, z], radii: [rx * 1.09, ry * 1.02, rz * 1.08] },
    elements: [],
    eyes: {
      brows: false,
      dark: false,
      shift: [ex - 0.031, ey - 0.075, ez - 0.075],
      size: r / 0.0118,
    },
    hard: false,
  };
}

export function personHead(
  hung: Hung,
  look: Look,
  dress: Dress,
  options: {
    readonly amount: number;
    readonly detail: number;
    readonly headBone: Bone;
    readonly seed: number;
  },
): { readonly face: Mesh; readonly flesh: Flesh; readonly working: Working } {
  const { add, head, one, shares, skin } = hung;
  const eyes = eyesFrom(one, shares);
  const [ex = 0, ey = 0, ez = 0] = eyes[0] ?? [];
  const cover = covers[look.gear] ?? 0;
  const flesh = fleshOf({
    beard: look.face === "beard" ? 0.9 : look.face === "stache" ? 0.3 : 0.1,
    brows: look.hair === "none" ? "#2a1a12" : look.hairColour,
    cover,
    coverColours:
      cover === 3 ? ["#d8ccb0", "#d8ccb0"] : [dress.main, dress.accent],
    eye: new Vector3(ex, ey, ez).add(head),
    female: hung.sex === "f",
    gloves: look.extra === "gloves" ? dress.accent : null,
    scalp: scalps[look.hair] ?? 1,
    skin: look.skin,
    unit: one.unit,
  });
  const { looks } = packed;
  const surface = surfaceOf(packed.skin.face);
  const face = add(
    shapeFrom({
      ...skin.laid,
      looks,
      surface: coarseOf(
        surface,
        skin.laid.sheet,
        options.detail < 1.6 ? 0 : options.detail < 2 ? 0.0055 : 0.009,
      ),
    }),
    flesh.face,
  );
  // Lashes, teeth and tongue (their colours are kept as square roots).
  const small = sheetOf(one.mouth);
  const within = grown(small, shares);
  const colours = Float32Array.from(
    { length: small.count * 3 },
    (_, i) => (num(small.marks, Math.floor(i / 3) * 4 + (i % 3)) / 255) ** 2,
  );
  const stuffs = skinsOf(null, {});
  const inside = (["lash", "teeth"] as const).map((name) => {
    const drawn = surfaceOf(one.mouth[name]);
    return add(
      shapeFrom({
        at: within,
        boneOf,
        looks,
        more: { color: colours },
        sheet: small,
        surface: drawn,
        to: facings(within, [wholeIndex(drawn)]),
      }),
      name === "lash" ? stuffs.lash : stuffs.mouth,
      false,
    );
  });
  const coif = coifOf(look, {
    amount: options.amount,
    centre: one.hairCentre,
    detail: options.detail < 2 ? 1 : 0,
    head,
    second: dress.second,
    seed: options.seed + 1,
    skin: {
      at: skin.laid.at,
      index: wholeIndex(surface),
      sheet: skin.laid.sheet,
      to: skin.laid.to,
    },
    skull: {
      centre: new Vector3(...one.skull.centre),
      half: new Vector3(...one.skull.radii),
    },
    unit: one.unit,
  });
  for (const { shape, stuff } of coif.drawn) add(shape, stuff);
  for (const hair of coif.attached) {
    options.headBone.add(hair);
    hung.attached.push(hair);
  }
  const working = workOf(
    [face, ...inside],
    looks,
    eyesOf(
      options.headBone,
      eyes,
      {},
      irisOf(look.skin, `${look.mark}${look.hairColour}`),
      options.detail < 1.6 ? 1 : 0,
    ),
    options.seed,
  );
  return { face, flesh, working };
}
