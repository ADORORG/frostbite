import type { TransactionStage } from "@frostbite/shared/chain";

export interface StageWords {
  readonly detail: string;
  readonly label: string;
}

// What one audience is told at each stage, and what it is told instead where a wait has run long.
export interface TransactionWording {
  readonly delayed: Readonly<Partial<Record<TransactionStage, StageWords>>>;
  readonly stages: Readonly<Record<TransactionStage, StageWords>>;
}

// A transaction the platform tried to send but the network has not been seen to hold, told to anyone. It is not "sent": nothing says
// the network has it.
const notConfirmedSent: StageWords = {
  detail:
    "The platform tried to send it and the network has not been seen to hold it, so it may not have arrived. It keeps looking and sending the same signed transaction again. If the network never has it, this ends as failed.",
  label: "Not confirmed sent",
};

// Said while a signed transaction has not been seen on the network.
export const unconfirmedSendCopy =
  "The network has not been seen to hold it yet, so it may not have arrived. The platform looks again and sends the same signed transaction again, which is safe.";

// Added where there is an id to look for.
export const lookUpCopy = "You can check it on the block explorer.";

// Whether to say a wait has run long: only at a stage the wording has words for, whatever else the flag says.
export const showsDelayed = (
  wording: TransactionWording,
  {
    delayed,
    stage,
  }: { readonly delayed: boolean; readonly stage: TransactionStage },
): boolean => delayed && wording.delayed[stage] !== undefined;

// The words for a transaction as it stands now: its stage's, the delayed ones while it waits longer than expected, or that it is
// not confirmed sent.
export function transactionWords(
  wording: TransactionWording,
  transaction: {
    readonly delayed: boolean;
    readonly stage: TransactionStage;
    readonly unconfirmedSend: boolean;
  },
): StageWords {
  const { stage, unconfirmedSend } = transaction;
  if (unconfirmedSend && stage === "pending") return notConfirmedSent;
  return (
    (showsDelayed(wording, transaction) ? wording.delayed[stage] : undefined) ??
    wording.stages[stage]
  );
}
