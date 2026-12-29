import { transactionStates } from "@frostbite/shared/chain";
import { sql } from "drizzle-orm";
import {
  check,
  jsonb,
  text,
  timestamp,
  type AnyPgColumn,
} from "drizzle-orm/pg-core";

// What every platform record of a transaction it built, had signed and follows to the chain shares (ADR-017 section 5): the
// states are the neutral transaction states and `expired` (built, never signed in time), and the same coherence rules hold. A table
// adds its own subject (who, what) and uses these for the rest, so the lifecycle has one definition in the database.
const quote = (values: readonly string[]) =>
  sql.raw(values.map((value) => `'${value}'`).join(", "));
const states = quote([...transactionStates, "expired"]);
// A transaction in one of these is over: it took effect or never will. Any other is in progress.
export const settledStatesSql = quote([
  "broadcast_rejected",
  "complete",
  "expired",
  "indexed_failure",
]);

export const trackedTransactionColumns = {
  // When the transaction was first sent to the network (the moment the network gave its id for it): how long it has been waiting is
  // counted from here. Never moved by later observations, which only change the state.
  broadcastAt: timestamp("broadcast_at", { mode: "date", withTimezone: true }),
  chain: text("chain").notNull(),
  contractFamily: text("contract_family").notNull(),
  contractId: text("contract_id").notNull(),
  createdAt: timestamp("created_at", { mode: "date", withTimezone: true })
    .notNull()
    .defaultNow(),
  expiresAt: timestamp("expires_at", {
    mode: "date",
    withTimezone: true,
  }).notNull(),
  failureReason: text("failure_reason"),
  // When a look first found that the network did not hold a transaction sent under an id. A wait for it to appear is given up only counted
  // from here, so it has been looked for, and sent again, before anything is called lost.
  missingSince: timestamp("missing_since", {
    mode: "date",
    withTimezone: true,
  }),
  signedPayload: text("signed_payload"),
  state: text("state").notNull(),
  // What the person was shown: the summary.
  summary: jsonb("summary").notNull(),
  transactionId: text("transaction_id"),
  // What was built: the adapter's family, format and opaque payload.
  unsignedFamily: text("unsigned_family").notNull(),
  unsignedFormat: text("unsigned_format").notNull(),
  unsignedPayload: text("unsigned_payload").notNull(),
  updatedAt: timestamp("updated_at", { mode: "date", withTimezone: true })
    .notNull()
    .defaultNow(),
};

interface TrackedTable {
  readonly broadcastAt: AnyPgColumn;
  readonly failureReason: AnyPgColumn;
  readonly signedPayload: AnyPgColumn;
  readonly state: AnyPgColumn;
  readonly transactionId: AnyPgColumn;
  readonly unsignedPayload: AnyPgColumn;
}

// How many characters a tracked transaction may hold unless its table says otherwise: a claim's is small.
export const defaultMaxPayloadChars = 65_536;

// The checks every such table carries, named after the table. The signed transaction exists from the moment it is signed, and the
// network's id for it from the moment the network answered; a transaction that failed says why, and no other has a reason.
export function trackedTransactionChecks(
  name: string,
  table: TrackedTable,
  maxPayloadChars: number = defaultMaxPayloadChars,
) {
  const {
    broadcastAt,
    failureReason,
    signedPayload,
    state,
    transactionId,
    unsignedPayload,
  } = table;
  return [
    check(`${name}_state_known`, sql`${state} in (${states})`),
    check(
      `${name}_payload_bounded`,
      // The bound is part of the table's definition, not a value to bind: a check constraint takes a literal.
      sql`char_length(${unsignedPayload}) <= ${sql.raw(String(maxPayloadChars))} and (${signedPayload} is null or char_length(${signedPayload}) <= ${sql.raw(String(maxPayloadChars))})`,
    ),
    check(
      `${name}_signed_coherent`,
      sql`(${state} in ('constructed', 'simulated', 'awaiting_signature', 'expired')) = (${signedPayload} is null)`,
    ),
    check(
      `${name}_transaction_coherent`,
      sql`(${state} in ('constructed', 'simulated', 'awaiting_signature', 'signed', 'expired', 'broadcast_rejected')) = (${transactionId} is null)`,
    ),
    check(
      `${name}_broadcast_coherent`,
      sql`(${transactionId} is null) = (${broadcastAt} is null)`,
    ),
    check(
      `${name}_failure_coherent`,
      sql`(${state} in ('broadcast_rejected', 'indexed_failure')) = (${failureReason} is not null)`,
    ),
  ];
}
