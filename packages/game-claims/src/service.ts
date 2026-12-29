import { InvalidAddressError } from "@frostbite/chain/ports";
import { createFollower, neverReceivedReason } from "@frostbite/chain/follower";
import {
  indexed,
  moveTo,
  type Address,
  type FeeSpeed,
  type SignedTransaction,
  type UnsignedTransaction,
} from "@frostbite/shared/chain";

import { claimFee } from "./claim-fee.ts";
import { buildFailure, contractRefusal } from "./start-failures.ts";
import { createClaimViewer } from "./claim-steps.ts";
import { createPictureReader } from "./minted-picture.ts";
import type { ClaimChange, StoredClaim } from "./repository.ts";
import type {
  ClaimChainPorts,
  ClaimView,
  GameClaimsDependencies,
  MintedClaim,
  RefreshClaimResult,
  StartClaimResult,
  SubmitClaimResult,
} from "./types.ts";

// What a claim that never reached the network says when it is given up.
export const neverReceivedClaimReason = `${neverReceivedReason} You can claim it again.`;

export function createGameClaimsService(dependencies: GameClaimsDependencies) {
  const {
    clock,
    completed,
    earned,
    funding,
    game,
    newId,
    platformFee,
    ports,
    report,
    repository,
  } = dependencies;
  const viewer = createClaimViewer(dependencies);
  const readPicture = createPictureReader({ ports, repository });

  // A claim is followed for the player it belongs to: nobody else's id finds it.
  const followerOf = (userId: string) =>
    createFollower<StoredClaim, ClaimChange, ClaimChainPorts>({
      clock,
      delay: dependencies.delay,
      get: (claimId) => repository.get(userId, claimId),
      neverReceived: neverReceivedClaimReason,
      // The network shows what the transaction created once it is included: the first is the item the claim minted.
      observed: ({ created }) =>
        created?.[0] === undefined ? {} : { collectibleId: created[0] },
      ports,
      update: (claimId, decide) => repository.update(userId, claimId, decide),
    });

  // Tells whoever follows a completed claim. Whatever goes wrong is reported and never fails the claim, which is complete either way.
  async function announce(claim: StoredClaim): Promise<void> {
    try {
      await completed?.(claim);
    } catch (error) {
      report?.({ error, step: "completed" });
    }
  }

  return {
    // A player asks to claim a milestone they earned, with the wallet they will sign with. The answer is the claim in progress
    // if there is one (asking again changes nothing), or a new one with the transaction built and the summary to show.
    async start(input: {
      // How fast the player wants the claim confirmed; absent, the chain's usual speed.
      readonly feeSpeed?: FeeSpeed | undefined;
      readonly gameId: string;
      readonly milestoneId: string;
      readonly userId: string;
      // The address of the wallet that will sign, as the page gives it: parsed for the game's chain here.
      readonly wallet: string;
    }): Promise<StartClaimResult> {
      const { feeSpeed, gameId, milestoneId, userId, wallet } = input;
      const current = await game(gameId);
      const limit = current?.limits.get(milestoneId);
      if (current === null || limit === undefined)
        return { code: "not-claimable", ok: false };
      if (current.contract === null) return { code: "unavailable", ok: false };
      const chain = ports(current.chain);
      if (chain === null) return { code: "unavailable", ok: false };
      let sender: Address;
      try {
        sender = chain.addressCodec.parse(current.chain, wallet);
      } catch (error) {
        if (error instanceof InvalidAddressError)
          return { code: "wrong-chain", ok: false };
        throw error;
      }
      if (!(await earned(userId, gameId, milestoneId)))
        return { code: "not-earned", ok: false };

      let fee: Awaited<ReturnType<typeof claimFee>>;
      try {
        fee = await claimFee(platformFee, current.chain, chain);
      } catch (error) {
        report?.({ error, step: "start" });
        return { code: "unavailable", ok: false };
      }
      const intent = {
        chain: current.chain,
        contract: current.contract,
        ...(feeSpeed === undefined ? {} : { feeSpeed }),
        milestoneId,
        operation: "mint-milestone",
        ...(fee === null ? {} : { platformFee: fee.output }),
        sender,
      } as const;
      let unsigned: UnsignedTransaction;
      try {
        const simulated = await chain.contracts.simulate(intent);
        if (!simulated.ok)
          return { code: contractRefusal(simulated.reason), ok: false };
        unsigned = await chain.builder.build(intent, funding(current.chain));
      } catch (error) {
        const failure = buildFailure(error);
        if (!failure.expected) report?.({ error, step: "start" });
        return { code: failure.code, ok: false };
      }
      const result = await repository.create(
        {
          chain: current.chain,
          contract: current.contract,
          createdAt: clock(),
          expiresAt: new Date(unsigned.summary.expiresAt),
          gameId,
          id: newId(),
          milestoneId,
          platformFeeSats: fee?.sats ?? 0n,
          unsigned,
          userId,
          wallet: sender,
        },
        { limit },
      );
      if (result.kind === "limit-reached")
        return { code: "limit-reached", ok: false };
      return {
        claim: await viewer.one(result.claim),
        ok: true,
        resumed: result.kind === "in-progress",
      };
    },

    // The wallet signed what the player was shown. It is checked against what was built, kept, and sent to the network.
    // Sending the same signed claim again returns the claim as it is; a different one is refused.
    async submitSigned(input: {
      readonly claimId: string;
      readonly signed: SignedTransaction;
      readonly userId: string;
    }): Promise<SubmitClaimResult> {
      const result = await followerOf(input.userId).submit({
        id: input.claimId,
        signed: input.signed,
      });
      return result.ok
        ? { claim: await viewer.one(result.record), ok: true }
        : result;
    },

    // Looks at the chain once and moves the claim as far as the evidence allows. It is safe to call as often as wanted.
    async refresh(
      userId: string,
      claimId: string,
    ): Promise<RefreshClaimResult> {
      const result = await followerOf(userId).refresh(
        claimId,
        async (claim, chain) => {
          // Confirmed by the network is not done until the contract's own count includes this claim.
          const count = await chain.rewards.claimed(
            claim.contract,
            claim.wallet,
            claim.milestoneId,
          );
          return count >= claim.expectedClaims
            ? moveTo("confirmed", { state: indexed })
            : () => null;
        },
      );
      if (!result.ok) return result;
      if (result.record.state === "complete") await announce(result.record);
      return { claim: await viewer.one(result.record), ok: true };
    },

    async list(userId: string, gameId: string): Promise<readonly ClaimView[]> {
      return viewer.many(await repository.list(userId, gameId));
    },

    picture: (userId: string, claimId: string) => readPicture(userId, claimId),

    // How many players have minted each of a game's milestones (completed claims only), for a public page to say how rare one is.
    mintCounts: (gameId: string) => repository.completeCounts(gameId),

    // What the player has minted across games: only claims the network's records show complete.
    async minted(userId: string): Promise<readonly MintedClaim[]> {
      return (await repository.listComplete(userId)).flatMap((claim) =>
        claim.transactionId === null
          ? []
          : [
              {
                claimId: claim.id,
                gameId: claim.gameId,
                milestoneId: claim.milestoneId,
                mintedAt: claim.updatedAt.toISOString(),
                transactionId: claim.transactionId,
              },
            ],
      );
    },
  };
}

export type GameClaimsService = ReturnType<typeof createGameClaimsService>;
