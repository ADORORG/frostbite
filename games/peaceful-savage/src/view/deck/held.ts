import { Group, Mesh, MeshPhysicalMaterial } from "three";

import { buildBox, cardsOf } from "./pieces.ts";
import { cardsSheet, type Printed, printedBox } from "./sheets.ts";

// The deck held up close: its lid goes up, and the cards rise out of the box one after another and open in a fan over it, one of every kind
// and then the rest. They sway a little, as a hand of cards does.
export interface HeldDeck {
  readonly group: Group;
  // As it is so many seconds after it was held up.
  show(since: number, time: number): void;
}

const smooth = (from: number, to: number, value: number): number => {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

const printedOn = ({ map, shine }: Printed): MeshPhysicalMaterial =>
  new MeshPhysicalMaterial({
    clearcoat: 0.35,
    clearcoatRoughness: 0.3,
    envMapIntensity: 1.3,
    map,
    metalness: shine === null ? 0 : 1,
    metalnessMap: shine,
    roughness: shine === null ? 0.55 : 1,
    roughnessMap: shine,
  });

const cells = [3, 1, 8, 6, 0, 7, 2, 4, 5] as const;
const middle = (cells.length - 1) / 2;
// The fan: how far apart its cards are, how far out from where they meet, and where that is.
const fan = { each: 0.235, out: 0.19, up: 0.118 } as const;
const opens = 0.55;

export function buildHeldDeck(): HeldDeck {
  const group = new Group();
  const printed = printedOn(cardsSheet());
  const box = buildBox({
    cards: printed,
    gilt: new MeshPhysicalMaterial({
      color: "#e2ae4c",
      metalness: 0.95,
      roughness: 0.42,
    }),
    print: printedOn(printedBox()),
    velvet: new MeshPhysicalMaterial({
      color: "#4b1f86",
      roughness: 0.9,
      sheen: 1,
      sheenColor: "#9a6cff",
      sheenRoughness: 0.4,
    }),
  });
  group.add(box.group);
  const cards = cells.map((cell) => {
    const card = new Mesh(cardsOf("deckcard", cell), printed);
    card.name = "card";
    group.add(card);
    return card;
  });
  const show = (since: number, time: number): void => {
    box.open(smooth(opens, opens + 0.5, since));
    cards.forEach((card, k) => {
      // The middle ones first, and those beside them after.
      const wait = opens + 0.4 + Math.abs(k - middle) * 0.09;
      const up = smooth(wait, wait + 0.55, since);
      const out = smooth(opens + 0.95, opens + 1.9, since);
      const sway = 0.012 * Math.sin(time * 1.3 + k * 0.5) * out;
      const round = -(k - middle) * fan.each * out + sway;
      const far = fan.out * up;
      card.visible = up > 0;
      card.position.set(
        -Math.sin(round) * far,
        0.09 + (fan.up - 0.09) * up + Math.cos(round) * far,
        // Each before the last, and all of them inside the box until they are up.
        (k - middle) * (0.0028 + 0.0022 * up) + 0.004,
      );
      // They lean with the fan, and a little toward each other, so none goes through the next.
      card.rotation.set(0, 0.05 * out, round, "ZYX");
    });
  };
  show(9, 0);
  return { group, show };
}
