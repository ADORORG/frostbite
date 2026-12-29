import { Group, Mesh, type MeshStandardMaterial, Object3D } from "three";

import type { PlayState } from "../../rules/types.ts";
import { places } from "../../rules/layout.ts";
import { painted, type Tone } from "../palette.ts";
import { modelled } from "../world/modelled.ts";
import { metres } from "../world/rooms.ts";
import { buildBox, cardsOf } from "./pieces.ts";
import { cardsSheet, type Printed, printedBox, runnerSheet } from "./sheets.ts";
import {
  boxPlace,
  fanned,
  fanPlace,
  flying,
  left,
  pileBoxed,
  pilePlace,
  type Place,
  propped,
  proppedPlace,
  standPlace,
} from "./spread.ts";

// The family's deck in the hall, by the tree: a box of cards on its own table. It is shut until somebody has touched the tree; then its lid
// goes up and the cards leap out and lay themselves in a fan, with one propped up to be read from across the room. Whoever picks it up takes
// the box along, and leaves three cards on the table, one of each kind.
export interface DeckTable {
  readonly group: Group;
  update(
    state: Pick<PlayState, "deck" | "touchedTree" | "x" | "z">,
    time: number,
    dt: number,
  ): void;
}

// The lid first, then each card a moment after the last, so many seconds each.
const lidTakes = 0.55;
const first = 0.4;
const apart = 0.1;
const each = 0.8;
const whole = first + apart * (fanned.length + 1) + each;
// How near somebody comes for the fan to stir, in metres.
const near = 2.2;

const clamped = (value: number): number => Math.min(1, Math.max(0, value));
const smooth = (value: number): number => {
  const t = clamped(value);
  return t * t * (3 - 2 * t);
};

// What is to be read, or seen for its pattern, only catches a little of the light that beckons to it.
const read = { beckons: 0.16, key: "read" } as const;

// Printed card, dull but where it is gilt.
function printedOn(tone: Tone, { map, shine }: Printed): MeshStandardMaterial {
  const material = painted(
    tone,
    {
      clear: 0.22,
      emissive: "#ffffff",
      emissiveIntensity: 0,
      emissiveMap: map,
      map,
    },
    read,
  );
  if (shine !== null) {
    material.metalnessMap = shine;
    material.roughnessMap = shine;
    material.metalness = 1;
    material.roughness = 1;
  }
  return material;
}

export function buildDeckTable(tone: Tone): DeckTable {
  const group = new Group();
  group.name = "deck";
  group.position.set(metres(places.deck.x), 0, metres(places.deck.z));
  // Its back to the wall.
  group.rotation.y = -Math.PI / 2;
  // The deck wakes with the tree: its colours come back as it is dealt, before the hall's do.
  const own = { value: tone.value };
  const gold = (stuff: "brass" | "linen", of: Tone) =>
    painted(of, { color: "#ffffff", stuff, vertexColors: true });
  const brass = gold("brass", tone);
  const stuffs = {
    brass,
    cord: gold("linen", own),
    runner: painted(
      own,
      { color: "#ffffff", map: runnerSheet(), side: 2, stuff: "linen" },
      read,
    ),
    // Polished mahogany, its grain running the length of the top; and up and down each leg.
    top: painted(tone, { color: "#7c2f1a", stuff: "wood" }, read),
    wood: painted(
      tone,
      { color: "#7c2f1a", stuff: "wood" },
      { key: "upright", move: "vRest = position.yxz;" },
    ),
  };
  const put = (thing: Object3D, { at, turn }: Place): void => {
    thing.position.copy(at);
    thing.quaternion.copy(turn);
    group.add(thing);
  };
  group.add(
    modelled("decktable", stuffs, brass),
    modelled("deckrunner", stuffs, brass),
  );
  put(modelled("cardstand", stuffs, brass), standPlace);

  const printed = printedOn(own, cardsSheet());
  const boxed = printedOn(own, printedBox());
  const box = buildBox({
    cards: printed,
    gilt: gold("brass", own),
    print: boxed,
    velvet: painted(own, { color: "#4b1f86", stuff: "linen" }),
  });
  put(box.group, boxPlace);
  const pile = new Mesh(cardsOf("deckpile"), printed);
  pile.castShadow = pile.receiveShadow = true;
  put(pile, pilePlace);
  const cards = [...fanned, propped].map((cell) => {
    const card = new Mesh(cardsOf("deckcard", cell), printed);
    card.name = "card";
    card.receiveShadow = true;
    card.castShadow = cell === propped;
    group.add(card);
    return card;
  });

  // Seconds into the laying out; and how far the box has gone along with whoever took it.
  let laid = 0;
  let gone = 0;
  let begun = false;
  const update: DeckTable["update"] = (state, time, dt) => {
    const taken = state.deck;
    const out = state.touchedTree && !taken;
    // As it was left, the first time it is seen.
    const step = begun ? dt : whole * 9;
    begun = true;
    laid = Math.min(whole, Math.max(0, laid + (out ? step : -step * 1.6)));
    gone = clamped(gone + (taken && laid <= 0 ? step * 1.5 : -step * 9));
    if (!taken) gone = 0;
    const woken = taken ? 1 : smooth(laid / whole);
    own.value = Math.max(tone.value, 0.96 * woken);
    const open = smooth(laid / lidTakes);
    box.open(open);
    box.group.visible = gone < 1;
    box.group.position
      .copy(boxPlace.at)
      .setY(boxPlace.at.y + 0.5 * smooth(gone));
    box.group.scale.setScalar(Math.max(0.001, 1 - smooth(gone)));
    // Somebody close by: a ripple runs along the fan now and then.
    const stirred =
      out && laid >= whole
        ? smooth(
            2.4 -
              Math.hypot(
                metres(state.x - places.deck.x),
                metres(state.z - places.deck.z),
              ) *
                (2.4 / near) +
              0.6,
          )
        : 0;
    cards.forEach((card, k) => {
      const wave = ((time * 1.5 - k * 0.16) % 5) / 0.9;
      const lift =
        wave > 0 && wave < 1 ? Math.sin(Math.PI * wave) * stirred : 0;
      const prop = k === fanned.length;
      const to = prop ? proppedPlace : fanPlace(k, lift);
      const stays = taken && (left.has(k) || prop);
      const far = stays ? 1 : clamped((laid - first - k * apart) / each);
      card.visible = far > 0;
      flying(to, far, { at: card.position, turn: card.quaternion });
    });
    const dealt = clamped((laid - first - 0.5) / each);
    pile.visible = dealt > 0;
    const pileAt = { at: pile.position, turn: pile.quaternion };
    flying(pilePlace, dealt, pileAt, pileBoxed, 0);
    // It asks to be picked up: the printing glows a little, and more, and less. In a grey hall it glows enough to be read by.
    const inGrey = 0.3 * woken * Math.max(0, 1 - tone.value);
    boxed.emissiveIntensity = 0.05 + 2 * inGrey;
    printed.emissiveIntensity =
      0.05 + inGrey + (out ? 0.09 + 0.07 * Math.sin(time * 2.2) : 0);
  };
  return { group, update };
}
