import type { TransactionStage } from "@frostbite/shared/chain";
import { mount, textOf } from "@frostbite/test-kit/dom";
import { describe, expect, it } from "vitest";

import { transactionStages } from "../src/domain/transaction-stages.ts";
import {
  showsDelayed,
  transactionWords,
  lookUpCopy,
  unconfirmedSendCopy,
  type TransactionWording,
} from "../src/domain/transaction-words.ts";
import { TransactionProgress } from "../src/ui/transaction-progress.tsx";
import { TransactionTrail } from "../src/ui/transaction-trail.tsx";

const marks = (stage: TransactionStage, unconfirmedSend = false) =>
  transactionStages({ activeLabel: "Now", stage, unconfirmedSend }).map(
    ({ label, state }) => `${label}:${state}`,
  );

const words = (label: string) => ({ detail: `${label}.`, label });
const wording: TransactionWording = {
  delayed: { pending: words("Late") },
  stages: {
    "awaiting-signature": words("Sign"),
    complete: words("Done"),
    confirmed: words("In a block"),
    expired: words("Lapsed"),
    failed: words("Refused"),
    pending: words("Sent"),
  },
};

describe("a transaction's stages", () => {
  it("claim done only what the stage it stands at shows", () => {
    expect(marks("awaiting-signature")).toEqual([
      "Built:done",
      "Signed:active",
      "Sent:pending",
      "Confirmed:pending",
      "Indexed:pending",
    ]);
    expect(marks("pending")).toEqual([
      "Built:done",
      "Signed:done",
      "Sent:done",
      "Confirmed:active",
      "Indexed:pending",
    ]);
    expect(marks("confirmed")).toEqual([
      "Built:done",
      "Signed:done",
      "Sent:done",
      "Confirmed:done",
      "Indexed:active",
    ]);
    expect(marks("complete")).toEqual([
      "Built:done",
      "Signed:done",
      "Sent:done",
      "Confirmed:done",
      "Indexed:done",
    ]);
  });

  it("stop after being built when it failed or ran out of time, and say which", () => {
    expect(marks("failed")).toEqual(["Built:done", "Failed:failed"]);
    expect(marks("expired")).toEqual(["Built:done", "Expired:failed"]);
  });

  it("do not claim sent while the network has not been seen to hold it, and say what is waited for where it waits", () => {
    expect(marks("pending", true)).toEqual([
      "Built:done",
      "Signed:done",
      "Sent:active",
      "Confirmed:pending",
      "Indexed:pending",
    ]);
    const steps = transactionStages({
      activeLabel: "Now",
      stage: "pending",
      unconfirmedSend: false,
    });
    expect(steps.map(({ detail }) => detail)).toEqual([
      undefined,
      undefined,
      undefined,
      "Now",
      undefined,
    ]);
  });
});

describe("the words for a transaction", () => {
  const told = (
    stage: TransactionStage,
    delayed = false,
    unconfirmedSend = false,
  ) => transactionWords(wording, { delayed, stage, unconfirmedSend }).label;

  it("are the audience's for its stage, the delayed ones only where there are any, and never sent before the network holds it", () => {
    expect(told("pending")).toBe("Sent");
    expect(told("pending", true)).toBe("Late");
    expect(told("complete", true)).toBe("Done");
    expect(told("pending", true, true)).toBe("Not confirmed sent");
    expect(told("confirmed", false, true)).toBe("In a block");
    expect(showsDelayed(wording, { delayed: true, stage: "complete" })).toBe(
      false,
    );
    expect(showsDelayed(wording, { delayed: false, stage: "pending" })).toBe(
      false,
    );
  });
});

const progress = (
  stage: TransactionStage,
  failureReason: string | null = null,
  note?: string,
) =>
  mount(
    <TransactionProgress
      failureReason={failureReason}
      note={note}
      stage={stage}
      unconfirmedSend={false}
      words={words("Now")}
    />,
  );

const trail = (
  transactions: readonly { id: string; label: string }[],
  unconfirmedSend: boolean,
) =>
  mount(
    <TransactionTrail
      transactions={transactions}
      unconfirmedSend={unconfirmedSend}
    />,
  );
const status = (container: HTMLElement) =>
  container.querySelector('[role="status"][data-testid="unconfirmed-send"]');

describe("where a transaction stands, as shown", () => {
  it("says the words with why it failed and what the page adds, over its stages", async () => {
    const shown = textOf(await progress("failed", "no coins", "Try again."));
    expect(shown).toContain("Now. (no coins) Try again.");
    expect(shown).toContain("Failed");
  });

  it("adds nothing where there is nothing to add", async () => {
    const shown = textOf(await progress("complete"));
    expect(shown).toContain("Now.");
    expect(shown).not.toContain("Now. ");
  });

  it("lists what is on the network, with the notice only while it has not been seen to hold it, and nothing before there is anything", async () => {
    const transactions = [{ id: "abc", label: "Transaction" }];
    const unseen = await trail(transactions, true);
    expect(status(unseen)?.textContent).toBe(
      `${unconfirmedSendCopy} ${lookUpCopy}`,
    );
    expect(status(await trail([], true))?.textContent).toBe(
      unconfirmedSendCopy,
    );
    expect(textOf(unseen)).toContain("abc");
    expect(status(await trail(transactions, false))).toBeNull();
    expect((await trail([], false)).innerHTML).toBe("");
  });
});
