import {
  FeeLine,
  NetworkFee,
} from "@frostbite/feature-chain-status/fee-picker";
import {
  TransactionProgress,
  TransactionTrail,
  plainTransactionLabel,
} from "@frostbite/feature-chain-status/transaction";
import type { GameClaim } from "@frostbite/shared/games";
import {
  ActionProgress,
  ArcadeDialog,
  ArcadeSignButton,
  KeyValueList,
  shortenMiddle,
} from "@repo/ui/arcade";

import {
  claimCopy,
  claimPreparingCopy,
  claimStage,
  platformFeeNote,
} from "../domain/claim-copy.ts";

// The claim a player signs from, in a dialog over the whole page so nothing (the dock, the game) can hide it: where the claim stands,
// what it costs, and one button to sign. The rest of what the platform built is behind "Details". It shows exactly what the platform
// built (the wallet signs that, and the platform refuses anything else), and it never says the claim is done before the network's
// records show it. `claim` is null while the dialog is closed.
export function ClaimDialog({
  claim,
  message,
  onClose,
  onSign,
  preparing,
  refusal,
  signerNote,
  title,
  working,
}: {
  readonly claim: GameClaim | null;
  readonly message: string | null;
  readonly onClose: () => void;
  readonly onSign: () => void;
  // True while the claim is being made ready: the dialog is open at once and says so, then shows the claim.
  readonly preparing: boolean;
  // Why the claim could not start, said where the player is looking; null otherwise.
  readonly refusal: string | null;
  // Why nothing can be signed, or null while something can.
  readonly signerNote: string | null;
  readonly title: string;
  readonly working: boolean;
}) {
  const platformFee = claim?.summary.platformFee;
  return (
    <ArcadeDialog
      footer={
        claim?.state === "awaiting-signature" ? (
          <ArcadeSignButton
            disabled={signerNote !== null}
            onClick={onSign}
            working={working}
          />
        ) : undefined
      }
      onClose={onClose}
      open={claim !== null || preparing || refusal !== null}
      title={`Claim: ${title}`}
    >
      {claim === null && refusal !== null ? (
        <div className="review-stack" data-testid="claim-refused">
          <p role="alert">{refusal}</p>
        </div>
      ) : claim === null && preparing ? (
        <div className="review-stack" data-testid="claim-preparing">
          <ActionProgress
            detail={claimPreparingCopy.detail}
            title={claimPreparingCopy.title}
          />
        </div>
      ) : claim === null ? null : (
        <div
          className="review-stack"
          data-state={claim.state}
          data-testid="claim-review"
        >
          <TransactionProgress
            failureReason={claim.failureReason}
            note={
              platformFee !== undefined && claim.state === "awaiting-signature"
                ? platformFeeNote
                : undefined
            }
            stage={claimStage(claim.state)}
            unconfirmedSend={claim.unconfirmedSend}
            words={claimCopy(claim)}
          />
          <NetworkFee
            asset={claim.summary.fee.asset}
            baseUnits={claim.summary.fee.baseUnits}
            detail={claim.summary.feeDetail}
          />
          {platformFee === undefined ? null : (
            <>
              <FeeLine
                asset={claim.summary.fee.asset}
                baseUnits={platformFee.baseUnits}
                label="Platform fee"
              />
              <FeeLine
                asset={claim.summary.fee.asset}
                baseUnits={(
                  BigInt(claim.summary.fee.baseUnits) +
                  BigInt(platformFee.baseUnits)
                ).toString()}
                label="Total fees"
              />
            </>
          )}
          <TransactionTrail
            transactions={
              claim.transactionId === null
                ? []
                : [{ id: claim.transactionId, label: plainTransactionLabel }]
            }
            unconfirmedSend={claim.unconfirmedSend}
          />
          {message === null ? null : <p role="alert">{message}</p>}
          {claim.state === "awaiting-signature" && signerNote !== null ? (
            <p role="status">{signerNote}</p>
          ) : null}
          <details className="review-stack__details">
            <summary>Details</summary>
            <KeyValueList
              items={[
                { label: "Network", value: claim.summary.chain },
                {
                  label: "Rewards contract",
                  mono: true,
                  value: claim.summary.contractId,
                },
                {
                  label: "Goes to",
                  mono: true,
                  value: (
                    <span title={claim.summary.recipient}>
                      {shortenMiddle(claim.summary.recipient)}
                    </span>
                  ),
                },
                ...(platformFee === undefined
                  ? []
                  : [
                      {
                        label: "Platform fee goes to",
                        mono: true,
                        value: (
                          <span title={platformFee.recipient}>
                            {shortenMiddle(platformFee.recipient)}
                          </span>
                        ),
                      },
                    ]),
                { label: "Valid until", value: claim.summary.expiresAt },
              ]}
              label="What this claim does"
            />
          </details>
        </div>
      )}
    </ArcadeDialog>
  );
}
