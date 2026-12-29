import type { TransactionStage } from "@frostbite/shared/chain";
import type { ProgressStep } from "@repo/ui/arcade";

// The stages a transaction goes through, in order. A stage is "done" only when the platform's own record says it is: built when it
// exists, signed and sent when the network has it, confirmed when it is in a block, indexed when the network's records show it.
const stages = ["Built", "Signed", "Sent", "Confirmed", "Indexed"] as const;

// How many stages a transaction in each waiting stage has finished.
const finished = {
  "awaiting-signature": 1,
  confirmed: 4,
  pending: 3,
} as const;

// A transaction's life as stages with where each stands: nothing is claimed done that the record does not show. One that failed or
// ran out of time stops after being built and says so, since the record does not say which stage it stopped at. `activeLabel` is
// said on the stage it is at now.
export function transactionStages({
  activeLabel,
  stage,
  unconfirmedSend,
}: {
  readonly activeLabel: string;
  readonly stage: TransactionStage;
  readonly unconfirmedSend: boolean;
}): readonly ProgressStep[] {
  if (stage === "failed" || stage === "expired")
    return [
      { label: stages[0], state: "done" },
      { label: stage === "failed" ? "Failed" : "Expired", state: "failed" },
    ];
  // Sent is done only when the network has been seen to hold it; one the platform could not confirm is still being sent.
  const done =
    stage === "complete"
      ? stages.length
      : unconfirmedSend && stage === "pending"
        ? 2
        : finished[stage];
  return stages.map((label, index): ProgressStep => {
    if (index < done) return { label, state: "done" };
    if (index === done) return { detail: activeLabel, label, state: "active" };
    return { label, state: "pending" };
  });
}
