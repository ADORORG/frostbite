import { z } from "zod";

import {
  chainFamilyIdTextSchema,
  chainRefTextSchema,
} from "../chain/chain-ref.ts";
import { feeDetailSchema, feeSpeedSchema } from "../chain/fees.ts";
import { submitRefusalReasons } from "../chain/step-words.ts";
import { gameIdSchema } from "./manifest.ts";

// A player's claim of a milestone on chain, as the page is told of it. Nothing here is chain-specific beyond the opaque
// transaction the wallet signs; amounts are decimal text, because JSON cannot carry a bigint.

// Where a claim stands (the SDK's `claimStates`; a test keeps the lists equal).
export const gameClaimStates = [
  "awaiting-signature",
  "pending",
  "claimed",
  "complete",
  "failed",
  "expired",
] as const;
export const gameClaimStateSchema = z.enum(gameClaimStates);

// A transaction as it crosses the page: the one the wallet is asked to sign, and the same once signed. Plain text throughout
// (a brand is a transform, which the API's OpenAPI document cannot describe); the platform brands it on the way in.
export const gameClaimTransactionSchema = z
  .object({
    chain: chainRefTextSchema,
    family: chainFamilyIdTextSchema,
    format: z.string().trim().min(1).max(64),
    payload: z.string().min(1).max(65_536),
  })
  .strict();

// Why a claim cannot start (the SDK's `claimUnavailableReasons` less `signed-out`, which is the missing session; a test
// keeps them equal).
export const gameClaimUnavailableReasons = [
  "claims-paused",
  "contract-refused",
  "fee-too-high",
  "index-behind",
  "limit-reached",
  "milestone-not-defined",
  "no-funds",
  "no-wallet",
  "not-claimable",
  "not-earned",
  "not-supported",
  "unavailable",
  "wrong-network",
] as const;

// What the player is shown before signing: which milestone, from which contract, to whom, for what fee, until when.
export const gameClaimSummarySchema = z
  .object({
    chain: z.string().min(1).max(64),
    contractId: z.string().min(1).max(128),
    expiresAt: z.iso.datetime({ offset: true }),
    fee: z
      .object({
        asset: z.string().min(1).max(128),
        baseUnits: z.string().regex(/^\d{1,40}$/u),
      })
      .strict(),
    // The rate and speed the fee was priced at, when the adapter priced it by rate.
    feeDetail: feeDetailSchema.optional(),
    milestoneId: gameIdSchema,
    // What the platform charges on top of the network fee and where it goes, when it charges one: shown before signing, with the total.
    platformFee: z
      .object({
        baseUnits: z.string().regex(/^\d{1,40}$/u),
        recipient: z.string().min(1).max(256),
      })
      .strict()
      .optional(),
    recipient: z.string().min(1).max(256),
  })
  .strict();

export const gameClaimSchema = z
  .object({
    // Sent and waiting longer than expected, or waiting on an indexer that is far behind. Never a statement that the claim failed.
    delayed: z.boolean(),
    failureReason: z.string().min(1).max(256).nullable(),
    gameId: gameIdSchema,
    id: z.uuid(),
    milestoneId: gameIdSchema,
    // When the claim was sent to the network; none before.
    sentAt: z.iso.datetime({ offset: true }).nullable(),
    state: gameClaimStateSchema,
    summary: gameClaimSummarySchema,
    // The transaction for the wallet to sign, while the wallet is still to be asked; otherwise nothing.
    toSign: gameClaimTransactionSchema.nullable(),
    transactionId: z.string().min(1).max(128).nullable(),
    // Sent, but the network has not been seen to hold it. The platform looks again and sends the same signed bytes again; the player can
    // check the id on an explorer meanwhile.
    unconfirmedSend: z.boolean(),
  })
  .strict();

export const startGameClaimInputSchema = z
  .object({
    gameId: gameIdSchema,
    // How fast the player wants the claim confirmed; absent, the platform's usual speed.
    feeSpeed: feeSpeedSchema.optional(),
    milestoneId: gameIdSchema,
    // The address of the wallet that will sign, as the page's connected wallet gives it. The platform parses it for the game's
    // chain and refuses what is not an address there.
    wallet: z.string().trim().min(1).max(256),
  })
  .strict();
export const startGameClaimResponseSchema = z.discriminatedUnion("status", [
  z
    .object({
      claim: gameClaimSchema,
      resumed: z.boolean(),
      status: z.literal("started"),
    })
    .strict(),
  z
    .object({
      reason: z.enum(gameClaimUnavailableReasons),
      status: z.literal("unavailable"),
    })
    .strict(),
]);

export const submitGameClaimInputSchema = z
  .object({ claimId: z.uuid(), signed: gameClaimTransactionSchema })
  .strict();
// Why a signed claim is turned down: the reasons any signed transaction can be (`../chain/step-words.ts`, where their words are too).
export const gameClaimRefusalReasons = submitRefusalReasons;
export const submitGameClaimResponseSchema = z.discriminatedUnion("status", [
  z.object({ claim: gameClaimSchema, status: z.literal("submitted") }).strict(),
  z
    .object({
      reason: z.enum(gameClaimRefusalReasons),
      status: z.literal("refused"),
    })
    .strict(),
]);

export const refreshGameClaimInputSchema = z
  .object({ claimId: z.uuid() })
  .strict();
export const refreshGameClaimResponseSchema = z.discriminatedUnion("status", [
  z.object({ claim: gameClaimSchema, status: z.literal("ok") }).strict(),
  z
    .object({
      reason: z.enum(["chain-unavailable", "not-found"]),
      status: z.literal("refused"),
    })
    .strict(),
]);

export const listGameClaimsInputSchema = z
  .object({ gameId: gameIdSchema })
  .strict();
export const listGameClaimsResponseSchema = z
  .object({ claims: z.array(gameClaimSchema).max(500) })
  .strict();

export const startGameClaimRoute = {
  method: "POST",
  operationId: "startGameClaim",
  path: "/api/v1/games/claims/start",
} as const;
export const submitGameClaimRoute = {
  method: "POST",
  operationId: "submitGameClaim",
  path: "/api/v1/games/claims/submit",
} as const;
export const refreshGameClaimRoute = {
  method: "POST",
  operationId: "refreshGameClaim",
  path: "/api/v1/games/claims/refresh",
} as const;
export const listGameClaimsRoute = {
  method: "GET",
  operationId: "listGameClaims",
  path: "/api/v1/games/claims/list",
} as const;

export type GameClaim = z.infer<typeof gameClaimSchema>;
export type GameClaimState = z.infer<typeof gameClaimStateSchema>;
export type GameClaimUnavailableReason =
  (typeof gameClaimUnavailableReasons)[number];
export type StartGameClaimInput = z.infer<typeof startGameClaimInputSchema>;
export type StartGameClaimResponse = z.infer<
  typeof startGameClaimResponseSchema
>;
export type SubmitGameClaimInput = z.infer<typeof submitGameClaimInputSchema>;
export type SubmitGameClaimResponse = z.infer<
  typeof submitGameClaimResponseSchema
>;
export type RefreshGameClaimInput = z.infer<typeof refreshGameClaimInputSchema>;
export type RefreshGameClaimResponse = z.infer<
  typeof refreshGameClaimResponseSchema
>;
export type ListGameClaimsInput = z.infer<typeof listGameClaimsInputSchema>;
export type ListGameClaimsResponse = z.infer<
  typeof listGameClaimsResponseSchema
>;
