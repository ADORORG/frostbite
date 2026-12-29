"use client";

import {
  lookUpCopy,
  unconfirmedSendCopy,
} from "../domain/transaction-words.ts";
import { TransactionList } from "./transaction-link.tsx";

// What a transaction has put on the network, to follow on the explorer, and that it may not have arrived while the network has not
// been seen to hold it. Nothing is drawn before there is anything to say (an empty list draws nothing).
export function TransactionTrail({
  transactions,
  unconfirmedSend,
}: {
  readonly transactions: Parameters<typeof TransactionList>[0]["transactions"];
  readonly unconfirmedSend: boolean;
}) {
  return (
    <>
      {unconfirmedSend ? (
        <p data-testid="unconfirmed-send" role="status">
          {transactions.length === 0
            ? unconfirmedSendCopy
            : `${unconfirmedSendCopy} ${lookUpCopy}`}
        </p>
      ) : null}
      <TransactionList transactions={transactions} />
    </>
  );
}
