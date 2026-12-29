// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";

import { startRoad } from "../src/rules/road/road.ts";
import { createReceipts } from "../src/ui/receipts.ts";

// $DUN on the move: the receipt for each payment, and the history of every transaction under the readout.

describe("the $DUN receipts", () => {
  it("print what came in and went out, adding up payments close together, and keep a history of every transaction", () => {
    vi.useFakeTimers();
    const bar = document.createElement("p");
    const card = document.createElement("div");
    const chimes: boolean[] = [];
    const history = document.createElement("ol");
    const receipts = createReceipts(
      bar,
      card,
      (gain) => chimes.push(gain),
      history,
    );
    receipts.show(null, 0);
    const road = startRoad(4);
    receipts.show(road, 1);
    expect(card.textContent).toContain("RECEIVED");
    expect(chimes).toEqual([true]);
    road.ledger.push(2, -40, 2, -60, 3, 0);
    road.dun -= 100;
    receipts.show(road, 1.2);
    expect(card.textContent).toContain("PAID −100 $DUN");
    expect(chimes).toEqual([true, false]);
    receipts.show(road, 9);
    expect(card.hidden).toBe(true);
    vi.advanceTimersByTime(2_000);
    expect(bar.children.length).toBe(0);
    // The history keeps every transaction, newest first: the two payments out, then the signing bonus.
    expect([...history.children].map((line) => line.className)).toEqual([
      "loss",
      "loss",
      "gain",
    ]);
    expect(history.firstElementChild?.textContent).toMatch(/−60 \$DUN/);
    receipts.show(null, 10);
    expect(history.children.length).toBe(0);
    receipts.show(startRoad(5), 10);
    expect(history.children.length).toBe(1);
  });
});
