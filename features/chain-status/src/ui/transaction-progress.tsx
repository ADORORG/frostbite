"use client";

import type { TransactionStage } from "@frostbite/shared/chain";
import { ActionProgress } from "@repo/ui/arcade";

import { transactionStages } from "../domain/transaction-stages.ts";
import type { StageWords } from "../domain/transaction-words.ts";

// Where a transaction stands, for whoever is waiting on it: the words for now (with why it failed, where it did, and anything the
// page has to add) over its stages. Staff steps and player claims show the same one.
export function TransactionProgress({
  failureReason,
  note,
  stage,
  unconfirmedSend,
  words,
}: {
  readonly failureReason: string | null;
  readonly note?: string | undefined;
  readonly stage: TransactionStage;
  readonly unconfirmedSend: boolean;
  readonly words: StageWords;
}) {
  const reason = failureReason === null ? "" : ` (${failureReason})`;
  return (
    <ActionProgress
      detail={`${words.detail}${reason}${note === undefined ? "" : ` ${note}`}`}
      steps={transactionStages({
        activeLabel: words.label,
        stage,
        unconfirmedSend,
      })}
      title={words.label}
      working={stage === "pending" || stage === "confirmed"}
    />
  );
}
