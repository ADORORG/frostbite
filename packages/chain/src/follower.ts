import {
  afterBroadcast,
  afterObservation,
  isObservable,
  moveTo,
  signedOf,
  type ChainRef,
  type DelayPolicy,
  type Observation,
  type SignedTransaction,
  type TrackedState,
  type UnsignedTransaction,
} from "@frostbite/shared/chain";

import type {
  Broadcaster,
  ChainObserver,
  TransactionBuilder,
} from "./ports.ts";

// What a record of a transaction the platform built, had signed and follows to the chain holds, as far as following it goes.
export interface FollowedRecord {
  readonly broadcastAt: Date | null;
  readonly chain: ChainRef;
  readonly expiresAt: Date;
  readonly id: string;
  // When a look first found that the network did not hold it; none before.
  readonly missingSince: Date | null;
  readonly signedPayload: string | null;
  readonly state: TrackedState;
  readonly transactionId: string | null;
  readonly unsigned: UnsignedTransaction;
}

// What a move writes to a record: the state it goes to and what goes with it.
export interface FollowChange {
  readonly failureReason?: string;
  readonly missingSince?: Date;
  readonly signedPayload?: string;
  readonly state: TrackedState;
  readonly submittedBy?: string;
  readonly transactionId?: string;
}

export interface FollowedPorts {
  readonly broadcaster: Pick<Broadcaster, "broadcast">;
  readonly builder: Pick<TransactionBuilder, "verifySigned">;
  readonly observer: Pick<ChainObserver, "observe">;
}

// A change to a record decided while its row is held.
export type Decide<Record, Change> = (held: Record) => Change | null;

export interface FollowerDependencies<
  Record extends FollowedRecord,
  Change extends object,
  Ports extends FollowedPorts,
> {
  readonly clock: () => Date;
  readonly delay: Pick<DelayPolicy, "maxUnsettledMs">;
  readonly get: (id: string) => Promise<Record | null>;
  // The chain's ports, or none for a chain the platform does not serve.
  readonly ports: (chain: ChainRef) => Ports | null;
  // What a record given up as never received says; `neverReceivedReason` unless the follower says what to do next as well.
  readonly neverReceived?: string;
  // What an observation that moves a record also tells of it (what the transaction created, say), written in the same moment.
  readonly observed?: (observation: Observation) => Partial<Change>;
  // Holds the record's row while `decide` runs and writes what it answers, so two moves on one transaction never overwrite each other; the
  // record as it is after, or null when there is none.
  readonly update: (
    id: string,
    decide: Decide<Record, Change | FollowChange>,
  ) => Promise<Record | null>;
}

export type SubmitResult<Record> =
  | { readonly ok: true; readonly record: Record }
  | {
      readonly code:
        | "chain-unavailable"
        | "expired"
        | "not-awaiting-signature"
        | "not-found";
      readonly ok: false;
    }
  | {
      readonly code: "invalid-signature";
      readonly ok: false;
      readonly reason: string;
    };

export type RefreshResult<Record> =
  | { readonly ok: true; readonly record: Record }
  | {
      readonly code: "chain-unavailable" | "not-found";
      readonly ok: false;
    };

// What a record that never reached the network says when it is given up.
export const neverReceivedReason =
  "The network never received it, although the platform looked and sent it again for over an hour. Nothing was spent.";

// Taking a built transaction from a signature to the chain: what was signed is checked against what was built and sent once (asking again
// sends the same bytes and the network gives the same id), and the record is followed until the network confirms or refuses it. Whatever the
// record is for (a game's step, a batch of payouts) is told of how it ended by the one that follows it.
export function createFollower<
  Record extends FollowedRecord,
  Change extends object = FollowChange,
  Ports extends FollowedPorts = FollowedPorts,
>(dependencies: FollowerDependencies<Record, Change, Ports>) {
  const { clock, delay, get, observed, ports, update } = dependencies;
  const neverReceived = dependencies.neverReceived ?? neverReceivedReason;

  // Sends a signed record to the network. `from` is where it stands: signed, or sent without the network being seen to hold it.
  async function broadcast(
    record: Record,
    chain: Ports,
    from: "broadcast_unknown" | "signed" = "signed",
  ): Promise<Record | null> {
    const signed = signedOf(record);
    if (signed === null) return record;
    const outcome = await chain.broadcaster.broadcast(signed);
    // Sent before, and refused now only because what it spends is spent: perhaps by this very transaction, so it is not called refused.
    if (
      from === "broadcast_unknown" &&
      outcome.kind === "rejected" &&
      outcome.mayBeSent === true
    )
      return record;
    const change = afterBroadcast(outcome);
    return change === null ? record : update(record.id, moveTo(from, change));
  }

  // Notes the first look that did not find the transaction.
  const missed = (id: string) =>
    update(id, (held) =>
      held.state === "broadcast_unknown" && held.missingSince === null
        ? { missingSince: clock(), state: "broadcast_unknown" }
        : null,
    );

  // A record the network still has not been seen to hold, the time any wait is called delayed after a look first missed it, is over.
  async function givenUp(record: Record): Promise<Record | null> {
    const since = record.missingSince;
    if (
      since === null ||
      clock().getTime() - since.getTime() <= delay.maxUnsettledMs
    )
      return record;
    return update(
      record.id,
      moveTo("broadcast_unknown", {
        failureReason: neverReceived,
        state: "broadcast_rejected",
      }),
    );
  }

  return {
    // The signed transaction, checked against what was built, kept with who sent it, and sent. The same signed bytes again return the
    // record as it is; different ones are refused.
    async submit(input: {
      readonly id: string;
      readonly signed: SignedTransaction;
      // Who sent it, where the record keeps that apart from whose it is.
      readonly submittedBy?: string;
    }): Promise<SubmitResult<Record>> {
      const { id, signed, submittedBy } = input;
      const outcome: { refusal: SubmitResult<Record> | null } = {
        refusal: null,
      };
      const accepted = await update(id, (record) => {
        if (record.state !== "awaiting_signature") {
          outcome.refusal =
            record.signedPayload === signed.payload
              ? null
              : { code: "not-awaiting-signature", ok: false };
          return null;
        }
        if (clock() >= record.expiresAt) {
          outcome.refusal = { code: "expired", ok: false };
          return { state: "expired" };
        }
        const chain = ports(record.chain);
        if (chain === null) {
          outcome.refusal = { code: "chain-unavailable", ok: false };
          return null;
        }
        const verified = chain.builder.verifySigned(record.unsigned, signed);
        if (!verified.ok) {
          outcome.refusal = {
            code: "invalid-signature",
            ok: false,
            reason: verified.reason,
          };
          return null;
        }
        return {
          signedPayload: signed.payload,
          state: "signed",
          ...(submittedBy === undefined ? {} : { submittedBy }),
        };
      });
      if (accepted === null) return { code: "not-found", ok: false };
      if (outcome.refusal !== null) return outcome.refusal;
      const chain = ports(accepted.chain);
      if (chain === null || accepted.state !== "signed")
        return { ok: true, record: accepted };
      try {
        return {
          ok: true,
          record: (await broadcast(accepted, chain)) ?? accepted,
        };
      } catch {
        return { code: "chain-unavailable", ok: false };
      }
    },

    // Looks at the chain once and moves the record as far as the evidence allows; safe to call as often as wanted. `confirmed` is asked only
    // of a confirmed record: it looks up whatever it must, then says what the held record becomes (complete, failed to be recognised, or
    // nothing yet).
    async refresh(
      id: string,
      confirmed: (
        record: Record,
        chain: Ports,
      ) => Promise<Decide<Record, Change | FollowChange>>,
    ): Promise<RefreshResult<Record>> {
      const record = await get(id);
      if (record === null) return { code: "not-found", ok: false };
      const chain = ports(record.chain);
      if (chain === null) return { code: "chain-unavailable", ok: false };
      const view = (held: Record | null): RefreshResult<Record> => ({
        ok: true,
        record: held ?? record,
      });
      try {
        if (record.state === "signed")
          return view(await broadcast(record, chain));
        if (record.state === "awaiting_signature")
          return view(
            await update(id, (held) =>
              held.state === "awaiting_signature" && clock() >= held.expiresAt
                ? { state: "expired" }
                : null,
            ),
          );
        if (record.state === "confirmed")
          return view(await update(id, await confirmed(record, chain)));
        if (record.transactionId === null || !isObservable(record.state))
          return view(record);
        const from = record.state;
        const observation = await chain.observer.observe({
          chain: record.chain,
          id: record.transactionId,
        });
        // Sent, but the network does not have it: the same bytes are sent again, so a record is not left waiting for a transaction that
        // never arrived. Taken or refused, the outcome is told as it is.
        if (
          from === "broadcast_unknown" &&
          observation.status === "not-found"
        ) {
          const noted = (await missed(record.id)) ?? record;
          const sent = (await broadcast(noted, chain, from)) ?? noted;
          return view(sent.state === from ? await givenUp(sent) : sent);
        }
        const next = afterObservation(from, observation);
        if (next === null) return view(record);
        const move = moveTo(from, next);
        return view(
          await update(id, (held) => {
            const change = move(held);
            return change === null
              ? null
              : { ...change, ...observed?.(observation) };
          }),
        );
      } catch {
        return { code: "chain-unavailable", ok: false };
      }
    },
  };
}

export type Follower<Record extends FollowedRecord> = ReturnType<
  typeof createFollower<Record>
>;
