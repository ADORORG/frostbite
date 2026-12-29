import type {
  BroadcastOutcome,
  Observation,
  SignedTransaction,
  UnsignedTransaction,
} from "@frostbite/shared/chain";
import { chainRefSchema, chainFamilyIdSchema } from "@frostbite/shared/chain";
import { vi } from "vitest";

import type { TransactionBuilder } from "../../src/ports.ts";

import {
  createFollower,
  type FollowChange,
  type FollowedPorts,
  type FollowedRecord,
  type FollowerDependencies,
} from "../../src/follower.ts";

export const chain = chainRefSchema.parse("simnet:one");
export const now = new Date("2026-11-14T12:00:00.000Z");
export const unsigned: UnsignedTransaction = {
  chain,
  family: chainFamilyIdSchema.parse("simulated"),
  format: "f",
  payload: "p",
  summary: {
    chain,
    expiresAt: "2026-11-14T13:00:00.000Z",
    fee: { asset: { chain, id: "sim", kind: "native" }, baseUnits: 1n },
    operation: "transfer",
  },
};
export const signed: SignedTransaction = {
  chain,
  family: unsigned.family,
  format: "f",
  payload: "p.sig",
};

export type Held = FollowedRecord & { failureReason?: string; seen?: unknown };

type SeenChange = FollowChange & { readonly seen?: string };

export function setup(
  start: Partial<Held> = {},
  options: Pick<
    FollowerDependencies<Held, SeenChange, FollowedPorts>,
    "neverReceived" | "observed"
  > = {},
) {
  const clock = { now };
  let record: Held = {
    broadcastAt: null,
    chain,
    expiresAt: new Date(now.getTime() + 3_600_000),
    id: "r1",
    missingSince: null,
    signedPayload: null,
    state: "awaiting_signature",
    transactionId: null,
    unsigned,
    ...start,
  };
  const ports = {
    broadcaster: {
      broadcast: vi.fn(async (): Promise<BroadcastOutcome> => ({
        kind: "accepted",
        ref: { chain, id: "tx1" },
      })),
    },
    builder: {
      verifySigned: vi.fn(
        (): ReturnType<TransactionBuilder["verifySigned"]> => ({ ok: true }),
      ),
    },
    observer: {
      observe: vi.fn(async (): Promise<Observation> => ({
        confirmations: 0,
        observedAt: now.toISOString(),
        provider: "t",
        ref: { chain, id: "tx1" },
        status: "pending",
      })),
    },
  };
  let served: typeof ports | null = ports;
  const follower = createFollower<Held, SeenChange>({
    ...options,
    clock: () => clock.now,
    delay: { maxUnsettledMs: 3_600_000 },
    get: async () => record,
    ports: () => served,
    update: async (_id, decide) => {
      const change: SeenChange | null = decide(record);
      if (change !== null)
        record = {
          ...record,
          ...(change.failureReason !== undefined
            ? { failureReason: change.failureReason }
            : {}),
          ...("seen" in change ? { seen: change.seen } : {}),
          missingSince: change.missingSince ?? record.missingSince,
          signedPayload: change.signedPayload ?? record.signedPayload,
          state: change.state,
          transactionId: change.transactionId ?? record.transactionId,
          ...(change.state === "broadcast_accepted" ||
          change.state === "broadcast_unknown"
            ? { broadcastAt: record.broadcastAt ?? clock.now }
            : {}),
        };
      return record;
    },
  });
  return {
    clock,
    follower,
    ports,
    record: () => record,
    unserve: () => {
      served = null;
    },
  };
}

// A follower that has nothing to say yet about a confirmed record.
export const nothingYet = async () => () => null;
