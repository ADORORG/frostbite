import { ApiError } from "@frostbite/client-http";
import { useAnalytics } from "@frostbite/client-react";
import type { WalletInfo } from "@frostbite/game-sdk/protocol";
import type { FeeSpeed } from "@frostbite/shared/chain";
import type {
  GameClaim,
  GameClaimState,
  GameClaimUnavailableReason,
} from "@frostbite/shared/games";
import { walletRefusedCopy } from "@frostbite/wallet/client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import type { ClaimsApi } from "../client/claims-api.ts";
import {
  claimSignerCopy,
  claimSubmitRefusalCopy,
  claimUnavailableCopy,
  isSettledClaim,
  unreachableCopy,
} from "../domain/claim-copy.ts";
import {
  countClaimChanged,
  countClaimRefused,
  countClaimStarted,
} from "./game-analytics.ts";

// What the wallet is asked to sign, and what it gives back (the same transaction, signed). The platform page's wallet
// provides it; where the wallet cannot sign claims, there is none, and the page says so.
export type ClaimTransaction = NonNullable<GameClaim["toSign"]>;
export type ClaimSigner = (
  transaction: ClaimTransaction,
) => Promise<ClaimTransaction | null>;

export interface ClaimRefusal {
  readonly milestoneId: string;
  readonly text: string;
}

// How often an unsettled claim is looked at.
export const defaultClaimPollMs = 4_000;

// A player's claims for one game: loaded, started (from a button here or by the game asking), reviewed and signed, and followed
// until they are over. The platform decides what each state means; this only shows it and tells the game when it changes.
export function useClaims(options: {
  readonly api: ClaimsApi;
  readonly enabled: boolean;
  readonly gameId: string;
  // Told when a claim's state changes, for the game (`claim.changed`).
  readonly onChange?: (milestoneId: string, state: GameClaimState) => void;
  // The speed claims are started at until the player picks another; none, the platform's usual speed.
  readonly feeSpeed?: FeeSpeed | undefined;
  readonly pollMs?: number;
  readonly sign?: ClaimSigner;
  readonly wallet: WalletInfo | null;
}) {
  const { api, enabled, gameId, onChange, sign, wallet } = options;
  const analytics = useAnalytics();
  const [feeSpeed, setFeeSpeed] = useState<FeeSpeed | null>(
    options.feeSpeed ?? null,
  );
  const pollMs = options.pollMs ?? defaultClaimPollMs;
  const [claims, setClaims] = useState<readonly GameClaim[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  // Why a claim that was asked for could not start, and for which milestone: shown in the dialog that was opened for it, which would
  // otherwise close with no word said where the player is looking.
  const [refusal, setRefusal] = useState<ClaimRefusal | null>(null);
  const [working, setWorking] = useState(false);
  const known = useRef(new Map<string, GameClaimState>());
  // Counts the players whose claims were dropped (`forget`): an answer asked for on behalf of an earlier one is not shown.
  const era = useRef(0);
  const askedIn = useRef(0);
  const [forgotten, setForgotten] = useState(0);
  // The player left the account these claims are of: they are dropped, and the claims of whoever is here now are asked for.
  const forget = useCallback(() => {
    era.current += 1;
    known.current.clear();
    setClaims([]);
    setActiveId(null);
    setMessage(null);
    setRefusal(null);
    setForgotten(era.current);
  }, []);

  // The milestone whose claim is being made ready: the platform builds the transaction, which takes a moment, and only one is made at a time.
  const [preparing, setPreparing] = useState<string | null>(null);
  const preparingNow = useRef<string | null>(null);
  const prepare = useCallback((milestoneId: string | null) => {
    if (milestoneId !== null) askedIn.current = era.current;
    preparingNow.current = milestoneId;
    setPreparing(milestoneId);
  }, []);
  const changed = useRef(onChange);
  useEffect(() => {
    changed.current = onChange;
  }, [onChange]);

  const upsert = useCallback(
    (claim: GameClaim, announce: boolean) => {
      const before = known.current.get(claim.id);
      known.current.set(claim.id, claim.state);
      setClaims((held) =>
        held.some(({ id }) => id === claim.id)
          ? held.map((entry) => (entry.id === claim.id ? claim : entry))
          : [...held, claim],
      );
      if (announce && before !== claim.state) {
        changed.current?.(claim.milestoneId, claim.state);
        countClaimChanged(analytics, gameId, before, claim.state);
      }
    },
    [analytics, gameId],
  );

  // The claims already on the account, shown without telling the game anything about them.
  useEffect(() => {
    if (!enabled) return;
    let current = true;
    api.list(gameId).then(
      ({ claims: held }) => {
        if (current) for (const claim of held) upsert(claim, false);
      },
      () => undefined,
    );
    return () => {
      current = false;
    };
  }, [api, enabled, forgotten, gameId, upsert]);

  // Every claim that is not over is looked at until it is.
  const unsettled = useMemo(
    () =>
      claims.filter(({ state }) => !isSettledClaim(state)).map(({ id }) => id),
    [claims],
  );
  const watching = unsettled.join(",");
  useEffect(() => {
    if (watching === "") return;
    // Taken when the watching starts: a last tick of it, after the player left, still asks on their behalf and is dropped.
    const asked = era.current;
    const timer = setInterval(() => {
      for (const claimId of watching.split(","))
        api.refresh(claimId).then(
          (answer) => {
            if (answer.status === "ok" && asked === era.current)
              upsert(answer.claim, true);
          },
          () => undefined,
        );
    }, pollMs);
    return () => clearInterval(timer);
  }, [api, forgotten, pollMs, upsert, watching]);

  const begin = useCallback(
    (claim: GameClaim) => {
      // Asked for by a player who has since left: it is theirs, and shown to nobody here.
      if (askedIn.current !== era.current) return;
      upsert(claim, true);
      countClaimStarted(analytics, gameId);
      setActiveId(claim.id);
      setMessage(null);
      setRefusal(null);
    },
    [analytics, gameId, upsert],
  );

  const start = useCallback(
    async (milestoneId: string) => {
      if (wallet === null) return setMessage(claimUnavailableCopy["no-wallet"]);
      // A second press while one is being made ready starts nothing: the first is the one the player will see.
      if (preparingNow.current !== null) return;
      setMessage(null);
      setRefusal(null);
      prepare(milestoneId);
      try {
        const answer = await api.start({
          ...(feeSpeed === null ? {} : { feeSpeed }),
          gameId,
          milestoneId,
          wallet: wallet.address,
        });
        if (answer.status === "started") begin(answer.claim);
        else {
          countClaimRefused(analytics, gameId, answer.reason);
          setRefusal({
            milestoneId,
            text: claimUnavailableCopy[answer.reason],
          });
        }
      } catch (error) {
        setRefusal({
          milestoneId,
          text:
            error instanceof ApiError && error.code === "unauthorized"
              ? claimUnavailableCopy["signed-out"]
              : unreachableCopy,
        });
      } finally {
        prepare(null);
      }
    },
    [analytics, api, begin, feeSpeed, gameId, prepare, wallet],
  );

  const active = claims.find(({ id }) => id === activeId) ?? null;
  const signActive = useCallback(async () => {
    const transaction = active?.toSign ?? null;
    if (active === null || transaction === null) return;
    // The button is disabled without a signer, so there is nothing to say here; the review already says why.
    if (sign === undefined) return;
    const asked = era.current;
    setWorking(true);
    setMessage(null);
    try {
      let signed: ClaimTransaction | null;
      try {
        signed = await sign(transaction);
      } catch (error) {
        // The wallet was closed or declined, or what it answered could not be used: nothing was sent, and the claim can be signed again.
        console.error("Signing a claim failed.", error);
        return setMessage(walletRefusedCopy(error));
      }
      if (signed === null) return setMessage("Nothing was signed.");
      const answer = await api.submit({ claimId: active.id, signed });
      if (asked !== era.current) return;
      if (answer.status === "submitted") upsert(answer.claim, true);
      else setMessage(claimSubmitRefusalCopy[answer.reason]);
    } catch {
      setMessage(unreachableCopy);
    } finally {
      setWorking(false);
    }
  }, [active, api, sign, upsert]);

  return {
    active,
    begin,
    forget,
    // Why nothing can be signed, or null while something can.
    signerNote:
      sign !== undefined
        ? null
        : claimSignerCopy[
            wallet === null ? "not-connected" : "wallet-cannot-sign"
          ],
    claims,
    dismiss: useCallback(() => {
      setActiveId(null);
      setRefusal(null);
    }, []),
    feeSpeed,
    prepare,
    preparing,
    refusal,
    setFeeSpeed,
    message,
    // Tells the player why a claim a game asked for could not start, in the page's own words (the game is given only a coarse reason).
    refuse: useCallback(
      (reason: GameClaimUnavailableReason) => {
        countClaimRefused(analytics, gameId, reason);
        // Still being made ready, so the dialog that was opened for it knows which milestone this is.
        setRefusal({
          milestoneId: preparingNow.current ?? "",
          text: claimUnavailableCopy[reason],
        });
      },
      [analytics, gameId],
    ),
    reopen: useCallback((claimId: string) => setActiveId(claimId), []),
    sign: signActive,
    start,
    // The newest claim for a milestone, if any.
    latestOf: (milestoneId: string): GameClaim | null =>
      [...claims]
        .reverse()
        .find((claim) => claim.milestoneId === milestoneId) ?? null,
    working,
  };
}
