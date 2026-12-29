// What a page needs to follow a transaction: where it stands, in words and stages, and where to look it up on the block explorer.
export {
  showsDelayed,
  transactionWords,
  unconfirmedSendCopy,
  type StageWords,
  type TransactionWording,
} from "../domain/transaction-words.ts";
export { TransactionProgress } from "./transaction-progress.tsx";
export { TransactionTrail } from "./transaction-trail.tsx";
export {
  ExplorerBoundary,
  TransactionLink,
  plainTransactionLabel,
  TransactionList,
} from "./transaction-link.tsx";
