import { type Material, type Object3D } from "three";

import type { PaintParameters, Tone } from "../palette.ts";
import { painted } from "../palette.ts";
import type { Stuff } from "../stuff.ts";
import { modelled } from "./modelled.ts";
import type { Builder } from "./props-make.ts";
import { gathered } from "./props-make.ts";
import { relicStuffs } from "./relics.ts";
import { room } from "./swinging.ts";

// The fridge and the wardrobe, and all that is in them (modelled in Blender: `art/things/larder.py`, `closet.py`). Both are lit from within as
// they open, since the lights of a room do not reach in: what is on the shelves shines a little of its own colour back.
const within = "totalEmissiveRadiance += diffuseColor.rgb * lit_;";

export function stuffsFor(tone: Tone, lit: { value: number }) {
  const made = (
    stuff: Stuff,
    color = "#ffffff",
    more: PaintParameters = {},
  ): Material =>
    painted(
      tone,
      { color, side: 2, stuff, vertexColors: true, ...more },
      {
        glow: within,
        head: "uniform float lit_;",
        key: "within",
        uniforms: { lit_: lit },
      },
    );
  const [cloth, plain] = [made("linen"), made("plain")];
  return {
    brass: made("brass"),
    cloth,
    fruit: made("lacquer", "#ffffff", { clear: 0.55, roughness: 0.32 }),
    fur: plain,
    glass: relicStuffs().glass,
    glaze: made("lacquer"),
    lacquer: made("lacquer"),
    leaf: made("plain", "#ffffff", { roughness: 0.62 }),
    leather: made("leather"),
    rough: plain,
    steel: made("metal"),
    wood: made("wood"),
    wool: made("plain", "#ffffff", { roughness: 1 }),
  };
}

// How brightly what is inside shines once the doors stand open, and how far they swing (radians).
const bright = 0.26;

export const fridge: Builder = ({ accent, size: [w, , d], tone }) => {
  const lit = { value: 0 };
  const stuffs = stuffsFor(tone, lit);
  const dark = painted(tone, { color: "#1a1b20" });
  const skin = painted(tone, { color: "#e4e2d6", side: 2, stuff: "lacquer" });
  const lining = painted(
    tone,
    { color: "#cfdde2", side: 2 },
    {
      glow: within,
      head: "uniform float lit_;",
      key: "within",
      uniforms: { lit_: lit },
    },
  );
  const all = { ...stuffs, dark, light: accent, lining, shell: skin };
  const kept: Object3D[] = [modelled("fridge-food", all, dark)];
  const doors = [1, -1].map((side) => {
    const leaf = modelled("fridge-door", all, dark);
    const bins = modelled(
      side > 0 ? "fridge-bins-left" : "fridge-bins-right",
      all,
      dark,
    );
    kept.push(bins);
    const hung = gathered(leaf, bins);
    // The right one is the left one seen in a mirror; what stands in it is not.
    leaf.scale.x = side;
    if (side < 0) bins.position.x = -w / 2;
    hung.position.set(-side * (w / 2 - 0.001), 0.03, d / 2 - 0.055);
    return hung;
  });
  return {
    opens(much, _time, people) {
      lit.value = much * bright;
      doors.forEach((door, k) => {
        const side = k === 0 ? -1 : 1;
        const free = room(
          w / 2,
          people.map(({ across, out }) => ({
            along: w / 2 - side * across,
            out: out - (d / 2 - 0.055),
          })),
          Math.abs(door.rotation.y),
        );
        door.rotation.y = side * Math.min(much * 1.95, free);
      });
      for (const one of kept) one.visible = much > 0.01;
    },
    parts: [modelled("fridge", all, dark), ...kept.slice(0, 1), ...doors],
  };
};

export const wardrobe: Builder = ({ accent, size: [w, , d], tone }) => {
  const lit = { value: 0 };
  const stuffs = stuffsFor(tone, lit);
  const outside = painted(tone, {
    color: "#ffffff",
    side: 2,
    stuff: "mahogany",
  });
  const inside = painted(
    tone,
    { color: "#c08a58", side: 2, stuff: "wood" },
    {
      glow: within,
      head: "uniform float lit_;",
      key: "within",
      uniforms: { lit_: lit },
    },
  );
  const all = { ...stuffs, inside, light: accent, wood: outside };
  const hung = modelled("wardrobe-hung", all, outside);
  hung.position.y = 1.7;
  const kept = modelled("wardrobe-kept", { ...stuffs, inside }, outside);
  const wide = 0.39;
  // Two narrow doors a side, the outer hung on the case, the inner on the outer: they fold back on each other as they open.
  const pairs = [1, -1].map((side) => {
    const [outer, inner] = [0, 1].map(() => {
      const leaf = modelled("wardrobe-leaf", all, outside);
      leaf.scale.x = side;
      return leaf;
    });
    const far = gathered(...(inner === undefined ? [] : [inner]));
    far.position.x = side * wide;
    const knob = modelled("wardrobe-knob", all, outside);
    knob.position.set(side * (wide - 0.05), 1.0, 0.032);
    far.add(knob);
    const near = gathered(...(outer === undefined ? [] : [outer]), far);
    near.position.set(-side * (w / 2 - 0.012), 0.04, d / 2 - 0.055);
    return { far, near, side };
  });
  return {
    opens(much, time) {
      lit.value = much * 0.3;
      for (const { far, near, side } of pairs) {
        near.rotation.y = -side * much * 1.42;
        far.rotation.y = side * much * 2.78;
      }
      hung.visible = kept.visible = much > 0.01;
      // The clothes swing on their rail as the doors go, and come to rest.
      hung.rotation.x =
        Math.sin(time * 5.2) * 0.05 * Math.sin(Math.PI * Math.min(1, much));
    },
    parts: [
      modelled("wardrobe", all, outside),
      hung,
      kept,
      ...pairs.map(({ near }) => near),
    ],
  };
};
