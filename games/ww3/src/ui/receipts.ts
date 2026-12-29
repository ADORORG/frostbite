import type { RoadState } from "../rules/road/types.ts";
import { receipts } from "./feed-words.ts";

// $DUN on the move, the way Degen Dungeon shows it: every payment in or out of the Road's ledger floats up beside the $DUN readout
// (green coming in, red going out) and prints a digital receipt with what it was for, the new balance, the block (the Road's week and
// tick) and a transaction id, with a chime up or a drop down. Payments close together add up on one receipt rather than stacking. Every
// transaction also goes on the history under the readout (the newest first, the last twelve), seen whenever the $DUN panel is open.

export const txWords = { open: "TXS" } as const;

export interface Receipts {
  show(road: RoadState | null, now: number): void;
}

const together = 0.6;
const shown = 2.8;
const kept = 12;
const coins = (amount: number): string =>
  `${amount > 0 ? "+" : "−"}${Math.abs(amount).toLocaleString("en-US")} $DUN`;
const txOf = (road: RoadState, at: number): string =>
  `0x${((Math.imul(at + 1, 0x9e_37_79_b1) ^ (road.dun + road.week * 7_919)) >>> 0).toString(16).padStart(8, "0")}`;

export function createReceipts(
  bar: HTMLElement,
  card: HTMLElement,
  chime: (gain: boolean) => void,
  history: HTMLElement,
): Receipts {
  const enter = (road: RoadState, reason: number, amount: number): void => {
    const doc = history.ownerDocument;
    const line = doc.createElement("li");
    line.className = amount > 0 ? "gain" : "loss";
    const what = doc.createElement("span");
    what.textContent = `${coins(amount)} ${receipts[reason] ?? ""}`;
    const where = doc.createElement("small");
    where.textContent = `TX ${txOf(road, road.ledger.length)} · BLOCK ${String(road.week)}.${String(road.tick)}`;
    line.append(what, where);
    history.prepend(line);
    while (history.children.length > kept) history.lastElementChild?.remove();
  };
  let seen = -1;
  let total = 0;
  let why = "";
  let since = -Infinity;
  let pop: HTMLElement | null = null;
  const write = (road: RoadState): void => {
    const lines: readonly (readonly [string, string])[] = [
      ["DIGITAL RECEIPT", "head"],
      [
        `${total > 0 ? "RECEIVED" : "PAID"} ${coins(total)}`,
        total > 0 ? "gain" : "loss",
      ],
      [why, ""],
      [`BALANCE ${road.dun.toLocaleString("en-US")} $DUN`, ""],
      [
        `BLOCK ${String(road.week)}.${String(road.tick)} · TX ${txOf(road, road.ledger.length)}`,
        "small",
      ],
    ];
    card.replaceChildren(
      ...lines.map(([text, kind]) => {
        const line = card.ownerDocument.createElement("p");
        line.textContent = text;
        if (kind !== "") line.className = kind;
        return line;
      }),
    );
  };
  return {
    show(road, now) {
      card.hidden = now - since > shown;
      if (road === null || road.ledger.length < seen) {
        seen = -1;
        history.replaceChildren();
        if (road === null) return;
      }
      if (seen < 0) seen = 0;
      while (seen + 1 < road.ledger.length) {
        const reason = road.ledger[seen] ?? 0;
        const amount = road.ledger[seen + 1] ?? 0;
        seen += 2;
        if (amount === 0) continue;
        enter(road, reason, amount);
        const fresh =
          now - since > together || Math.sign(total) !== Math.sign(amount);
        total = fresh ? amount : total + amount;
        why = receipts[reason] ?? "";
        if (fresh || pop === null) {
          chime(amount > 0);
          pop = card.ownerDocument.createElement("span");
          bar.append(pop);
          const leaving = pop;
          setTimeout(() => leaving.remove(), 1_500);
        }
        pop.className = `coin-pop ${total > 0 ? "gain" : "loss"}`;
        pop.textContent = coins(total);
        since = now;
        card.hidden = false;
        write(road);
      }
    },
  };
}
